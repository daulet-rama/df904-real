import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import * as T from 'three'
import { Document, NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { meshopt } from '@gltf-transform/functions'
import { MeshoptEncoder } from 'meshoptimizer'
import { collect } from './geometry.js'
import './tractor.js'

const palette = {
  blue: ['0647bb', 0.34, 0.232],
  blueDark: ['0b3693', 0.32, 0.29],
  black: ['10141a', 0.06, 0.43],
  iron: ['282d34', 0.49, 0.39],
  steel: ['444d58', 0.64, 0.37],
  metal: ['78838d', 0.75, 0.326],
  silver: ['d4dce5', 0.86, 0.24],
  chrome: ['eeeeec', 0.96, 0.155],
  ivory: ['e3e4e2', 0.3, 0.295],
  white: ['ffffff', 0.12, 0.27],
  rubber: ['202124', 0.01, 0.71],
  tread: ['242629', 0.01, 0.635],
  glass: ['385468', 0.46, 0.092],
  lamp: ['f2fbff', 0.45, 0.139],
  orange: ['ff8712', 0.25, 0.197],
  red: ['c81612', 0.24, 0.18],
  yellow: ['ffbe2f', 0.27, 0.35],
  leather: ['373a40', 0.03, 0.567],
  copper: ['bc7f4d', 0.67, 0.316],
  motor: ['475768', 0.6, 0.38],
  belt: ['14161a', 0, 0.66],
}
const list = collect()
const v = list.reduce((n, { geo: g }) => n + g.attributes.position.count, 0)
let offset = 0,
  ix = []
for (const { geo: g, mat } of list) {
  if (mat !== 'glass') for (let j of g.index.array) ix.push(j + offset)
  offset += g.attributes.position.count
}
console.log(v, 'vertices,', ix.length / 3, 'opaque triangles,', list.length, 'surfaces')
fs.mkdirSync('.build', { recursive: true })
let occlusion = new Float32Array(v).fill(1)
if (!process.env.DRAFT) {
  execFileSync('g++', ['-O3', '-ffast-math', '-fopenmp', 'model/ambient.cpp', '-o', '.build/ambient'])
  const raw = Buffer.concat([
    Buffer.from(new Int32Array([v, ix.length / 3]).buffer),
    ...['position', 'normal'].flatMap((k) =>
      list.map(({ geo: g }) => Buffer.from(g.attributes[k].array.buffer)),
    ),
    Buffer.from(new Uint32Array(ix).buffer),
  ])
  const result = execFileSync('.build/ambient', [], { input: raw, maxBuffer: 100000000 })
  occlusion = new Float32Array(result.buffer, result.byteOffset, v)
  execFileSync('python3', [
    '-c',
    `from PIL import Image,ImageFilter
img=Image.new("RGBA",(512,512),(17,19,24,0))
img.putalpha(Image.frombytes('L',(512,512),open('.build/ground.bin','rb').read()).filter(ImageFilter.GaussianBlur(1.24)))
img.save('public/floor.png',optimize=True)`,
  ])
}
const doc = new Document(),
  buf = doc.createBuffer(),
  scene = doc.createScene('Dongfeng DF904E')
let meshes = {},
  mats = {}
function attr(type, data) {
  return doc.createAccessor().setType(type).setArray(data).setBuffer(buf)
}
offset = 0
for (const { name, mat, geo: g } of list) {
  if (!meshes[name]) {
    const m = (meshes[name] = doc.createMesh(name))
    scene.addChild(doc.createNode(name).setMesh(m))
  }
  const [hex, metal, rough] = palette[mat]
  if (!mats[mat]) {
    const color = new T.Color('#' + hex).toArray()
    const m = (mats[mat] = doc
      .createMaterial(mat)
      .setBaseColorFactor([...color, mat === 'glass' ? 0.545 : 1])
      .setMetallicFactor(metal)
      .setRoughnessFactor(rough)
      .setDoubleSided(true))
    if (mat === 'glass') m.setAlphaMode('BLEND')
    if (mat === 'lamp') m.setEmissiveFactor([0.36, 0.39, 0.42])
  }
  let colors = new Uint8Array(g.attributes.position.count * 3)
  for (let i = 0; i < colors.length / 3; i++) {
    let a = occlusion[offset++]
    colors.fill(Math.round(255 * (mat === 'glass' ? 1 : 0.08 + 0.92 * a)), 3 * i, 3 * i + 3)
  }
  meshes[name].addPrimitive(
    doc
      .createPrimitive()
      .setMaterial(mats[mat])
      .setIndices(attr('SCALAR', g.index.array))
      .setAttribute('POSITION', attr('VEC3', g.attributes.position.array))
      .setAttribute('NORMAL', attr('VEC3', g.attributes.normal.array))
      .setAttribute('COLOR_0', attr('VEC3', colors).setNormalized(true)),
  )
}
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
await io.write('.build/tractor.glb', doc)
await MeshoptEncoder.ready
await doc.transform(
  meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 15, quantizeNormal: 10 }),
)
await io.write('public/df904.glb', doc)
console.log('Compressed model:', fs.statSync('public/df904.glb').size)
