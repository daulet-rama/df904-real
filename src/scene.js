import { comparison } from './compare'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { finishMaterial } from './studio'
import { parts } from './catalog'
const V = (...v) => new T.Vector3(...v),
  clamp = T.MathUtils.clamp,
  lerp = T.MathUtils.lerp
const mobile = () => innerWidth < 760 && innerHeight > innerWidth
const small = () => innerHeight < 540
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
const ease = (x) => x * x * (3 - 2 * x)
const progress = (v, a, b) => ease(clamp((v - a) / (b - a), 0, 1))
const angleDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a))
const hinge = V(-0.114, 1.733, 0)
const zero = V()
function explosion(name) {
  if (/^(rear|front)/.test(name)) {
    const front = name.startsWith('front'),
      s = name.includes('L') ? 1 : -1
    const shift = name.endsWith('Hub')
      ? 0.57
      : name.endsWith('Disk')
        ? 0.33
        : name.endsWith('Rim')
          ? 0.14
          : 0
    return V(front ? -0.34 : 0.37, 0, s * (0.937 + shift))
  }
  if (name.startsWith('weight')) return V(-1.09, 0.026, (Number(name.slice(6)) - 4.5) * 0.118)
  return V(
    ...({
      hood: [-0.67, 1.428, 0],
      engine: [-0.089, 0.579, 0],
      fan: [-0.574, 0.596, 0],
      radiator: [-0.961, 0.499, 0],
      cap: [-0.961, 0.724, 0],
      cooler: [-1.373, 0.501, 0],
      hose: [-0.768, 0.653, -0.459],
      alternator: [-0.419, 0.432, 0.756],
      filter: [0.08, 0.376, 0.637],
      exhaust: [0.052, 0.438, -0.705],
      airpipe: [0, 0.48, 0.5],
      air: [0, 0.807, 0.5],
      cab: [0.48, 0.494, 0],
      roof: [0.48, 1.084, 0],
      seat: [0.541, 0.819, 0.413],
      steering: [0.112, 0.739, 0.654],
      fenderL: [-0.282, 0.174, 0.723],
      fenderR: [-0.282, 0.174, -0.723],
      pin: [-1.09, 0, 1.321],
    }[name] || [0, 0, 0]),
  )
}
function separate(id, name) {
  if (id === 'front' || id === 'rear') {
    return V(0, 0, [-0.62, 0.06, 0.52, 0.86][parts[id].nodes.indexOf(name)] * (id === 'front' ? 0.754 : 1))
  }
  if (id === 'ballast')
    return name === 'pin' ? V(-0.51, 0, 0.58) : V(0, 0, (Number(name.slice(6)) - 4.5) * 0.112)
  if (id === 'cab')
    return V(
      ...({ roof: [0, 0.53, 0], seat: [0.11, 0.31, 1.26], steering: [-0.67, 0, 0.89] }[name] || [0, 0, 0]),
    )
  if (id === 'radiator')
    return V(
      ...({ cooler: [-0.34, 0, 0], hose: [0.132, 0.106, -0.18], cap: [0, 0.174, 0.069] }[name] || [
        0, 0, 0,
      ]),
    )
  return V(
    ...({
      radiator: [-0.58, 0, 0],
      cap: [-0.68, 0.219, -0.167],
      cooler: [-0.95, 0, 0],
      hose: [-0.138, 0.232, -0.05],
      fan: [-0.258, 0, 0],
      alternator: [-0.125, 0, 0.409],
      filter: [0, 0, 0.408],
    }[name] || [0, 0, 0]),
  )
}
const floorMesh = (map, w, h) => {
  const obj = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }),
  )
  obj.rotation.x = -Math.PI / 2
  return obj
}
function ground(scene, texture) {
  const floor = floorMesh(texture, 6, 6)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d'),
    gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  gradient.addColorStop(0, '#0c0f14f8')
  gradient.addColorStop(0.4, '#0c0f14fa')
  gradient.addColorStop(0.7, '#0c0f148f')
  gradient.addColorStop(1, '#0c0f1400')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 128, 128)
  const blob = new T.CanvasTexture(canvas)
  blob.colorSpace = T.SRGBColorSpace
  const contact = {}
  for (const s of [1, -1])
    for (const front of [true, false]) {
      const key = (front ? 'front' : 'rear') + (s === 1 ? 'L' : 'R') + 'Tire'
      const patch = (contact[key] = floorMesh(blob, front ? 0.825 : 0.964, front ? 0.567 : 0.715))
      patch.userData.origin = V(front ? -1.143 : 1.216, 0.006, (front ? 0.864 : 0.804) * s)
      scene.add(patch)
    }
  const grid = new T.Mesh(
    new T.PlaneGeometry(21, 21),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { alpha: { value: 1 } },
      vertexShader:
        'varying vec2 xy;void main(){xy = position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 xy;uniform float alpha;
 void main(){
 vec2 p=xy*1.65; vec2 t=abs(fract(p-.5)-.5)/fwidth(p);
 float line=1.-min(min(t.x,t.y),1.);
 float fade=1.-smoothstep(1.5,6.4,length(xy));
 gl_FragColor=vec4(.28,.33,.4,.114*line*alpha*fade);
 }`,
    }),
  )
  grid.rotation.x = -Math.PI / 2
  grid.renderOrder = -2
  floor.renderOrder = -1
  scene.add(grid, floor)
  return (nodes, fade, spread) => {
    grid.material.uniforms.alpha.value = fade
    floor.material.opacity = fade * (1 - spread * 0.74)
    for (const [key, obj] of Object.entries(contact)) {
      obj.material.opacity = fade * 0.975
      obj.position.copy(obj.userData.origin).add(nodes[key].position)
    }
  }
}
function lighting(scene, renderer) {
  const env = new RoomEnvironment(),
    pm = new T.PMREMGenerator(renderer)
  scene.environment = pm.fromScene(env, 0.035).texture
  scene.environmentIntensity = 0.79
  env.dispose()
  pm.dispose()
  const sun = new T.DirectionalLight(0xfff9f0, 2.28)
  sun.position.set(-3.7, 7, 4)
  const rim = new T.DirectionalLight(0xe3eeff, 2.25)
  rim.position.set(1, 4, -4.2)
  scene.add(sun, rim, new T.HemisphereLight(0xf1f6ff, 0xd7dbe0, 0.516))
}
export async function viewer(view, onSelect, onStop, onProgress) {
  const renderer = new T.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  })
  const canvas = renderer.domElement
  canvas.setAttribute(
    'aria-label',
    'Трёхмерная модель Dongfeng DF904. Вращайте стрелками, изменяйте масштаб клавишами плюс и минус.',
  )
  canvas.tabIndex = 0
  view.prepend(canvas)
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(24, 1, 0.01, 90)
  renderer.toneMapping = T.NeutralToneMapping
  renderer.toneMappingExposure = 0.94
  lighting(scene, renderer)
  const [{ scene: model }, map] = await Promise.all([
    new GLTFLoader()
      .setMeshoptDecoder(MeshoptDecoder)
      .loadAsync('./df904-real.glb', (e) => onProgress(e.loaded / (e.total || 3336468))),
    new T.TextureLoader().loadAsync('./ground.png'),
  ])
  const compare = comparison(renderer, camera, scene, request)
  const updateFloor = ground(scene, map),
    nodes = {},
    bounds = {},
    tags = []
  for (const obj of [...model.children]) {
    const id = obj.name,
      node = (nodes[id] = new T.Group())
    node.add(obj)
    scene.add(node)
    node.traverse((o) => {
      if (!o.isMesh) return
      o.userData.part = id
      o.material = o.material.clone()
      finishMaterial(o.material, id)
      if (o.material.name === 'glass') {
        o.material.side = T.FrontSide
        o.material.depthWrite = false
      }
      o.userData.alpha = o.material.opacity
    })
    bounds[id] = new T.Box3().setFromObject(node)
  }
  // A separate pivot keeps the fan's rotation independent of the exploded view.
  const fanPivot = new T.Group(),
    fanCenter = V(-1.206776, 1.247232, 0)
  const blades = nodes.fan.children[0]
  fanPivot.position.copy(fanCenter)
  blades.position.sub(fanCenter)
  fanPivot.add(blades)
  nodes.fan.add(fanPivot)
  let running = false
  let mode = 'overview',
    detail = null,
    split = false,
    amount = 0.88,
    auto = false,
    raf = 0,
    last = 0,
    tween = null
  let w = 0,
    h = 0,
    az = 0,
    el = 0,
    zoom = 1,
    goalZoom = 1,
    dx = 0,
    dy = 0,
    goalAz = 0,
    goalEl = 0,
    fade = 1,
    spread = 0
  let target = V(),
    dist = 1
  const ray = new T.Raycaster(),
    pointer = new T.Vector2()
  function frame() {
    const ratio = w / h,
      portrait = mobile(),
      compact = small()
    let a = -2.344,
      e = 0.128,
      center = V(0.012, 1.323, 0),
      height = 4.56,
      width = 6.12,
      x = 0.072,
      y = -0.018
    if (mode === 'engine') {
      a = -0.368
      e = 0.327
      center = V(-0.766, 1.324, 0.219)
      height = 2.835
      width = 4.23
      x = 0.077
      y = 0.005
    } else if (mode === 'explode') {
      a = -0.681
      e = 0.343
      center = V(-0.324, 1.61, 0)
      height = 6.89
      width = 9.15
      x = 0.024
      y = -0.023
    }
    if (portrait) {
      height = mode === 'explode' ? 8.42 : mode === 'engine' ? 5.68 : 5.04
      width = mode === 'explode' ? 7.96 : mode === 'engine' ? 4.144 : 4.64
      x = 0
      y = 0.019
    } else if (compact) {
      height *= 1.22
      y = 0.019
    }
    if (!portrait && !compact && ratio < 1.42 && mode === 'overview') {
      width = 5.68
      if (ratio > 1.05) {
        height = 5.12
        x = 0.105
      }
    }
    if (portrait && h < 700 && mode === 'engine') y = 0.048
    if (detail) {
      const p = parts[detail],
        b = new T.Box3()
      for (const key of p.nodes)
        b.union(bounds[key].clone().translate(split ? separate(detail, key) : zero))
      const size = b.getSize(V())
      center = b.getCenter(V())
      a = p.angle
      e = detail === 'cap' || detail === 'filter' ? 0.49 : 0.27
      if (split && ['front', 'rear'].includes(detail)) a = -1.018
      if (split && detail === 'radiator') a = -0.914
      const projected = size.x * Math.abs(Math.cos(a)) + size.z * Math.abs(Math.sin(a))
      const extent = size.x * Math.abs(Math.sin(a)) + size.z * Math.abs(Math.cos(a))
      height = Math.max(size.y + extent * 0.154, projected * 0.735) * 1.58
      width = Math.max(projected + extent * 0.15, size.y * 0.86) * (portrait ? 1.154 : 1.89)
      if (detail === 'motor' && split) width *= 0.93
      x = portrait ? 0 : clamp(202 / w, 0.128, 0.208)
      y = portrait ? -0.117 : 0.003
      if (portrait) height *= 1.78
      else if (compact) height *= 1.137
    }
    return {
      az: a,
      el: e,
      center,
      dist: Math.max(height, width / ratio) / (2 * Math.tan((24 * Math.PI) / 360)),
      x,
      y,
    }
  }
  function resize() {
    w = view.clientWidth
    h = view.clientHeight
    renderer.setPixelRatio(Math.min(devicePixelRatio, Math.sqrt(2900000 / (w * h)), 2))
    renderer.setSize(w, h, false)
    const f = frame()
    dist = f.dist
    dx = f.x
    dy = f.y
    if (tween) {
      tween.f = f
    }
    request()
  }
  function pose(id) {
    const pos = V()
    let rot = 0,
      visible = true
    if (!detail && mode !== 'explode' && (id.startsWith('weight') || id === 'pin')) visible = false
    if (detail) {
      visible = parts[detail].nodes.includes(id)
      // Hidden objects stay at the origin to preserve valid transforms when switching parts.
      if (visible && split) pos.copy(separate(detail, id))
    } else if (mode === 'engine' && id === 'hood') rot = -1.091
    else if (mode === 'explode') pos.copy(explosion(id)).multiplyScalar(amount)
    if (!detail && mode === 'explode' && (id.startsWith('weight') || id === 'pin'))
      return { pos, rot, alpha: progress(amount, 0, 0.18) }
    return { pos, rot, alpha: visible ? 1 : 0 }
  }
  function place(node, pos, rot, alpha) {
    node.position.copy(pos)
    node.rotation.z = rot
    if (rot) node.position.add(hinge).sub(hinge.clone().applyQuaternion(node.quaternion))
    node.visible = alpha > 0.008
    if (node.visible && node.userData.alpha !== alpha) {
      node.traverse((o) => {
        if (!o.isMesh) return
        const m = o.material
        m.opacity = o.userData.alpha * alpha
        const blend = m.name === 'window' || m.name === 'glass' || alpha < 0.999
        if (m.transparent !== blend) {
          m.transparent = blend
          m.depthWrite = !blend
          m.needsUpdate = true
        }
      })
    }
    node.userData.rot = rot
    node.userData.alpha = alpha
    node.userData.pos = pos
  }
  function transition(state, instant = false) {
    const previous = detail,
      oldMode = mode
    mode = state.mode
    detail = state.detail
    split = state.split
    amount = state.amount
    const f = frame(),
      start = {}
    for (const [id, node] of Object.entries(nodes)) {
      start[id] = {
        pos: node.userData.pos || V(),
        rot: node.userData.rot || 0,
        alpha: node.userData.alpha ?? 1,
        to: pose(id),
      }
    }
    const entering = detail && !previous,
      leaving = previous && !detail
    const side = V(Math.sin(az), 0.3, Math.cos(az))
    const lift = entering || leaving ? Math.min(0.65, Math.max(dist, f.dist) * 0.092) : 0
    let length = instant || reduced ? 0 : entering || leaving ? 985 : oldMode !== mode ? 1050 : 664

    goalAz = az
    goalEl = el
    goalZoom = zoom
    tween = {
      f,
      start,
      az,
      el,
      dx,
      dy,
      zoom,
      target: target.clone(),
      dist,
      fade,
      spread,
      time: performance.now(),
      length,
      entering,
      leaving,
      side,
      lift,
    }
    request()
  }
  function animate(t) {
    const s = tween,
      f = s.f
    const v = s.length ? clamp((t - s.time) / s.length, 0, 1) : 1
    const k = ease(v),
      u = s.entering ? progress(v, 0.14, 1) : s.leaving ? progress(v, 0, 0.86) : k
    az = goalAz = s.az + angleDiff(s.az, f.az) * u
    el = goalEl = lerp(s.el, f.el, u)
    dist = lerp(s.dist, f.dist, u)
    zoom = goalZoom = lerp(s.zoom, 1, u)
    dx = lerp(s.dx, f.x, u)
    dy = lerp(s.dy, f.y, u)
    target.lerpVectors(s.target, f.center, u)
    const pop = Math.sin(Math.PI * v) * s.lift
    target.addScaledVector(s.side, pop * u * (s.entering ? 1 : 0))
    for (const [id, a] of Object.entries(s.start)) {
      const n = nodes[id]
      const p = V().lerpVectors(a.pos, a.to.pos, k)
      if (
        (s.entering || s.leaving) &&
        (id === 'cap' || id === 'filter') &&
        (s.entering ? a.to.alpha : a.alpha)
      ) {
        p.y += pop * (id === 'cap' ? 0.48 : -0.32)
      }
      if ((s.entering && a.to.alpha) || (s.leaving && a.alpha)) p.addScaledVector(s.side, pop)
      const blend = a.to.alpha < a.alpha ? progress(v, 0.08, 0.45) : progress(v, 0.54, 0.96)
      place(n, p, lerp(a.rot, a.to.rot, k), lerp(a.alpha, a.to.alpha, blend))
    }
    fade = lerp(s.fade, detail ? 0 : 1, detail ? progress(v, 0, 0.432) : progress(v, 0.51, 1))
    spread = lerp(s.spread, mode === 'explode' ? amount : 0, k)
    if (v >= 1) tween = null
  }
  function draw(t) {
    raf = 0
    const dt = Math.min((t - last) * 0.001, 0.063)
    last = t
    if (running) fanPivot.rotation.x = (fanPivot.rotation.x + dt * 3.5) % (Math.PI * 2)
    if (tween) animate(t)
    else {
      if (auto) goalAz += 0.273 * dt
      const k = 1 - Math.exp(-19 * dt)
      az = lerp(az, goalAz, k)
      el = lerp(el, goalEl, k)
      zoom = lerp(zoom, goalZoom, k)
    }
    const r = dist / zoom
    camera.position.setFromSphericalCoords(r, Math.PI / 2 - el, az).add(target)
    camera.near = Math.min(0.04, r * 0.017)
    camera.setViewOffset(w, h, -w * dx, -h * dy, w, h)
    camera.lookAt(target)
    updateFloor(nodes, fade, spread)
    compare.draw(w, h)
    positionTags()
    if (
      tween ||
      auto ||
      running ||
      Math.abs(goalAz - az) + Math.abs(el - goalEl) + Math.abs(goalZoom - zoom) > 0.0003
    )
      request()
  }
  function request() {
    if (!raf) raf = requestAnimationFrame(draw)
  }
  function stop() {
    if (auto) {
      auto = false
      goalAz = az
      onStop()
    }
  }
  function finish() {
    if (tween) animate(tween.time + tween.length + 1)
  }
  function positionTags() {
    const occupied = []
    for (const tag of tags) {
      const p = V(...tag.p)
      if (tag.mirror && Math.cos(az) < 0) p.z *= -1
      if (tag.name) p.applyMatrix4(nodes[tag.name].matrixWorld)
      p.project(camera)
      const x = ((p.x + 1) * w) / 2,
        y = ((1 - p.y) * h) / 2 - (tag.name === 'cap' ? 36 : 0)
      const backView = Math.sin(az) > 0.42 && el < 0.79
      const covered =
        (!detail && mode === 'overview' && backView && tag.p[0] < -1) ||
        (!detail && mode === 'engine' && (backView || Math.cos(az) < -0.2))
      const hide =
        covered ||
        tween ||
        p.z > 1 ||
        p.z < 0 ||
        x < 19 ||
        x > w - 19 ||
        y < (mobile() ? 123 : small() ? 57 : 82) ||
        y > h - (mobile() ? 99 : small() ? 56 : 83) ||
        occupied.some(([a, b]) => Math.hypot(x - a, y - b) < (mobile() ? 36 : 42))
      tag.button.hidden = !!hide
      if (!hide) {
        occupied.push([x, y])
        tag.button.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) translate(-50%,-50%)'
        tag.button.classList.toggle('reverse', x > w * 0.68)
        tag.button.classList.toggle('fold', x < (mobile() ? 119 : 150) || x > w - 146)
      }
    }
  }
  function changeZoom(factor) {
    finish()
    stop()
    goalZoom = clamp(goalZoom * factor, 0.67, detail ? 2.33 : 2.91)
    request()
  }
  function hit(e) {
    pointer.set((e.clientX / w) * 2 - 1, 1 - (e.clientY / h) * 2)
    ray.setFromCamera(pointer, camera)
    const visible = Object.values(nodes).filter((n) => n.visible)
    return ray.intersectObjects(visible, true).find((h) => h.object.material.name !== 'glass')?.object
      .userData.part
  }
  const fingers = new Map()
  let origin = null,
    pinch = 0
  const gap = () => {
    let [a, b] = fingers.values()
    return Math.hypot(a.x - b.x, a.y - b.y)
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return
    stop()
    canvas.setPointerCapture(e.pointerId)
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (fingers.size === 1) origin = { x: e.clientX, y: e.clientY }
    else {
      origin = null
      pinch = gap()
    }
  })
  canvas.addEventListener('pointermove', (e) => {
    if (!fingers.has(e.pointerId)) return
    const a = fingers.get(e.pointerId),
      x = e.clientX,
      y = e.clientY
    fingers.set(e.pointerId, { x, y })
    if (fingers.size > 1) {
      const d = gap()
      if (pinch > 1) changeZoom(d / pinch)
      pinch = d
      return
    }
    if (origin && Math.hypot(x - origin.x, y - origin.y) < 5) return
    origin = null
    finish()
    goalAz -= ((x - a.x) * 5.55) / Math.min(900, w)
    goalEl = clamp(goalEl + ((y - a.y) * 3.15) / Math.min(900, h), detail ? -1.48 : 0.012, 1.465)
    request()
  })
  canvas.addEventListener('pointerup', (e) => {
    if (!fingers.has(e.pointerId)) return
    fingers.delete(e.pointerId)
    if (
      origin &&
      !tween &&
      !compare.active() &&
      Math.hypot(e.clientX - origin.x, e.clientY - origin.y) < 6
    ) {
      const key = hit(e)
      if (key) onSelect(key)
    }
    origin = null
  })
  canvas.addEventListener('pointercancel', () => {
    fingers.clear()
    origin = null
  })
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      changeZoom(Math.exp(-clamp(e.deltaY, -120, 120) * 0.00165))
    },
    { passive: false },
  )
  canvas.addEventListener('keydown', (e) => {
    if (e.key === '+' || e.key === '=') changeZoom(1.21)
    if (e.key === '-') changeZoom(0.826)
    if (!e.key.startsWith('Arrow')) return
    stop()
    finish()
    e.preventDefault()
    goalAz += (e.key === 'ArrowLeft' ? 1 : e.key === 'ArrowRight' ? -1 : 0) * 0.242
    goalEl = clamp(
      goalEl + (e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0) * 0.167,
      detail ? -1.48 : 0.012,
      1.465,
    )
    request()
  })
  resize()
  window.addEventListener('resize', resize)
  canvas.addEventListener('webglcontextrestored', request)
  return {
    compare,
    transition,
    fan(value) {
      running = value
      request()
    },
    zoom: changeZoom,
    markers(arr) {
      tags.splice(0, tags.length, ...arr)
      request()
    },
    rotate(value) {
      auto = value
      if (!value) goalAz = az
      request()
    },
  }
}
