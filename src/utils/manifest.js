'use strict'

const fs = require('node:fs')
const path = require('node:path')

function readD2Manifest (repoDir = process.cwd()) {
    const absDir = path.resolve(repoDir)
    const pkgPath = path.join(absDir, 'package.json')
    if (!fs.existsSync(pkgPath)) {
        throw new Error(`No package.json found in ${absDir}`)
    }
    const raw = fs.readFileSync(pkgPath, 'utf8')
    const pkg = JSON.parse(raw)

    const nodes = (pkg['node-red'] && pkg['node-red'].nodes && typeof pkg['node-red'].nodes === 'object')
        ? pkg['node-red'].nodes
        : {}

    const d2 = (pkg['node-red-dashboard-2'] && typeof pkg['node-red-dashboard-2'] === 'object')
        ? pkg['node-red-dashboard-2']
        : {}

    const widgets = (d2.widgets && typeof d2.widgets === 'object')
        ? d2.widgets
        : {}

    const examplesDir = path.join(absDir, 'examples')
    let examples = []
    if (fs.existsSync(examplesDir) && fs.statSync(examplesDir).isDirectory()) {
        examples = fs.readdirSync(examplesDir)
            .filter((f) => f.toLowerCase().endsWith('.json'))
            .sort()
            .map((f) => path.join(examplesDir, f))
    }

    return {
        dir: absDir,
        pkgPath,
        pkg,
        name: pkg.name || path.basename(absDir),
        version: pkg.version || '0.0.0',
        nodes,
        widgets,
        examples
    }
}

module.exports = {
    readD2Manifest
}
