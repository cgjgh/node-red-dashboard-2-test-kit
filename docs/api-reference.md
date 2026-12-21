# API Reference

Every subpath export works with CommonJS `require()` and ESM `import` on Node 18+.

---

## `@cgjgh/node-red-dashboard-2-test-kit/server`

Zero-dependency, runner-agnostic mock harness for Node-RED Dashboard 2.0 server nodes.

### `createWidgetHarness(registerFn, nodeType, config?, opts?)`

| Parameter | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `registerFn` | `Function` | *(required)* | Module export `function (RED) { ... }` from `nodes/*.js`. |
| `nodeType` | `string` | *(required)* | Registered node type passed to `RED.nodes.registerType`. |
| `config` | `object` | `{}` | Initial node configuration object. |
| `opts.datastore` | `Map` | `new Map()` | Shared `base.stores.data` backing map. |
| `opts.stateStore` | `Map` | `new Map()` | Shared `base.stores.state` backing map. |
| `opts.groupId` | `string` | `'group-1'` | Mock `ui-group` ID returned by `RED.nodes.getNode`. |
| `opts.nodeId` | `string` | `` `${nodeType}-1` `` | Fallback node ID when `config.id` is omitted. |
| `opts.nodes` | `Map` | `new Map()` | Extra mock config nodes returned by `RED.nodes.getNode(id)`. |
| `opts.baseOverrides` | `object` | `{}` | Overrides merged into mock `ui-base`. |
| `opts.redOverrides` | `object` | `{}` | Overrides merged into mock `RED`. |

**Returns:**

| Member | Type | Description |
| :--- | :--- | :--- |
| `node` | `object` | Live Node-RED node instance (`id`, `on`, `emit`, `send`, `warn`, `error`, `status`). |
| `evts` | `object` | Event hooks passed to `group.register(node, config, evts)`. |
| `config` | `object` | Normalized config passed to `group.register`. |
| `base` | `object` | Mock `ui-base` (`stores.data`, `stores.state`, `emit`). |
| `sent` | `Array` | Every message sent downstream via `node.send` or `send()`. |
| `warnings` | `Array` | Every `node.warn(...)` call. |
| `errors` | `Array` | Every `node.error(...)` call or `done(err)`. |
| `broadcasts` | `Array` | Every `{ event, payload, nodeId }` passed to `base.emit`. |
| `datastore` | `Map` | Backing map for `base.stores.data`. |
| `stateStore` | `Map` | Backing map for `base.stores.state`. |
| `connectClient(opts?)` | `Function` | Creates a mock Socket.IO client (see below). |
| `input(msg)` | `Function` | Invokes `evts.onInput(msg, send, done)` (or `beforeSend` + datastore save + `send` if omitted). |
| `redeploy(nextConfig?)` | `Function` | Calls `close()` and spins up a fresh instance sharing the same `datastore` and `stateStore`. |
| `close()` | `Function` | Emits `'close'` once on the node instance. |

### `connectClient({ id = 'sock-1', user, handshake }?)`

Returns a mock Socket.IO connection object:
- `id`, `user`, `handshake`, `received` (array of `{ event, payload }` emitted directly to this socket).
- `action(payload, extraMsg?)`: dispatches `evts.onSocket['widget-action']` or default `evts.onAction` + `evts.beforeSend`.
- `change(payload, extraMsg?)`: dispatches `evts.onSocket['widget-change']`, `evts.onChange(conn, msg)`, or `evts.onChange === true` (+ `beforeSend`, datastore save, `node.send`).
- `emitSocket(event, payload, extraMsg?)`: dispatches custom `evts.onSocket[event]`.

Every client call merges `socketId` and `user` into `msg._client` without clobbering existing fields.

---

## `@cgjgh/node-red-dashboard-2-test-kit/bundle`

Zero-dependency manifest, offline UMD bundle, and example flow checks.

### `inspectD2Package(repoDir?, opts?)`

Returns `{ valid, name, version, nodes, widgets, examples, errors }`.

### `assertValidD2Package(repoDir?, opts?)`

Runs `inspectD2Package` and throws an `AssertionError` listing every failed check if `valid === false`; returns the summary object on success.

**Options (`opts`):**

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `resourcesDir` | `string` | `'resources'` | Directory containing built `.umd.js` files. |
| `minBytes` | `number` | `500` | Minimum expected bundle size in bytes. |
| `allowExternalCdn` | `boolean` | `false` | Permit URLs matching `cdn.`, `unpkg.com`, `cdn.jsdelivr.net`, or `cdnjs.cloudflare.com`. |
| `allowBundledVue` | `boolean` | `false` | Skip checking for externalized `Vue` global / inlined Vue runtime markers. |

**Checks performed:**
1. Every `node-red.nodes` entry exists and exports a registration `function`.
2. Every `node-red-dashboard-2.widgets` entry declares `output` and `component`, exists in `resourcesDir`, meets `minBytes`, exposes `component`, externalizes `Vue`, and contains no forbidden CDN URLs.
3. Every `examples/*.json` file parses as a JSON array of Node-RED node objects.

---

## `@cgjgh/node-red-dashboard-2-test-kit/vue`

