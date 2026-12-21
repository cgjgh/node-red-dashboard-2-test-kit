#!/usr/bin/env node
'use strict'

const { startLiveDashboard } = require('../src/runner/index.js')

function parseArgs (argv) {
    const out = { cwd: process.cwd(), backend: 'local' }
    for (let i = 0; i < argv.length; i++) {
        const arg = argv[i]
        if (arg === '--docker') out.backend = 'docker'
        else if (arg === '--image' && argv[i + 1]) out.image = argv[++i]
        else if (arg === '--flow' && argv[i + 1]) out.flowFile = argv[++i]
        else if (arg === '--port' && argv[i + 1]) out.port = Number(argv[++i])
        else if (arg === '--dashboard-path' && argv[i + 1]) out.dashboardPath = argv[++i]
        else if (arg === '--cwd' && argv[i + 1]) out.cwd = argv[++i]
    }
    return out
}

async function main () {
    const opts = parseArgs(process.argv.slice(2))
    const dash = await startLiveDashboard(opts)
    console.log(`\n  Node-RED (${dash.backend}) ready:`)
    console.log(`    Admin:     ${dash.adminUrl}`)
    console.log(`    Dashboard: ${dash.dashboardUrl}\n`)

    const shutdown = async () => {
        await dash.stop()
        process.exit(0)
    }
    process.on('SIGINT', shutdown)
    process.on('SIGTERM', shutdown)
}

if (require.main === module) {
    main().catch((err) => {
        console.error(err.message || err)
        process.exit(1)
    })
}

module.exports = { parseArgs }
