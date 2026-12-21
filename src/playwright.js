'use strict'

const assert = require('node:assert/strict')
const { requirePeer } = require('./utils/peer.js')
const { startLiveDashboard } = require('./runner/index.js')

function createD2PlaywrightTest (opts = {}) {
    const cwd = opts.cwd || process.cwd()
    const pw = requirePeer('@playwright/test', {
        cwd,
        reason: 'createD2PlaywrightTest requires @playwright/test.'
    })

    return pw.test.extend({
        dashboard: [async ({}, use) => {
            const instance = await startLiveDashboard({ ...opts, cwd })
            try {
                await use(instance)
            } finally {
                await instance.stop()
            }
        }, { scope: 'worker' }]
    })
}

async function openTwoClients (browser, url, options = {}) {
    const ctxA = await browser.newContext(options.contextA || {})
    const ctxB = await browser.newContext(options.contextB || {})
    const pageA = await ctxA.newPage()
    const pageB = await ctxB.newPage()

    if (url) {
        await Promise.all([
            pageA.goto(url, options.goto),
            pageB.goto(url, options.goto)
        ])
    }

    return {
        ctxA,
        pageA,
        ctxB,
        pageB,
        async close () {
            await Promise.all([ctxA.close(), ctxB.close()])
        }
    }
}

function assertZeroExternalRequests (page, { allowHosts = ['127.0.0.1', 'localhost'] } = {}) {
    const external = []
    const allowed = new Set(allowHosts.map((h) => h.toLowerCase()))

    const listener = (request) => {
        const rawUrl = typeof request.url === 'function' ? request.url() : String(request.url || '')
        if (!rawUrl || rawUrl.startsWith('data:') || rawUrl.startsWith('blob:') || rawUrl.startsWith('about:')) {
            return
        }
        try {
            const parsed = new URL(rawUrl)
            if (parsed.protocol === 'http:' || parsed.protocol === 'https:' || parsed.protocol === 'ws:' || parsed.protocol === 'wss:') {
                if (!allowed.has(parsed.hostname.toLowerCase())) {
                    external.push(rawUrl)
                }
            }
        } catch {
            // Ignore non-URL strings
        }
    }

    page.on('request', listener)

    return {
        requests: external,
        stop () {
            if (typeof page.off === 'function') page.off('request', listener)
            else if (typeof page.removeListener === 'function') page.removeListener('request', listener)
        },
        verify () {
            assert.equal(
                external.length,
                0,
                `Expected zero external network requests, found ${external.length}:\n  - ${external.join('\n  - ')}`
            )
        }
    }
}

async function testOfflineReconnect (context, { offlineMs = 500 } = {}) {
    await context.setOffline(true)
    if (offlineMs > 0) {
        await new Promise((r) => setTimeout(r, offlineMs))
    }
    await context.setOffline(false)
}

module.exports = {
    createD2PlaywrightTest,
    openTwoClients,
    assertZeroExternalRequests,
    testOfflineReconnect
}
