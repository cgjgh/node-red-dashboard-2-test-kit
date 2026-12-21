'use strict'

const EventEmitter = require('node:events')

/**
 * Create a lightweight, runner-agnostic FlowFuse Dashboard 2.0 server test harness.
 *
 * @param {Function} registerFn - Node-RED module export `function (RED) { ... }`
 * @param {string} nodeType - Registered node type (e.g. 'ui-time-range')
 * @param {object} [config={}] - Initial node configuration
 * @param {object} [opts={}] - Harness options (datastore, stateStore, groupId, nodeId, baseOverrides)
 */
function createWidgetHarness (registerFn, nodeType, config = {}, opts = {}) {
    if (typeof registerFn !== 'function') {
        throw new TypeError('createWidgetHarness expects registerFn to be a function')
    }
    if (!nodeType || typeof nodeType !== 'string') {
        throw new TypeError('createWidgetHarness expects nodeType to be a non-empty string')
    }

    const datastore = opts.datastore instanceof Map ? opts.datastore : new Map()
    const stateStore = opts.stateStore instanceof Map ? opts.stateStore : new Map()
    const groupId = opts.groupId || 'group-1'
    const nodeId = config.id || opts.nodeId || `${nodeType}-1`

    const sent = []
    const warnings = []
    const errors = []
    const broadcasts = []
    const registeredTypes = new Map()
    const registered = { node: null, config: null, evts: null }

    const base = {
        stores: {
            data: {
                get: (id) => datastore.get(id),
                save: (_base, node, msg) => {
                    const key = (node && node.id) ? node.id : nodeId
                    datastore.set(key, msg)
                },
                clear: (id) => datastore.delete(id)
            },
            state: {
                get: (id) => stateStore.get(id),
                getProperty: (id, key) => (stateStore.get(id) || {})[key],
                set: (_base, node, _msg, key, value) => {
                    const id = (node && node.id) ? node.id : nodeId
                    const prev = stateStore.get(id) || {}
                    prev[key] = value
                    stateStore.set(id, prev)
                },
                all: (id) => ({ ...(stateStore.get(id) || {}) })
            }
        },
        emit: (event, payload, node) => {
            broadcasts.push({ event, payload, nodeId: node ? node.id : undefined })
        },
        ...(opts.baseOverrides || {})
    }

    const group = {
        id: groupId,
        getBase: () => base,
        register: (node, cfg, evts) => {
            registered.node = node
            registered.config = cfg
            registered.evts = evts || {}
        }
    }

    const extraNodes = opts.nodes instanceof Map ? opts.nodes : new Map()

    const RED = {
        nodes: {
            createNode: (instance, cfg) => {
                const emitter = new EventEmitter()
                instance.id = cfg.id || nodeId
                instance.type = nodeType
                instance.name = cfg.name || ''
                instance.on = emitter.on.bind(emitter)
                instance.once = emitter.once.bind(emitter)
                instance.off = emitter.off.bind(emitter)
                instance.removeListener = emitter.removeListener.bind(emitter)
                instance.emit = emitter.emit.bind(emitter)
                instance.send = (msg) => {
                    if (msg !== undefined && msg !== null) {
                        sent.push(msg)
                    }
                }
                instance.warn = (msg) => warnings.push(msg)
                instance.error = (msg) => errors.push(msg)
                instance.status = () => {}
            },
            getNode: (id) => {
                if (id === groupId) return group
                if (extraNodes.has(id)) return extraNodes.get(id)
                return null
            },
            registerType: (name, ctor) => {
                registeredTypes.set(name, ctor)
            }
        },
        ...(opts.redOverrides || {})
    }

    registerFn(RED)

    const ctor = registeredTypes.get(nodeType)
    if (!ctor) {
        const available = Array.from(registeredTypes.keys()).join(', ') || '(none)'
        throw new Error(`Node type "${nodeType}" was not registered. Registered types: ${available}`)
    }

    const nodeConfig = {
        id: nodeId,
        group: groupId,
        ...config
    }

    const instance = {}
    ctor.call(instance, nodeConfig)

    function runBeforeSend (msg) {
        const evts = registered.evts || {}
        if (typeof evts.beforeSend === 'function') {
            return evts.beforeSend(msg)
        }
        return msg
    }

    function connectClient ({ id = 'sock-1', user, handshake } = {}) {
        const received = []
        const conn = {
            id,
            user,
            handshake: handshake || (user !== undefined ? { auth: { user } } : undefined),
            received,
            emit: (event, payload) => {
                received.push({ event, payload })
            },
            action: (payload, extraMsg = {}) => {
                const msg = buildClientMsg(payload, extraMsg, conn)
                const evts = registered.evts || {}
                if (evts.onSocket && typeof evts.onSocket['widget-action'] === 'function') {
                    return evts.onSocket['widget-action'](conn, instance.id, msg)
                }
                if (evts.onAction) {
                    const out = runBeforeSend(msg)
                    if (out !== undefined && out !== null) {
                        instance.send(out)
                    }
                }
                return undefined
            },
            change: (payload, extraMsg = {}) => {
                const msg = buildClientMsg(payload, extraMsg, conn)
                const evts = registered.evts || {}
                if (evts.onSocket && typeof evts.onSocket['widget-change'] === 'function') {
                    return evts.onSocket['widget-change'](conn, instance.id, msg)
                }
                if (typeof evts.onChange === 'function') {
                    const out = runBeforeSend(msg)
                    if (out !== undefined && out !== null) {
                        return evts.onChange(conn, out)
                    }
                } else if (evts.onChange === true) {
                    const out = runBeforeSend(msg)
                    if (out !== undefined && out !== null) {
                        base.stores.data.save(base, instance, out)
                        instance.send(out)
                    }
                }
                return undefined
            },
            emitSocket: (event, payload, extraMsg = {}) => {
                const msg = buildClientMsg(payload, extraMsg, conn)
                const evts = registered.evts || {}
                if (evts.onSocket && typeof evts.onSocket[event] === 'function') {
                    return evts.onSocket[event](conn, instance.id, msg)
                }
                return undefined
            }
        }
        return conn
    }

    function buildClientMsg (payload, extraMsg, conn) {
        const mergedClient = {
            socketId: conn.id,
            ...(conn.user !== undefined ? { user: conn.user } : {}),
            ...(extraMsg && extraMsg._client && typeof extraMsg._client === 'object' ? extraMsg._client : {})
        }
        return {
            payload,
            ...extraMsg,
            _client: mergedClient
        }
    }

    function input (msg) {
        const evts = registered.evts || {}
        const sendFn = (outMsg) => {
            if (outMsg !== undefined && outMsg !== null) {
                sent.push(outMsg)
            }
        }
        let doneCalled = false
        const doneFn = (err) => {
            doneCalled = true
            if (err) errors.push(err)
        }
        if (typeof evts.onInput === 'function') {
            return evts.onInput(msg, sendFn, doneFn)
        }
        const out = runBeforeSend(msg)
        if (out !== undefined && out !== null) {
            base.stores.data.save(base, instance, out)
            sendFn(out)
        }
        if (!doneCalled) doneFn()
        return undefined
    }

    let closed = false
    function close () {
        if (closed) return
        closed = true
        instance.emit('close')
    }

    function redeploy (nextConfig = {}) {
        close()
        return createWidgetHarness(registerFn, nodeType, { ...nodeConfig, ...nextConfig }, {
            ...opts,
            datastore,
            stateStore
        })
    }

    return {
        node: instance,
        evts: registered.evts,
        config: registered.config,
        base,
        sent,
        warnings,
        errors,
        broadcasts,
        datastore,
        stateStore,
        connectClient,
        input,
        redeploy,
        close
    }
}

module.exports = {
    createWidgetHarness
}
