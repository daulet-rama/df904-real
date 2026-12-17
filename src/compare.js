import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

// Fetch the original only when the user opts into comparison. Both versions
// use the exact same camera, preserving rotation, zoom and framing.
export function comparison(renderer, camera, primary, request) {
  let enabled = false,
    split = 0.55,
    pending = null,
    baseline = null
  async function load() {
    const scene = new T.Scene()
    const [{ scene: model }, map] = await Promise.all([
      new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('./df904.glb'),
      new T.TextureLoader().loadAsync('./floor.png'),
    ])
    scene.environment = primary.environment
    scene.environmentIntensity = 0.79
    for (const obj of primary.children) {
      if (obj.isLight || obj.material?.isShaderMaterial) scene.add(obj.clone())
    }
    const floor = new T.Mesh(
      new T.PlaneGeometry(6, 6),
      new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }),
    )
    floor.rotation.x = -Math.PI / 2
    floor.renderOrder = -1
    model.traverse((o) => {
      if (o.material?.name === 'glass') {
        o.material.side = T.FrontSide
        o.material.depthWrite = false
      }
    })
    scene.add(model, floor)
    return scene
  }
  return {
    async set(value) {
      enabled = value
      if (enabled && !baseline) {
        pending ??= load()
        try {
          baseline = await pending
        } catch (e) {
          enabled = false
          pending = null
          throw e
        }
      }
      request()
    },
    move(v) {
      split = v
      request()
    },
    draw(w, h) {
      if (!enabled || !baseline) {
        renderer.render(primary, camera)
        return
      }
      const x = w * split
      const exposure = renderer.toneMappingExposure,
        mode = renderer.toneMapping
      renderer.setScissorTest(true)
      renderer.setScissor(0, 0, x, h)
      renderer.toneMapping = T.ACESFilmicToneMapping
      renderer.toneMappingExposure = 1
      renderer.render(baseline, camera)
      renderer.setScissor(x, 0, w - x, h)
      renderer.toneMapping = mode
      renderer.toneMappingExposure = exposure
      renderer.render(primary, camera)
      renderer.setScissorTest(false)
    },
    active() {
      return enabled
    },
  }
}