Optional peers: `vitest`, `@vue/test-utils`, `happy-dom`, `@vitejs/plugin-vue`, `vue`.

### `createD2VitestConfig(overrides?)`

Async function returning a Vitest config pre-configured with `@vitejs/plugin-vue`, `createLocalCjsPlugin()`, `test.environment: 'happy-dom'`, and `e2e/` excluded. Pass `overrides.cwd` when running from outside the widget root.

### `mountD2Widget(Component, options?)`

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `id` | `string` | `'widget-1'` | Passed as Dashboard 2.0 `id` prop. |
| `props` | `object` | `{}` | Passed as Dashboard 2.0 `props` prop (editor config snapshot). |
| `state` | `object` | `{}` | Passed as Dashboard 2.0 `state` prop (dynamic overrides). |
| `headerTarget` | `boolean` | `false` | Appends `<div id="app-bar-actions">` to `document.body` (removed on `unmount()`). |
| `connected` | `boolean` | `true` | Initial `socket.connected` state. |
| `attachTo` | `Element` | *(auto div)* | Mount target element in `document.body`. |
| `socket` | `object` | *(auto mock)* | Custom mock socket instance. |
| `provide` | `object` | `{}` | Extra Vue `provide` injections. |
| `global` | `object` | `{}` | Extra `@vue/test-utils` `global` options. |
| `extraComponentProps` | `object` | `{}` | Additional component props merged alongside `id`/`props`/`state`. |
| `cwd` | `string` | `process.cwd()` | Anchor directory for resolving `@vue/test-utils`. |

**Returns:** `{ wrapper, socket, tracker, headerTargetEl, pushMsg, loadWidget, pushUiUpdate, setEnabled, actions, changes, unmount }`.

### `createMockSocket({ connected = true }?)`

Creates an EventEmitter-style mock socket with `.connected`, `.emitted`, `.emit()`, `.on()`, `.off()`, `.trigger()`, `.triggerDisconnect()`, `.triggerConnect()`, `.actions()`, `.changes()`, and `.clear()`.

### `createMockDataTracker()`

Captures `(widgetId, onInput, onLoad, onDynamicProperties, onSync)` and exposes `.tracker`, `.handlers`, `.pushMsg(msg)`, `.loadWidget(msg)`, `.pushUiUpdate(obj)`, and `.setEnabled(bool)`.

### `createLocalCjsPlugin()`

Vite pre-transform plugin converting consumer CommonJS `.js`/`.cjs` files outside `node_modules` (and outside `test-kit` itself) into ESM default exports during Vitest runs and `d2-workbench` dev mode.

---

## `@cgjgh/node-red-dashboard-2-test-kit/runner`

### `startLiveDashboard(opts?)`

Dispatches to the local isolated Node-RED runner (default) or Docker runner (`backend: 'docker'`).

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `cwd` | `string` | `process.cwd()` | Widget repository root. |
| `backend` | `'local' \| 'docker'` | `'local'` | Execution backend. |
| `flowFile` | `string` | `examples/demo-flow.json` | Flow JSON copied into `flows.json` (empty array if missing). |
| `port` | `number` | `0` (ephemeral) | Bound strictly to `127.0.0.1`. |
| `dashboardPath` | `string` | `'/dashboard'` | URL path polled for Dashboard 2.0 readiness. |
| `image` | `string` | `'nodered/node-red:latest'` | Docker image (Docker backend only). |
| `cacheVolume` | `string` | `'d2-test-kit-nr-cache'` | Docker named volume caching `@flowfuse/node-red-dashboard`. |
| `timeoutMs` | `number` | `30000` (local) / `120000` (docker) | Readiness poll timeout. |

**Returns:** `{ backend, port, url, adminUrl, dashboardUrl, inject(nodeId), getFlows(), deployFlows(flows), stop() }` (plus `userDir` for local or `containerName` for Docker).

Also exports lower-level testable helpers: `prepareLocalUserDir(opts)` and `buildDockerRunArgs(opts)`.

---

## `@cgjgh/node-red-dashboard-2-test-kit/playwright`

Optional peer: `@playwright/test`.

### `createD2PlaywrightTest(opts?)`

Extends `@playwright/test` with a worker-scoped `dashboard` fixture calling `startLiveDashboard(opts)` and guaranteeing `dashboard.stop()` after worker teardown.

### `openTwoClients(browser, url?, options?)`

Creates two isolated `BrowserContext`s (`ctxA`/`pageA` and `ctxB`/`pageB`), optionally navigates both to `url`, and returns `{ ctxA, pageA, ctxB, pageB, close }`.

### `assertZeroExternalRequests(page, { allowHosts = ['127.0.0.1', 'localhost'] }?)`

Tracks all HTTP(S)/WS(S) requests on `page` (ignoring `data:`, `blob:`, and `about:`). Returns `{ requests, stop(), verify() }`; `verify()` throws an `AssertionError` listing any disallowed external URLs.

### `testOfflineReconnect(context, { offlineMs = 500 }?)`

Calls `context.setOffline(true)`, waits `offlineMs`, then calls `context.setOffline(false)`.
