import { part, group, box, ring, lathe, cyl, rod, tube, surface, pi, tau, sin, cos } from './geometry.js'

export function wheel(front, side) {
  const r = front ? 0.574 : 0.8,
    w = front ? 0.148 : 0.211,
    rim = front ? 0.305 : 0.432,
    count = front ? 15 : 18,
    bolts = front ? 6 : 8
  const name = (front ? 'front' : 'rear') + (side === 1 ? 'L' : 'R')
  const x = front ? -1.15 : 1.202,
    y = r - 0.006
  group([x, y, (front ? 0.845 : 0.838) * side], [0, side === 1 ? 0 : pi, 0], () => {
    part(name + 'Tire')
    const profile = [
      [rim - 0.01, 0.76 * w],
      [rim, 0.86 * w],
      [rim + 0.016, 0.9 * w],
      [r * 0.64, 0.97 * w],
      [r * 0.69, w],
      [r * 0.77, w],
      [r * 0.82, 0.965 * w],
      [r * 0.86, 0.91 * w],
      [r * 0.89, 0.81 * w],
      [r * 0.908, 0.65 * w],
      [r * 0.917, 0.47 * w],
      [r * 0.925, 0.22 * w],
      [r * 0.926, 0],
    ]
    lathe(
      'rubber',
      [0, 0, 0],
      [...profile.slice(0, -1).map(([a, b]) => [a, -b]), ...profile.reverse(), [rim - 0.01, -0.76 * w]],
      'z',
      80,
    )
    for (const [a, b, h] of [
      [0.61, 0.956, 0.004],
      [0.656, 0.99, 0.003],
      [0.79, 0.996, 0.003],
      [0.806, 0.987, 0.0025],
      [0.832, 0.959, 0.003],
    ])
      ring('rubber', [0, 0, b * w], a * r, h, 'z', 72, 5)
    for (let j = 0; j < count; j++)
      for (const s of [-1, 1]) {
        // Sculpted agricultural lugs bend around the shoulder, in alternating rows.
        const angle = (tau * (j + (s < 0 ? 0.5 : 0))) / count
        const strip = []
        for (const [u, shift, rad, scale] of [
          [-0.13, -0.103, 0.967, 0.65],
          [-0.098, -0.095, 0.998, 0.88],
          [0.18, -0.032, 1, 1],
          [0.48, 0.024, 1, 1.05],
          [0.73, 0.074, 0.99, 1.09],
          [0.89, 0.092, 0.952, 1.08],
          [0.976, 0.102, 0.88, 0.88],
          [1.01, 0.114, 0.827, 0.56],
          [0.985, 0.13, 0.808, 0.35],
        ]) {
          const row = []
          for (const [l, h] of [
            [-0.63, -1.55],
            [-0.565, -0.37],
            [-0.48, -0.105],
            [-0.345, 0],
            [0.34, 0],
            [0.46, -0.08],
            [0.53, -0.23],
            [0.64, -1.56],
          ]) {
            const a = angle + side * shift + l * scale * (front ? 0.094 : 0.079),
              d = (rad + h * 0.069) * r
            row.push([sin(a) * d, cos(a) * d, (u + (u > 0.9 ? h * 0.064 : 0)) * w * s])
          }
          strip.push(row)
        }
        surface('tread', strip, s === 1)
        for (const k of [0, strip.length - 1])
          surface(
            'tread',
            [strip[k], strip[k].map(([a, b, c]) => [a * 0.92, b * 0.92, c * 0.91])],
            k === 0 ? s === 1 : s !== 1,
          )
      }
    part(name + 'Rim')
    lathe(
      'ivory',
      [0, 0, 0],
      [
        [1, -0.88],
        [1.045, -0.86],
        [1.047, -0.79],
        [1, -0.75],
        [0.981, 0.74],
        [1.043, 0.79],
        [1.049, 0.856],
        [1.024, 0.901],
        [0.997, 0.89],
        [0.987, 0.81],
        [0.914, 0.76],
        [0.89, 0.67],
        [0.875, 0.58],
        [0.86, 0.23],
        [0.827, 0.19],
        [0.817, -0.2],
        [0.86, -0.27],
        [0.88, -0.7],
        [0.96, -0.78],
        [0.98, -0.88],
        [1, -0.88],
      ].map(([a, b]) => [a * rim, b * w]),
      'z',
      64,
    )
    ring('ivory', [0, 0, w * 0.81], rim * 0.95, 0.008)
    for (let i = 0; i < bolts; i++)
      group([0, 0, 0], [0, 0, (tau * i) / bolts], () => {
        box('ivory', [0, 0.815 * rim, 0], [0.094, 0.068, 0.068], 0.01)
        cyl('metal', [0, 0.78 * rim, 0.001], 0.011, 0.097, 'z', 10)
      })
    part(name + 'Disk')
    lathe(
      'ivory',
      [0, 0, 0],
      [
        [0.812, -0.11],
        [0.814, 0.01],
        [0.732, 0.09],
        [0.699, 0.12],
        [0.653, 0.25],
        [0.586, 0.3],
        [0.535, 0.32],
        [0.485, 0.295],
        [0.46, 0.21],
        [0.415, 0.2],
        [0.26, 0.2],
        [0.26, 0.08],
        [0.58, 0.08],
        [0.68, -0.08],
        [0.812, -0.11],
      ].map(([a, b]) => [a * rim, b * w]),
      'z',
      56,
    )
    ring('ivory', [0, 0, w * 0.273], rim * 0.61, 0.009)
    for (let i = 0; i < bolts; i++)
      group([0, 0, 0], [0, 0, (tau * i) / bolts], () => {
        cyl('steel', [0, 0.78 * rim, 0.027], 0.022, 0.01, 'z', 14)
        cyl('silver', [0, 0.78 * rim, 0.039], 0.016, 0.022, 'z', 6)
        cyl('metal', [0, 0.78 * rim, 0.054], 0.009, 0.012, 'z', 10)
      })
    part(name + 'Hub')
    const h = front ? 0.118 : 0.166
    cyl('steel', [0, 0, w * 0.28], h, 0.048, 'z', 48)
    cyl('iron', [0, 0, w * 0.55], h * 0.654, w * 0.52, 'z', 36, h * 0.54)
    ring('metal', [0, 0, w * 0.72], h * 0.575, 0.005)
    cyl('steel', [0, 0, w * 0.83], h * 0.5, 0.024, 'z', 32)
    cyl('iron', [0, 0, w * 0.9], h * 0.4, 0.016, 'z', 32)
    for (let i = 0; i < 8; i++)
      group([0, 0, 0], [0, 0, (tau * i) / 8], () => {
        cyl('metal', [0, h * 0.814, w * 0.32 + 0.025], 0.016, 0.014, 'z', 12)
        cyl('silver', [0, h * 0.814, w * 0.32 + 0.041], 0.013, 0.02, 'z', 6)
        cyl('steel', [0, h * 0.814, w * 0.32 + 0.055], 0.008, 0.01, 'z', 10)
      })
  })
  part('chassis')
  cyl('iron', [x, y, 0.46 * side], front ? 0.082 : 0.149, 0.79, 'z', 24)
  for (let j = 0; j < 4; j++)
    cyl('steel', [x, y, (0.33 + j * 0.12) * side], front ? 0.1 : 0.162, 0.032, 'z', 24)
  cyl('iron', [x, y, 0.682 * side], front ? 0.161 : 0.218, 0.155, 'z', 32)
  if (front) {
    rod('steel', [x - 0.18, y + 0.02, 0.68 * side], [x + 0.06, y + 0.09, 0.61 * side], 0.045)
    rod('metal', [x - 0.18, y + 0.03, 0], [x - 0.18, y + 0.03, 0.68 * side], 0.026)
    part(side > 0 ? 'fenderL' : 'fenderR')
    group([x, y, 0.845 * side], [0, 0, 0], () => {
      const arc = (r, t, z) => [r * sin(t), r * cos(t), z]
      const rows = Array.from({ length: 38 }, (_, i) => {
        const t = -0.54 + ((i * 1.09) / 37) * 1.67
        return [
          [0.64, -0.168],
          [0.658, -0.175],
          [0.673, -0.156],
          [0.68, -0.123],
          [0.687, 0],
          [0.68, 0.123],
          [0.673, 0.156],
          [0.658, 0.175],
          [0.64, 0.168],
          [0.647, 0.14],
          [0.655, 0],
          [0.646, -0.14],
          [0.64, -0.168],
        ].map(([r, z]) => arc(r, t, z))
      })
      surface('iron', rows)
      for (const z of [-0.106, 0.106])
        tube(
          'steel',
          rows.map((v, i) => arc(0.686, -0.54 + ((i * 1.09) / 37) * 1.67, z)),
          0.006,
          6,
          false,
          1,
        )
      for (const t of [0.05, 0.72]) rod('metal', [0, 0, -0.219 * side], arc(0.651, t, -0.18 * side), 0.023)
    })
  }
}
