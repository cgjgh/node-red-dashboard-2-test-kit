'use strict'

const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const net = require('node:net')
const { spawn, spawnSync } = require('node:child_process')
const { readD2Manifest } = require('../utils/manifest.js')
const { resolvePeer, makeMissingPeerError } = require('../utils/peer.js')

function getFreePort (host = '127.0.0.1') {
    return new Promise((resolve, reject) => {
        const srv = net.createServer()
        srv.unref()
        srv.on('error', reject)
        srv.listen(0, host, () => {
            const addr = srv.address()
            const port = addr && typeof addr === 'object' ? addr.port : 1880
            srv.close(() => resolve(port))
        })
    })
}

function removeDirWithRetry (dirPath, retries = 5, delayMs = 250) {
    for (let attempt = 0; attempt <= retries; attempt++) {
        try {
            if (fs.existsSync(dirPath)) {
                fs.rmSync(dirPath, { recursive: true, force: true })
            }
            return true
        } catch (err) {
            if ((err.code === 'EBUSY' || err.code === 'EPERM') && attempt < retries) {
                Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, delayMs)
                continue
            }
            return false
        }
    }
    return false
}

function killProcessTree (child) {
    if (!child || child.killed || child.exitCode !== null) return
    if (process.platform === 'win32') {
        try {
            spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
            return
        } catch {
            // Fall through to standard kill
        }
    }
    try {
        child.kill('SIGTERM')
    } catch {
        // Ignore already exited
    }
}

function linkWidgetIntoUserDir (cwd, pkgName, userDir) {
    const nmDir = path.join(userDir, 'node_modules')
    fs.mkdirSync(nmDir, { recursive: true })
    const parts = pkgName.split('/')
    const linkPath = path.join(nmDir, ...parts)
    if (parts.length > 1) {
        fs.mkdirSync(path.dirname(linkPath), { recursive: true })
    }
    if (!fs.existsSync(linkPath)) {
        const linkType = process.platform === 'win32' ? 'junction' : 'dir'
        fs.symlinkSync(cwd, linkPath, linkType)
    }
    return linkPath
}

function prepareLocalUserDir ({ cwd = process.cwd(), flowFile, port = 1880, dashboardPath = '/dashboard' } = {}) {
    const absCwd = path.resolve(cwd)
    const manifest = readD2Manifest(absCwd)
    const userDir = fs.mkdtempSync(path.join(os.tmpdir(), 'd2-dev-'))

    const settingsContent = `'use strict'
module.exports = {
    uiHost: '127.0.0.1',
    uiPort: ${Number(port)},
    flowFile: 'flows.json',
    editorTheme: {
        projects: { enabled: false }
    },
    logging: {
        console: {
            level: 'warn',
            metrics: false,
            audit: false
        }
    },
    exportGlobalContextKeys: false
}
`
    const settingsPath = path.join(userDir, 'settings.js')
    fs.writeFileSync(settingsPath, settingsContent, 'utf8')

    // Copy flow file if provided or default examples/demo-flow.json
    const resolvedFlow = flowFile
        ? path.resolve(absCwd, flowFile)
        : (fs.existsSync(path.join(absCwd, 'examples', 'demo-flow.json'))
            ? path.join(absCwd, 'examples', 'demo-flow.json')
            : null)

    const targetFlowPath = path.join(userDir, 'flows.json')
    if (resolvedFlow && fs.existsSync(resolvedFlow)) {
        fs.copyFileSync(resolvedFlow, targetFlowPath)
    } else {
        fs.writeFileSync(targetFlowPath, '[]\n', 'utf8')
    }

    const linkPath = linkWidgetIntoUserDir(absCwd, manifest.name, userDir)

    return {
        userDir,
        settingsPath,
        flowsPath: targetFlowPath,
        linkPath,
        packageName: manifest.name,
        dashboardPath,
        cleanup: () => removeDirWithRetry(userDir)
    }
}

async function waitForHttpOk (url, timeoutMs = 30000, intervalMs = 250) {
    const deadline = Date.now() + timeoutMs
    let lastError = null
    while (Date.now() < deadline) {
        try {
            const res = await fetch(url)
            if (res.ok) return true
            lastError = new Error(`HTTP ${res.status} from ${url}`)
        } catch (err) {
            lastError = err
        }
        await new Promise((r) => setTimeout(r, intervalMs))
    }
    throw new Error(`Timed out waiting for ${url} after ${timeoutMs}ms${lastError ? ` (${lastError.message})` : ''}`)
}

