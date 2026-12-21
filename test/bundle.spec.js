'use strict'

const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { assertValidD2Package, inspectD2Package } = require('../src/bundle.js')

function makeTempPkg ({ pkg, files = {} }) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'd2-bundle-test-'))
    fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify(pkg, null, 2), 'utf8')
    for (const [rel, content] of Object.entries(files)) {
        const full = path.join(dir, rel)
        fs.mkdirSync(path.dirname(full), { recursive: true })
        fs.writeFileSync(full, content, 'utf8')
    }
    return {
        dir,
        cleanup: () => fs.rmSync(dir, { recursive: true, force: true })
    }
}

const VALID_BUNDLE = (component) =>
    `(function(global, factory){ global.${component} = factory(global.Vue); })(this, function(Vue){ /* ${'x'.repeat(600)} */ return { name: '${component}', Vue }; });`

describe('test-kit ./bundle verifier', () => {
    it('passes for a valid multi-widget package with valid examples', () => {
        const tmp = makeTempPkg({
            pkg: {
                name: '@cgjgh/multi-widget',
                version: '1.0.0',
                'node-red': {
                    nodes: {
                        'ui-alpha': 'nodes/ui-alpha.js',
                        'ui-beta': 'nodes/ui-beta.js'
                    }
                },
                'node-red-dashboard-2': {
                    widgets: {
                        'ui-alpha': { output: 'ui-alpha.umd.js', component: 'UIAlpha' },
                        'ui-beta': { output: 'ui-beta.umd.js', component: 'UIBeta' }
                    }
                }
            },
            files: {
                'nodes/ui-alpha.js': 'module.exports = function(RED) {}',
                'nodes/ui-beta.js': 'module.exports = function(RED) {}',
                'resources/ui-alpha.umd.js': VALID_BUNDLE('UIAlpha'),
                'resources/ui-beta.umd.js': VALID_BUNDLE('UIBeta'),
                'examples/demo.json': JSON.stringify([{ id: 'n1', type: 'ui-alpha' }])
            }
        })
        try {
            const summary = assertValidD2Package(tmp.dir)
            assert.equal(summary.valid, true)
            assert.equal(summary.widgets.length, 2)
            assert.equal(summary.examples.length, 1)
        } finally {
            tmp.cleanup()
        }
    })

    it('reports missing bundle, CDN URL, missing export, and malformed example JSON', () => {
        const tmp = makeTempPkg({
            pkg: {
                name: '@cgjgh/broken-widget',
                'node-red': {
                    nodes: {
                        'ui-bad': 'nodes/ui-bad.js'
                    }
                },
                'node-red-dashboard-2': {
                    widgets: {
                        'ui-missing': { output: 'missing.umd.js', component: 'UIMissing' },
                        'ui-cdn': { output: 'ui-cdn.umd.js', component: 'ExpectedComp' }
                    }
                }
            },
            files: {
                'nodes/ui-bad.js': 'module.exports = function(RED) {}',
                'resources/ui-cdn.umd.js': `/* ${'x'.repeat(600)} https://cdn.jsdelivr.net/npm/foo */`,
                'examples/bad.json': '{not-an-array}'
            }
        })
        try {
            const res = inspectD2Package(tmp.dir)
            assert.equal(res.valid, false)
            const joined = res.errors.join('\n')
            assert.match(joined, /missing\.umd\.js/)
            assert.match(joined, /ExpectedComp/)
            assert.match(joined, /external CDN URL/)
            assert.match(joined, /invalid JSON/)
            assert.throws(() => assertValidD2Package(tmp.dir))
        } finally {
            tmp.cleanup()
        }
    })
})
