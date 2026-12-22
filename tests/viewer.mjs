import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createInterface } from 'node:readline'

const server = spawn(process.execPath, ['server.mjs', '--demo'], {
  env: { ...process.env, BRIDGE_PORT: '0' },
  stdio: ['ignore', 'pipe', 'inherit']
})
const timer = setTimeout(() => server.kill(), 20000)
try {
  const lines = createInterface({ input: server.stdout })
  const { value: base } = await lines[Symbol.asyncIterator]().next()
  assert.match(base, /^http:\/\/127\.0\.0\.1:\d+$/)
  const get = async (path, status = 200, options = {}) => {
    const res = await fetch(base + path, options)
    assert.equal(res.status, status, path)
    return res
  }
  assert.equal((await (await get('/ping')).json()).ok, true)
  assert.deepEqual(await (await get('/map-references')).json(),{maps:[],npcs:[],staticAssets:[],npcAssets:[]})
  const info = await (await get('/environment')).json()
  assert.equal(info.mode, 'demo')
  assert.deepEqual(info.checks, [])
  await get('/laboratorio.txt', 404)
  await get('/environment.mjs', 404)
  await get('/environment', 405, {method:'POST'})
  await get('/connect-client', 403, {method:'POST',headers:{Origin:'https://example.org','x-bridge':'pick-client'}})
  await get('/connect-client', 409, {method:'POST',headers:{Origin:base,'x-bridge':'pick-client'}})
  const catalog = await (await get('/list')).json()
  assert.deepEqual(catalog.items, [])
  assert.match(catalog.error, /demostración/)
  assert.match(await (await get('/')).text(), /app\.js/)
  for (const path of ['/app.js', '/icons.js', '/three.module.js', '/addons/loaders/GLTFLoader.js']) {
    assert.match((await get(path)).headers.get('content-type'), /javascript/)
  }
  const glb = Buffer.from(await (await get('/Baliza.glb')).arrayBuffer())
  assert.equal(glb.toString('ascii', 0, 4), 'glTF')
  assert.equal(glb.readUInt32LE(4), 2)
  assert.equal(glb.readUInt32LE(8), glb.length)
  const scene = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString())
  for (const key of ['meshes', 'materials', 'animations']) assert.ok(scene[key]?.length, key)
  for (const path of ['/server.mjs', '/package.json', '/proyectos/privado', '/.git/config']) {
    await get(path, 404)
  }
  await get('/list', 403, { headers: { 'Sec-Fetch-Site': 'cross-site' } })
  console.log('Visor sin catálogo, recursos, Baliza y restricciones HTTP verificados.')
} finally {
  clearTimeout(timer)
  if (server.exitCode === null && server.signalCode === null) {
    const exit = once(server, 'exit')
    server.kill()
    await exit
  }
}
