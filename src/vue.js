'use strict'

const path = require('node:path')
const { requirePeer, importPeer } = require('./utils/peer.js')
const TEST_KIT_ROOT = path.resolve(__dirname, '..').replace(/\\/g, '/')

function createMockSocket ({ connected = true } = {}) {
    const listeners = new Map()
    const emitted = []

    const socket = {
        connected,
        emitted,
        emit (event, ...args) {
            emitted.push({ event, args, timestamp: Date.now() })
        },
        on (event, fn) {
            if (!listeners.has(event)) listeners.set(event, new Set())
            listeners.get(event).add(fn)
        },
        off (event, fn) {
            const set = listeners.get(event)
            if (set) set.delete(fn)
        },
        trigger (event, ...args) {
            const set = listeners.get(event)
            if (!set) return
            for (const fn of set) {
                fn(...args)
            }
        },
        triggerDisconnect () {
            socket.connected = false
            socket.trigger('disconnect')
        },
        triggerConnect () {
            socket.connected = true
            socket.trigger('connect')
        },
        actions () {
            return emitted.filter((e) => e.event === 'widget-action')
        },
        changes () {
            return emitted.filter((e) => e.event === 'widget-change')
        },
        clear () {
            emitted.length = 0
        }
    }

    return socket
}

function createMockDataTracker () {
    const handlers = {
        widgetId: null,
        onInput: null,
        onLoad: null,
        onDynamicProperties: null,
        onSync: null
    }

    function tracker (widgetId, onInput, onLoad, onDynamicProperties, onSync) {
        handlers.widgetId = widgetId
        handlers.onInput = onInput || null
        handlers.onLoad = onLoad || null
        handlers.onDynamicProperties = onDynamicProperties || null
        handlers.onSync = onSync || null
    }

    return {
        tracker,
        handlers,
        pushMsg (msg) {
            if (handlers.onDynamicProperties && msg && (msg.ui_update !== undefined || msg.enabled !== undefined)) {
                handlers.onDynamicProperties(msg)
            }
            if (handlers.onInput) {
                handlers.onInput(msg)
            }
        },
        loadWidget (msg) {
            if (handlers.onLoad) {
                handlers.onLoad(msg)
            }
        },
        pushUiUpdate (uiUpdate) {
            const msg = { ui_update: uiUpdate }
            if (handlers.onDynamicProperties) {
                handlers.onDynamicProperties(msg)
            }
        },
        setEnabled (enabled) {
            const msg = { enabled }
            if (handlers.onDynamicProperties) {
                handlers.onDynamicProperties(msg)
            }
        }
    }
}

function mountD2Widget (Component, options = {}) {
    const cwd = options.cwd || process.cwd()
    const { mount } = requirePeer('@vue/test-utils', {
        cwd,
        reason: 'mountD2Widget requires @vue/test-utils.'
    })

    const socket = options.socket || createMockSocket({ connected: options.connected !== false })
    const trackerObj = createMockDataTracker()

    let headerTargetEl = null
    if (options.headerTarget) {
        headerTargetEl = document.createElement('div')
        headerTargetEl.id = 'app-bar-actions'
        document.body.appendChild(headerTargetEl)
    }

    let attachTarget = options.attachTo
    let createdAttachTarget = false
    if (!attachTarget && typeof document !== 'undefined') {
        attachTarget = document.createElement('div')
        document.body.appendChild(attachTarget)
        createdAttachTarget = true
    }

    const globalOpts = options.global || {}
    const wrapper = mount(Component, {
        attachTo: attachTarget,
        props: {
            id: options.id || 'widget-1',
            props: options.props || {},
            state: options.state || {},
            ...(options.extraComponentProps || {})
        },
        global: {
            ...globalOpts,
            provide: {
                $socket: socket,
                $dataTracker: trackerObj.tracker,
                ...(globalOpts.provide || {}),
                ...(options.provide || {})
            }
        }
    })

    function unmount () {
        wrapper.unmount()
        if (headerTargetEl && headerTargetEl.parentNode) {
            headerTargetEl.parentNode.removeChild(headerTargetEl)
            headerTargetEl = null
        }
        if (createdAttachTarget && attachTarget && attachTarget.parentNode) {
            attachTarget.parentNode.removeChild(attachTarget)
            attachTarget = null
        }
    }

    return {
        wrapper,
        socket,
        tracker: trackerObj,
        headerTargetEl,
        pushMsg: trackerObj.pushMsg,
        loadWidget: trackerObj.loadWidget,
        pushUiUpdate: trackerObj.pushUiUpdate,
        setEnabled: trackerObj.setEnabled,
        actions: () => socket.actions(),
        changes: () => socket.changes(),
        unmount
    }
}

function createLocalCjsPlugin () {
    return {
        name: 'd2-local-cjs-to-esm',
        enforce: 'pre',
        transform (code, id) {
            if (!id || id.includes('node_modules')) return null
            const cleanId = id.split('?')[0].replace(/\\/g, '/')
            if (cleanId.startsWith(TEST_KIT_ROOT)) return null
            if (!cleanId.endsWith('.js') && !cleanId.endsWith('.cjs')) return null
            if (!/\bmodule\.exports\b/.test(code)) return null
            if (/\bexport\s+(default|const|let|var|function|class|\{)/.test(code)) return null

            return {
                code: `const module = { exports: {} };\nconst exports = module.exports;\n${code}\nexport default module.exports;\n`,
                map: null
            }
        }
    }
}

async function createD2VitestConfig (overrides = {}) {
    const cwd = overrides.cwd || process.cwd()
    const vueMod = await importPeer('@vitejs/plugin-vue', {
        cwd,
        reason: 'createD2VitestConfig requires @vitejs/plugin-vue.'
    })
    const vue = vueMod.default || vueMod

    const basePlugins = [vue(), createLocalCjsPlugin()]
    const extraPlugins = Array.isArray(overrides.plugins) ? overrides.plugins : []

    const { cwd: _cwd, plugins: _plugins, test: testOverrides, ...restOverrides } = overrides

    return {
        plugins: [...basePlugins, ...extraPlugins],
        test: {
            environment: 'happy-dom',
            exclude: ['**/node_modules/**', '**/dist/**', '**/e2e/**'],
            ...(testOverrides || {})
        },
        ...restOverrides
    }
}

module.exports = {
    createMockSocket,
    createMockDataTracker,
    mountD2Widget,
    createLocalCjsPlugin,
    createD2VitestConfig
}
