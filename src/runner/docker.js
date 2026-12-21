'use strict'

const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const { readD2Manifest } = require('../utils/manifest.js')
const { getFreePort, waitForHttpOk, createAdminClient, removeDirWithRetry } = require('./local.js')

const DEFAULT_IMAGE = 'nodered/node-red:latest'
const CACHE_VOLUME = 'd2-test-kit-nr-cache'

function buildDockerRunArgs ({
    cwd = process.cwd(),
    flowsPath,
    packageName,
    containerName = 'd2-dev-nr',
    port = 1880,
    image = DEFAULT_IMAGE,
    cacheVolume = CACHE_VOLUME
} = {}) {
    const absCwd = path.resolve(cwd)
    const parts = (packageName || 'd2-widget').split('/')
    const linkTarget = `/data/node_modules/${parts.join('/')}`
    const linkParent = path.posix.dirname(linkTarget)

    const bootstrapScript = [
        'set -e',
        'if [ ! -d /cache/node_modules/@flowfuse/node-red-dashboard ]; then',
        '  mkdir -p /cache',
        '  npm --prefix /cache install --no-audit --no-fund @flowfuse/node-red-dashboard',
        'fi',
        'mkdir -p /data/node_modules',
        'cp -rn /cache/node_modules/. /data/node_modules/ 2>/dev/null || true',
        `mkdir -p ${linkParent}`,
        `ln -sfn /widget ${linkTarget}`,
        'exec /usr/src/node-red/entrypoint.sh'
    ].join('; ')

    const args = [
        'run', '-d', '--rm',
        '--name', containerName,
        '-p', `127.0.0.1:${Number(port)}:1880`,
        '-v', `${absCwd}:/widget:ro`,
        '-v', `${cacheVolume}:/cache`
    ]

    if (flowsPath) {
        args.push('-v', `${path.resolve(flowsPath)}:/data/flows.json:ro`)
    }

    args.push(image, 'sh', '-c', bootstrapScript)
    return args
}

function assertDockerAvailable () {
    const res = spawnSync('docker', ['info'], { stdio: 'ignore' })
    if (res.error || res.status !== 0) {
        throw new Error('Docker daemon is not running or Docker CLI is unavailable. Start Docker Desktop or omit --docker to use the local backend.')
    }
}

async function startDockerDashboard (opts = {}) {
    assertDockerAvailable()
    const cwd = path.resolve(opts.cwd || process.cwd())
    const manifest = readD2Manifest(cwd)
    const dashboardPath = opts.dashboardPath || '/dashboard'
    const image = opts.image || DEFAULT_IMAGE
    const timeoutMs = opts.timeoutMs || 120000
    const port = opts.port && opts.port > 0 ? Number(opts.port) : await getFreePort('127.0.0.1')
    const containerName = `d2-dev-${Date.now()}-${Math.floor(Math.random() * 10000)}`

    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'd2-docker-'))
    const flowsPath = path.join(tempDir, 'flows.json')
    const sourceFlow = opts.flowFile
        ? path.resolve(cwd, opts.flowFile)
        : (fs.existsSync(path.join(cwd, 'examples', 'demo-flow.json'))
            ? path.join(cwd, 'examples', 'demo-flow.json')
            : null)

    if (sourceFlow && fs.existsSync(sourceFlow)) {
        fs.copyFileSync(sourceFlow, flowsPath)
    } else {
        fs.writeFileSync(flowsPath, '[]\n', 'utf8')
    }

    const args = buildDockerRunArgs({
        cwd,
        flowsPath,
        packageName: manifest.name,
        containerName,
        port,
        image,
        cacheVolume: opts.cacheVolume || CACHE_VOLUME
    })

    const runRes = spawnSync('docker', args, { encoding: 'utf8' })
    if (runRes.status !== 0) {
        removeDirWithRetry(tempDir)
        throw new Error(`Failed to start Docker container: ${runRes.stderr || runRes.stdout}`)
    }

    let stopped = false
    const stop = async () => {
        if (stopped) return
        stopped = true
        process.off('SIGINT', onSignal)
        process.off('SIGTERM', onSignal)
        process.off('exit', onExit)
        try {
            spawnSync('docker', ['rm', '-f', containerName], { stdio: 'ignore' })
        } catch {
            // Ignore cleanup errors
        }
        removeDirWithRetry(tempDir)
    }

    const onSignal = () => {
        spawnSync('docker', ['rm', '-f', containerName], { stdio: 'ignore' })
        removeDirWithRetry(tempDir)
        process.exit(130)
    }
    const onExit = () => {
        spawnSync('docker', ['rm', '-f', containerName], { stdio: 'ignore' })
        removeDirWithRetry(tempDir)
    }
    process.on('SIGINT', onSignal)
    process.on('SIGTERM', onSignal)
    process.on('exit', onExit)

    const url = `http://127.0.0.1:${port}`
    const adminUrl = url
    const dashboardUrl = `${url}${dashboardPath.startsWith('/') ? dashboardPath : '/' + dashboardPath}`

    try {
        await waitForHttpOk(`${adminUrl}/flows`, timeoutMs, 500)
        await waitForHttpOk(dashboardUrl, timeoutMs, 500)
    } catch (err) {
        await stop()
        throw err
    }

    const admin = createAdminClient(adminUrl)

    return {
        backend: 'docker',
        containerName,
        port,
        url,
        adminUrl,
        dashboardUrl,
        inject: admin.inject,
        getFlows: admin.getFlows,
        deployFlows: admin.deployFlows,
        stop
    }
}

module.exports = {
    DEFAULT_IMAGE,
    CACHE_VOLUME,
    buildDockerRunArgs,
    assertDockerAvailable,
    startDockerDashboard
}
