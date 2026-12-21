'use strict'

const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const EventEmitter = require('node:events')
const { openTwoClients, assertZeroExternalRequests, testOfflineReconnect } = require('../src/playwright.js')

describe('test-kit ./playwright helpers', () => {
    it('openTwoClients creates two isolated contexts and navigates both', async () => {
        const closed = []
        const navs = []
        const browser = {
            async newContext () {
                const id = closed.length + 1
                return {
                    async newPage () {
                        return { async goto (url) { navs.push({ id, url }) } }
                    },
                    async close () { closed.push(id) }
                }
            }
        }

        const clients = await openTwoClients(browser, 'http://127.0.0.1:1880/dashboard')
        assert.equal(navs.length, 2)
        assert.ok(clients.ctxA !== clients.ctxB)
        await clients.close()
        assert.equal(closed.length, 2)
    })

    it('assertZeroExternalRequests allows localhost/data/blob and fails on CDN requests', () => {
        const page = new EventEmitter()
        const guard = assertZeroExternalRequests(page)

        page.emit('request', { url: () => 'http://127.0.0.1:1880/dashboard/assets/app.js' })
        page.emit('request', { url: () => 'http://localhost:1880/socket.io/' })
        page.emit('request', { url: () => 'data:image/png;base64,abc' })
        page.emit('request', { url: () => 'blob:http://127.0.0.1/123' })
        guard.verify()

        page.emit('request', { url: () => 'https://cdn.jsdelivr.net/npm/echarts/dist/echarts.min.js' })
        assert.throws(() => guard.verify(), /cdn\.jsdelivr\.net/)
        guard.stop()
    })

    it('testOfflineReconnect toggles setOffline true then false', async () => {
        const calls = []
        const context = {
            async setOffline (state) { calls.push(state) }
        }
        await testOfflineReconnect(context, { offlineMs: 5 })
        assert.deepEqual(calls, [true, false])
    })
})
