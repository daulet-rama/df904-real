import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeVertices, mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { FontLoader } from 'three/addons/loaders/FontLoader.js'
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js'
import fs from 'node:fs'
export const { PI: pi, sin, cos } = Math,
  tau = 2 * pi,
  V = (...args) => new T.Vector3(...args)
const font = new FontLoader().parse(
  JSON.parse(fs.readFileSync('node_modules/three/examples/fonts/helvetiker_bold.typeface.json')),
)
export const parts = new Map()
let current,
  offset = new T.Matrix4()
export function part(name) {
  if (!parts.has(name)) parts.set(name, new Map())
  current = parts.get(name)
}
export function group(p, rotation, cb) {
  const prev = offset
  offset = offset.clone().multiply(transform(p, rotation))
  cb()
  offset = prev
}
function transform(p, r) {
  return new T.Matrix4()
    .makeRotationFromQuaternion(r?.isQuaternion ? r : new T.Quaternion().setFromEuler(new T.Euler(...r)))
    .setPosition(...p)
}
export function mesh(mat, g, p = [0, 0, 0], r = [0, 0, 0]) {
  g.deleteAttribute('uv')
  if (!g.attributes.normal) g.computeVertexNormals()
  g.applyMatrix4(transform(p, r)).applyMatrix4(offset)
  if (!current.has(mat)) current.set(mat, [])
  current.get(mat).push(g.index ? g : mergeVertices(g, 1e-5))
}
export function box(m, p, d, b = 0, r = [0, 0, 0], seg = 1) {
  mesh(m, b ? new RoundedBoxGeometry(...d, seg, b) : new T.BoxGeometry(...d), p, r)
}
export function cyl(m, p, radius, len, axis = 'y', n = 24, top = radius) {
  mesh(
    m,
    new T.CylinderGeometry(top, radius, len, n),
    p,
    axis === 'x' ? [0, 0, -pi / 2] : axis === 'z' ? [pi / 2, 0, 0] : axis === 'y' ? [0, 0, 0] : axis,
  )
}
export function rod(m, a, b, r, n = 12, r2 = r) {
  const u = V(...a),
    v = V(...b),
    d = v.clone().sub(u)
  cyl(
    m,
    u.lerp(v, 0.5).toArray(),
    r,
    d.length(),
    new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()),
    n,
    r2,
  )
}
export function tube(m, pts, r, n = 8, closed = false, k = 3) {
  const curve = new T.CatmullRomCurve3(
    pts.map((a) => V(...a)),
    closed,
  )
  mesh(m, new T.TubeGeometry(curve, k * pts.length, r, n, closed))
}
export function ring(m, p, r, t, axis = 'z', n = 48, s = 8) {
  mesh(
    m,
    new T.TorusGeometry(r, t, s, n),
    p,
    axis === 'x' ? [0, pi / 2, 0] : axis === 'z' ? [0, 0, 0] : axis === 'y' ? [pi / 2, 0, 0] : axis,
  )
}
export function ball(m, p, d, n = 16) {
  mesh(m, new T.SphereGeometry(1, n, n / 2).scale(...d), p)
}
export function lathe(m, p, arr, axis = 'z', n = 64) {
  const pts = arr.map(([r, y]) => new T.Vector2(r, y))
  mesh(
    m,
    new T.LatheGeometry(pts, n),
    p,
    axis === 'x' ? [0, 0, -pi / 2] : axis === 'z' ? [pi / 2, 0, 0] : [0, 0, 0],
  )
}
export function panel(m, pts, z, d, b = 0, holes = []) {
  const profile = (a) => a.map(([x, y]) => new T.Vector2(x, y)),
    shape = new T.Shape(profile(pts))
  for (const h of holes) shape.holes.push(new T.Path(profile(h)))
  mesh(
    m,
    new T.ExtrudeGeometry(shape, {
      depth: d,
      bevelEnabled: !!b,
      bevelSegments: 2,
      bevelSize: b,
      bevelThickness: b,
    }),
    [0, 0, z - d / 2],
  )
}
export function label(m, txt, p, h, depth, r = [0, 0, 0], skew = 0.15) {
  const g = new TextGeometry(txt, { font, size: h, depth, curveSegments: 3, bevelEnabled: false })
  g.applyMatrix4(new T.Matrix4().makeShear(0, 0, skew, 0, 0, 0))
  g.center()
  mesh(m, g, p, r)
}
export function surface(m, rows, flip = false) {
  const w = rows[0].length,
    positions = rows.flat(2),
    indices = []
  for (let i = 1; i < rows.length; i++)
    for (let j = 1; j < w; j++) {
      const a = i * w + j - w - 1,
        b = a + 1,
        c = a + w,
        d = c + 1
      indices.push(...(flip ? [a, c, b, c, d, b] : [a, b, c, c, b, d]))
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setIndex(indices)
  mesh(m, g)
}
export function collect() {
  const list = []
  for (const [name, mats] of parts)
    for (const [mat, geo] of mats) {
      const g = mergeVertices(mergeGeometries(geo), 1e-5)
      list.push({ name, mat, geo: g })
    }
  return list
}