function createAdminClient (adminUrl) {
    const base = adminUrl.replace(/\/$/, '')
    return {
        async inject (nodeId) {
            const res = await fetch(`${base}/inject/${encodeURIComponent(nodeId)}`, { method: 'POST' })
            if (!res.ok) {
                throw new Error(`POST /inject/${nodeId} failed with HTTP ${res.status}`)
            }
            return true
        },
        async getFlows () {
            const res = await fetch(`${base}/flows`)
            if (!res.ok) {
                throw new Error(`GET /flows failed with HTTP ${res.status}`)
            }
            return res.json()
        },
        async deployFlows (flows) {
            const res = await fetch(`${base}/flows`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(flows)
            })
            if (!res.ok) {
                throw new Error(`POST /flows failed with HTTP ${res.status}`)
            }
            return true
        }
    }
}

async function startLocalDashboard (opts = {}) {
    const cwd = path.resolve(opts.cwd || process.cwd())
    const dashboardPath = opts.dashboardPath || '/dashboard'
    const timeoutMs = opts.timeoutMs || 30000

    const nodeRedPkg = resolvePeer('node-red/package.json', { cwd })
    if (!nodeRedPkg) {
        throw makeMissingPeerError('node-red', 'Local d2-dev backend requires Node-RED.')
    }
    const dashPkg = resolvePeer('@flowfuse/node-red-dashboard/package.json', { cwd })
    if (!dashPkg) {
        throw makeMissingPeerError('@flowfuse/node-red-dashboard', 'Local d2-dev backend requires FlowFuse Dashboard 2.0.')
    }

    const nodeRedBin = path.join(path.dirname(nodeRedPkg), 'red.js')
    const port = opts.port && opts.port > 0 ? Number(opts.port) : await getFreePort('127.0.0.1')
    const prepared = prepareLocalUserDir({ cwd, flowFile: opts.flowFile, port, dashboardPath })

    const nodePathParts = [
        path.join(cwd, 'node_modules'),
        path.join(path.dirname(nodeRedPkg), '..'),
        path.join(path.dirname(dashPkg), '..', '..'),
        process.env.NODE_PATH || ''
    ].filter(Boolean)

    const child = spawn(process.execPath, [
        nodeRedBin,
        '--userDir', prepared.userDir,
        '--settings', prepared.settingsPath
    ], {
        env: {
            ...process.env,
            NODE_PATH: nodePathParts.join(path.delimiter)
        },
        stdio: opts.stdio || ['ignore', 'pipe', 'pipe']
    })

    const logs = []
    if (child.stdout) child.stdout.on('data', (d) => logs.push(String(d)))
    if (child.stderr) child.stderr.on('data', (d) => logs.push(String(d)))

    let stopped = false
    const stop = async () => {
        if (stopped) return
        stopped = true
        process.off('SIGINT', onSignal)
        process.off('SIGTERM', onSignal)
        process.off('exit', onExit)
        killProcessTree(child)
        await new Promise((r) => setTimeout(r, 150))
        prepared.cleanup()
    }

    const onSignal = () => {
        killProcessTree(child)
        prepared.cleanup()
        process.exit(130)
    }
    const onExit = () => {
        killProcessTree(child)
        prepared.cleanup()
    }
    process.on('SIGINT', onSignal)
    process.on('SIGTERM', onSignal)
    process.on('exit', onExit)

    const url = `http://127.0.0.1:${port}`
    const adminUrl = `${url}`
    const dashboardUrl = `${url}${dashboardPath.startsWith('/') ? dashboardPath : '/' + dashboardPath}`

    try {
        await waitForHttpOk(`${adminUrl}/flows`, timeoutMs)
        await waitForHttpOk(dashboardUrl, timeoutMs)
    } catch (err) {
        await stop()
        const tail = logs.slice(-10).join('')
        throw new Error(`${err.message}${tail ? '\nNode-RED output:\n' + tail : ''}`)
    }

    const admin = createAdminClient(adminUrl)

    return {
        backend: 'local',
        port,
        url,
        adminUrl,
        dashboardUrl,
        userDir: prepared.userDir,
        inject: admin.inject,
        getFlows: admin.getFlows,
        deployFlows: admin.deployFlows,
        stop
    }
}

module.exports = {
    getFreePort,
    removeDirWithRetry,
    linkWidgetIntoUserDir,
    prepareLocalUserDir,
    waitForHttpOk,
    createAdminClient,
    startLocalDashboard
}
