'use strict'

const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { prepareLocalUserDir, buildDockerRunArgs } = require('../src/runner/index.js')
const { requirePeer } = require('../src/utils/peer.js')

describe('test-kit ./runner & peer resolution', () => {
    it('creates isolated temp userDir with scoped junction symlink and loopback settings.js', () => {
        const fakeWidgetDir = fs.mkdtempSync(path.join(os.tmpdir(), 'd2-fake-widget-'))
        fs.writeFileSync(path.join(fakeWidgetDir, 'package.json'), JSON.stringify({
            name: '@cgjgh/fake-widget',
            version: '1.0.0'
        }), 'utf8')
        fs.mkdirSync(path.join(fakeWidgetDir, 'examples'), { recursive: true })
        fs.writeFileSync(path.join(fakeWidgetDir, 'examples', 'demo-flow.json'), '[{"id":"a"}]', 'utf8')

        const prepared = prepareLocalUserDir({ cwd: fakeWidgetDir, port: 1999 })
        try {
            assert.equal(fs.existsSync(prepared.userDir), true)
            assert.equal(fs.existsSync(prepared.settingsPath), true)
            const settings = fs.readFileSync(prepared.settingsPath, 'utf8')
            assert.match(settings, /uiHost:\s*'127\.0\.0\.1'/)
            assert.match(settings, /uiPort:\s*1999/)
            assert.equal(fs.readFileSync(prepared.flowsPath, 'utf8'), '[{"id":"a"}]')
            assert.equal(fs.existsSync(prepared.linkPath), true)
            assert.match(prepared.linkPath.replace(/\\/g, '/'), /node_modules\/@cgjgh\/fake-widget$/)
        } finally {
            prepared.cleanup()
            fs.rmSync(fakeWidgetDir, { recursive: true, force: true })
        }
        assert.equal(fs.existsSync(prepared.userDir), false)
    })

    it('builds Docker run args with read-only /widget mount, cache volume, and loopback port', () => {
        const args = buildDockerRunArgs({
            cwd: process.cwd(),
            flowsPath: path.join(process.cwd(), 'package.json'),
            packageName: '@cgjgh/node-red-dashboard-2-ui-time-range',
            containerName: 'd2-test-123',
            port: 1889
        })
        assert.ok(args.includes('127.0.0.1:1889:1880'))
        assert.ok(args.some((a) => a.endsWith(':/widget:ro')))
        assert.ok(args.includes('d2-test-kit-nr-cache:/cache'))
        assert.ok(args.includes('nodered/node-red:latest'))
        const script = args.at(-1)
        assert.match(script, /\/data\/node_modules\/@cgjgh\/node-red-dashboard-2-ui-time-range/)
    })

    it('throws actionable install hint when optional peer is missing', () => {
        assert.throws(
            () => requirePeer('definitely-nonexistent-d2-peer-pkg'),
            (err) => {
                assert.equal(err.code, 'D2_MISSING_PEER')
                assert.match(err.message, /npm install -D definitely-nonexistent-d2-peer-pkg/)
                return true
            }
        )
    })
})
