'use strict'

const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const { readD2Manifest } = require('./utils/manifest.js')

const CDN_URL_RE = /https?:\/\/(?:cdn\.|unpkg\.com|cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com)/i

function inspectD2Package (repoDir = process.cwd(), opts = {}) {
    const manifest = readD2Manifest(repoDir)
    const minBytes = opts.minBytes !== undefined ? opts.minBytes : 500
    const allowExternalCdn = Boolean(opts.allowExternalCdn)
    const errors = []
    const widgetSummaries = []
    const nodeSummaries = []
    const exampleSummaries = []

    // 1. Validate node-red.nodes
    const nodeEntries = Object.entries(manifest.nodes)
    if (nodeEntries.length === 0) {
        errors.push('package.json must declare at least one entry in "node-red.nodes"')
    }
    for (const [nodeName, relPath] of nodeEntries) {
        const absNodePath = path.resolve(manifest.dir, relPath)
        if (!fs.existsSync(absNodePath)) {
            errors.push(`Node "${nodeName}" file missing: ${relPath}`)
            continue
        }
        try {
            const mod = require(absNodePath)
            if (typeof mod !== 'function') {
                errors.push(`Node "${nodeName}" (${relPath}) must export a registration function`)
            } else {
                nodeSummaries.push({ name: nodeName, path: relPath, valid: true })
            }
        } catch (err) {
            errors.push(`Node "${nodeName}" (${relPath}) failed to load: ${err.message}`)
        }
    }

    // 2. Validate node-red-dashboard-2.widgets
    const widgetEntries = Object.entries(manifest.widgets)
    if (widgetEntries.length === 0) {
        errors.push('package.json must declare at least one entry in "node-red-dashboard-2.widgets"')
    }
    for (const [widgetName, meta] of widgetEntries) {
        if (!meta || typeof meta !== 'object') {
            errors.push(`Widget "${widgetName}" manifest entry must be an object`)
            continue
        }
        const outputFile = meta.output
        const componentName = meta.component
        if (!outputFile || typeof outputFile !== 'string') {
            errors.push(`Widget "${widgetName}" is missing "output" filename`)
            continue
        }
        if (!componentName || typeof componentName !== 'string') {
            errors.push(`Widget "${widgetName}" is missing "component" name`)
            continue
        }

        const bundlePath = path.resolve(manifest.dir, opts.resourcesDir || 'resources', outputFile)
        if (!fs.existsSync(bundlePath)) {
            errors.push(`Widget "${widgetName}" bundle missing: ${path.relative(manifest.dir, bundlePath)}`)
            continue
        }

        const content = fs.readFileSync(bundlePath, 'utf8')
        const bytes = Buffer.byteLength(content, 'utf8')
        if (bytes < minBytes) {
            errors.push(`Widget "${widgetName}" bundle is unexpectedly small (${bytes} bytes < ${minBytes})`)
        }
        if (!content.includes(componentName)) {
            errors.push(`Widget "${widgetName}" bundle does not expose component "${componentName}"`)
        }
        if (!opts.allowBundledVue) {
            if (!/\bVue\b/.test(content)) {
                errors.push(`Widget "${widgetName}" bundle does not reference externalized "Vue" global`)
            }
            // Heuristic check: full Vue 3 runtime contains both internal compiler/hydration markers
            if (content.includes('__VUE_HMR_RUNTIME__') || content.includes('initCustomFormatter')) {
                errors.push(`Widget "${widgetName}" bundle appears to inline Vue runtime internals instead of externalizing "vue"`)
            }
        }
        if (!allowExternalCdn && CDN_URL_RE.test(content)) {
            const match = content.match(CDN_URL_RE)
            errors.push(`Widget "${widgetName}" bundle contains forbidden external CDN URL near "${match ? match[0] : 'unknown'}"`)
        }

        widgetSummaries.push({
            name: widgetName,
            component: componentName,
            output: outputFile,
            bytes
        })
    }

    // 3. Validate examples/*.json
    for (const examplePath of manifest.examples) {
        const rel = path.relative(manifest.dir, examplePath)
        try {
            const parsed = JSON.parse(fs.readFileSync(examplePath, 'utf8'))
            if (!Array.isArray(parsed)) {
                errors.push(`Example flow "${rel}" must be a JSON array of Node-RED node objects`)
            } else {
                exampleSummaries.push({ path: rel, nodeCount: parsed.length })
            }
        } catch (err) {
            errors.push(`Example flow "${rel}" contains invalid JSON: ${err.message}`)
        }
    }

    return {
        valid: errors.length === 0,
        name: manifest.name,
        version: manifest.version,
        nodes: nodeSummaries,
        widgets: widgetSummaries,
        examples: exampleSummaries,
        errors
    }
}

function assertValidD2Package (repoDir = process.cwd(), opts = {}) {
    const summary = inspectD2Package(repoDir, opts)
    if (!summary.valid) {
        const formatted = summary.errors.map((e) => `  - ${e}`).join('\n')
        assert.fail(`Invalid Dashboard 2.0 package "${summary.name}":\n${formatted}`)
    }
    return summary
}

module.exports = {
    CDN_URL_RE,
    inspectD2Package,
    assertValidD2Package
}
