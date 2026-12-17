import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions'
import { meshopt, prune } from '@gltf-transform/functions'
import { MeshoptEncoder } from 'meshoptimizer'
import fs from 'node:fs'
import { collect } from './geometry.js'
import './retrofit.js'
const directory = process.argv[2] || '.build/meshy'
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
const d = await io.read('.build/tractor.glb'),
  root = d.getRoot(),
  buf = root.listBuffers()[0]
const nodes = Object.fromEntries(root.listNodes().map((v) => [v.getName(), v.getMesh()])),
  materials = Object.fromEntries(root.listMaterials().map((v) => [v.getName(), v]))
const groups = JSON.parse(fs.readFileSync(directory + '/groups.json'))
for (const [name] of groups) {
  if (!nodes[name]) continue
  for (const p of nodes[name].listPrimitives()) p.dispose()
}
const motor = ['engine', 'alternator', 'filter', 'cooler', 'fan', 'radiator', 'cap', 'hose']
for (const [id, m] of Object.entries(nodes)) {
  for (const p of m.listPrimitives()) {
    const a = p.getAttribute('POSITION'),
      v = []
    for (let i = 0; i < a.getCount(); i++) {
      let [x, y, z] = a.getElement(i, v)
      if (motor.includes(id)) {
        x = x * 0.862 - 0.131
        y = y * 0.968 + 0.014
        z = z * 0.792
      }
      if (id === 'seat' || id === 'steering') {
        x -= 0.191
        y += 0.026
      }
      if (/^(front|rear)/.test(id)) {
        const front = id.startsWith('front'),
          s = id.includes('L') ? 1 : -1,
          factor = front ? 1.041 : 1.028
        x = (x - (front ? -1.15 : 1.202)) * factor + (front ? -1.143 : 1.216)
        y = (y - (front ? 0.568 : 0.794)) * factor + (front ? 0.57 : 0.755)
        z = (z - s * (front ? 0.845 : 0.838)) * (front ? 1.121 : 1.1) + s * (front ? 0.864 : 0.804)
      }
      a.setElement(i, [x, y, z])
    }
  }
}
const attr = (type, data) => d.createAccessor().setType(type).setArray(data).setBuffer(buf)
function add(id, m, pos, norm, idx, uv) {
  const p = d
    .createPrimitive()
    .setMaterial(m)
    .setAttribute('POSITION', attr('VEC3', pos))
    .setAttribute('NORMAL', attr('VEC3', norm))
    .setIndices(attr('SCALAR', idx))
  if (uv) p.setAttribute('TEXCOORD_0', attr('VEC2', uv))
  nodes[id].addPrimitive(p)
}
for (const { name, mat, geo } of collect()) {
  add(name, materials[mat], geo.attributes.position.array, geo.attributes.normal.array, geo.index.array)
}
function texture(key) {
  return d
    .createTexture(key)
    .setImage(fs.readFileSync(directory + '/' + key + '.jpg'))
    .setMimeType('image/jpeg')
}
const base = texture('color'),
  normal = texture('normal'),
  mr = texture('mr')
const paints = {}
function paint(key) {
  if (paints[key]) return paints[key]
  const m = (paints[key] = d.createMaterial(key).setBaseColorTexture(base).setDoubleSided(true))
  m.setMetallicRoughnessTexture(mr)
    .setNormalTexture(normal)
    .setNormalScale(0.59)
    .setMetallicFactor(0.42)
    .setRoughnessFactor(1.085)
  if (key === 'Tire') m.setMetallicFactor(0).setBaseColorFactor([0.48, 0.49, 0.51, 1]).setNormalScale(0.86)
  if (key === 'window')
    m.setAlphaMode('BLEND')
      .setDoubleSided(false)
      .setBaseColorFactor([0.79, 0.871, 0.912, 0.34])
      .setMetallicFactor(0.064)
      .setRoughnessFactor(0.55)
      .setNormalScale(0.065)
  if (key === 'mudguard')
    m.setBaseColorFactor([0.084, 0.091, 0.103, 1]).setMetallicFactor(0.23).setNormalScale(0.28)
  if (key === 'frame') m.setMetallicFactor(0.21)
  return m
}
for (const [name, count] of groups) {
  if (['air', 'airpipe', 'exhaust'].includes(name)) continue
  const b = fs.readFileSync(directory + '/' + name + '.bin')
  const inp = new Float32Array(b.buffer, b.byteOffset, count * 8),
    pos = new Float32Array(count * 3),
    norm = new Float32Array(count * 3),
    uv = new Float32Array(count * 2)
  for (let i = 0; i < count; i++) {
    pos.set(inp.subarray(i * 8, i * 8 + 3), i * 3)
    norm.set(inp.subarray(i * 8 + 3, i * 8 + 6), i * 3)
    uv.set(inp.subarray(i * 8 + 6, i * 8 + 8), i * 2)
  }
  const idx = new Uint32Array(b.buffer, b.byteOffset + 32 * count, b.byteLength / 4 - 8 * count)
  const m = paint(
    name.includes('Tire')
      ? 'Tire'
      : name === 'window'
        ? 'window'
        : name.startsWith('fender')
          ? 'mudguard'
          : ['hood', 'cab', 'roof'].includes(name)
            ? 'body'
            : 'frame',
  )
  add(name === 'window' ? 'cab' : name, m, pos, norm, idx, uv)
}
for (const m of Object.values(paints)) m.setRoughnessFactor(Math.min(1, m.getRoughnessFactor()))
root.listScenes()[0].setName('Dongfeng DF904 • Meshy')
await d.transform(prune())
await io.write('.build/real.glb', d)
d.createExtension(EXTTextureWebP).setRequired(true)
for (const t of root.listTextures())
  t.setImage(fs.readFileSync(directory + '/' + t.getName() + '.webp')).setMimeType('image/webp')
await MeshoptEncoder.ready
await d.transform(
  meshopt({
    encoder: MeshoptEncoder,
    level: 'medium',
    quantizePosition: 15,
    quantizeNormal: 10,
    quantizeTexcoord: 14,
  }),
)
await io.write('public/df904-real.glb', d)
console.log(fs.statSync('public/df904-real.glb').size, root.listNodes().length)
