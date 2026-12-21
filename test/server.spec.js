'use strict'

const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const { createWidgetHarness } = require('../src/server.js')

describe('test-kit ./server harness', () => {
    it('supports onSocket widget-action, multi-client user metadata, and close()', () => {
        let closed = false
        const registerFn = (RED) => {
            function DemoNode (config) {
                RED.nodes.createNode(this, config)
                const node = this
                const group = RED.nodes.getNode(config.group)
                group.register(node, config, {
                    onSocket: {
                        'widget-action': (conn, id, msg) => {
                            if (id !== node.id) return
                            conn.emit(`msg-input:${node.id}`, { echo: msg.payload })
                            node.send(msg)
                        }
                    },
                    onInput: (msg, send, done) => {
                        send({ payload: `in:${msg.payload}` })
                        done()
                    }
                })
                node.on('close', () => { closed = true })
            }
            RED.nodes.registerType('ui-demo', DemoNode)
        }

        const h = createWidgetHarness(registerFn, 'ui-demo', { id: 'demo-1' })
        const alice = h.connectClient({ id: 'sock-a', user: { username: 'alice' } })
        const bob = h.connectClient({ id: 'sock-b', user: { username: 'bob' } })

        alice.action({ value: 1 })
        bob.action({ value: 2 })

        assert.equal(h.sent.length, 2)
        assert.deepEqual(h.sent[0]._client, { socketId: 'sock-a', user: { username: 'alice' } })
        assert.deepEqual(h.sent[1]._client, { socketId: 'sock-b', user: { username: 'bob' } })
        assert.equal(alice.received.length, 1)
        assert.deepEqual(alice.received[0].payload, { echo: { value: 1 } })
        assert.equal(bob.received.length, 1)

        h.input({ payload: 'hello' })
        assert.equal(h.sent[2].payload, 'in:hello')

        h.close()
        assert.equal(closed, true)
    })

    it('supports default onAction + beforeSend, onChange datastore save, and redeploy()', () => {
        const registerFn = (RED) => {
            function CounterNode (config) {
                RED.nodes.createNode(this, config)
                const node = this
                const group = RED.nodes.getNode(config.group)
                const base = group.getBase()
                const saved = base.stores.data.get(node.id)
                node.initialCount = saved ? saved.payload : (config.start || 0)

                group.register(node, config, {
                    onAction: true,
                    onChange: true,
                    beforeSend: (msg) => ({ ...msg, decorated: true })
                })
            }
            RED.nodes.registerType('ui-counter', CounterNode)
        }

        const h1 = createWidgetHarness(registerFn, 'ui-counter', { id: 'ctr-1', start: 10 })
        assert.equal(h1.node.initialCount, 10)

        const client = h1.connectClient({ id: 'sock-1' })
        client.action('clicked')
        assert.equal(h1.sent.length, 1)
        assert.equal(h1.sent[0].decorated, true)
        assert.equal(h1.sent[0].payload, 'clicked')

        client.change(42)
        assert.equal(h1.datastore.get('ctr-1').payload, 42)

        const h2 = h1.redeploy({ start: 0 })
        assert.equal(h2.node.initialCount, 42)
        h2.base.stores.state.set(h2.base, h2.node, {}, 'label', 'Updated')
        assert.equal(h2.base.stores.state.getProperty('ctr-1', 'label'), 'Updated')
        assert.equal(h2.base.stores.state.getProperty('ctr-1', 'missing'), undefined)
        h2.close()
    })
})
