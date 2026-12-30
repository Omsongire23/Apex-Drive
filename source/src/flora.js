import * as THREE from 'three'

// Each species has a single, metre-high prototype. Its colours include the shade
// inside the canopy so low graphics settings can keep the same sense of depth.
const tau = Math.PI * 2
const point = (a, r, y, d = 0) =>
  [r * Math.cos(a) - d * Math.sin(a), y, r * Math.sin(a) + d * Math.cos(a)]
const tint = (hex, gain = 1) => new THREE.Color(hex).multiplyScalar(gain)

function randomStream(seed) {
  let state = seed | 0
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 4294967296
  }
}

function geometry(build) {
  const positions = [], colors = []
  function tri(a, b, c, ca, cb = ca, cc = ca) {
    positions.push(...a, ...b, ...c)
    colors.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b)
  }
  build(tri)
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  geo.computeBoundingSphere()
  return geo
}

function palm(tri) {
  const rand = randomStream(247)
  const trunk = [
    [-.065, .036], [.012, .031], [.048, .024], [.112, .020],
    [.182, .019], [.271, .018], [.343, .017], [.448, .016],
    [.526, .016], [.621, .016], [.711, .015], [.768, .020],
    [.811, .022], [.844, .010]
  ]
  const lean = y => .056 * y * (1.68 - y)
  const ring = (j, a) => {
    const [y, r] = trunk[j]
    const p = point(a, r, y + r * Math.sin(a * 2 + j * 3) * .24)
    p[0] += lean(y)
    return p
  }

  for (let j = 1; j < trunk.length; j++) {
    const bark = j > 10 ? 0x795333 : j < 3 ? 0x835438 : 0xb48c68
    for (let i = 0; i < 7; i++) {
      const a = tau * i / 7, b = tau * (i + 1) / 7
      const c = tint(bark, .74 + .4 * rand())
      const shade = c.clone().multiplyScalar(.61)
      const p = ring(j - 1, a), q = ring(j - 1, b)
      const s = ring(j, a), t = ring(j, b)
      tri(p, s, t, shade, c, c)
      tri(p, t, q, shade, c, shade)
    }
  }

  // The stem and both fringes share a parabolic arch. Each leaflet has
  // a folded tip with a split cut back towards the spine.
  function frond(angle, length, rise, fall, width, color, count) {
    const curve = (rand() - .5) * length * .4
    const turn = (rand() - .5) * 1.8
    function sample(t, side) {
      const w = width * (1.15 - .57 * t) * Math.pow(Math.sin(Math.PI * t), .8)
      const u = t + Math.abs(side) * w * .7
      const r = length * u * (1.35 - .35 * u)
      const y = .808 + rise * u * (2 - u) - fall * u * u
        - w * (.54 * Math.abs(side) + turn * u * side)
      const p = point(angle, r, y, side * w + curve * t * t)
      p[0] += lean(.808)
      return p
    }
    for (const side of [-1, 1]) {
      const shade = rand() * .24 + .82
      let p = sample(0, 0), q = p
      for (let i = 1; i <= count; i++) {
        const t = i / count
        const end = sample(t, 0)
        const edge = i === count ? end : sample(t, side * (.26 + rand() * .5))
        const tip = sample((i - .25) / count, side * (.88 + .27 * rand()))
        const base = tint(color, shade * (.52 + .74 * t))
        const bright = base.clone().multiplyScalar(1.56)
        if (i > 1) tri(p, q, tip, bright, base, base)
        tri(p, tip, end, bright, base, bright)
        if (i < count) tri(tip, edge, end, bright, base, base)
        p = end
        q = edge
      }
    }
  }

  // Drooping, dry lower leaves followed by three layers of live foliage.
  for (let i = 0; i < 6; i++) {
    frond(i * tau / 6, .046 + rand() * .042, .015, .084 + .059 * rand(),
      .024, i % 2 ? 0xc67b32 : 0x97632a, 4)
  }
  for (let i = 0; i < 6; i++) {
    frond(i * tau / 6 + .3, .17 + rand() * .080, .061 + .02 * rand(),
      .17 + .08 * rand(), .042, [0x64802d, 0x456931, 0x8a9634][i % 3], 6)
  }
  for (let i = 0; i < 7; i++) {
    frond(i * tau / 7 + rand() * .25, .284 + rand() * .067, .133 + .036 * rand(),
      .177 + .095 * rand(), .047, [0x70a432, 0x398043, 0x509038][i % 3], 7)
  }
  for (let i = 0; i < 5; i++) {
    frond(i * tau / 5 - .66, .202 + rand() * .075, .18 + rand() * .041,
      .063 + .042 * rand(), .042, i % 2 ? 0x9db638 : 0x7bb643, 6)
  }
  for (let i = 0; i < 3; i++) {
    frond(i * tau / 3, .065 + .08 * rand(), .225, .016 + .082 * rand(),
      .024, i % 2 ? 0xadd637 : 0x8abc39, 5)
  }
}

function pine(tri) {
  const rand = randomStream(41)
  const bark = tint(0x724431), dark = tint(0x392b28)
  for (let i = 0; i < 6; i++) {
    const a = i * tau / 6, b = (i + 1) * tau / 6
    const p = point(a, .025, -.07), q = point(b, .025, -.07)
    const s = point(a, .009, .58), t = point(b, .009, .58)
    tri(p, s, t, bark, dark, dark)
    tri(p, t, q, bark, dark, bark)
  }
  for (let layer = 0; layer < 5; layer++) {
    const y = .172 + layer * .135
    const top = [0, layer === 4 ? 1 : y + .323, 0]
    const radius = [.193, .216, .178, .144, .103][layer]
    const hue = [0x24553c, 0x2d6746, 0x357042, 0x437d47, 0x5f9456][layer]
    const rim = [], shoulders = []
    for (let i = 0; i < 6; i++) {
      const a = i * tau / 6 + layer * 2.43
      rim.push(point(a, radius * (.84 + .25 * rand()), y + (.5 - rand()) * .074))
      shoulders.push(point(a + .17, radius * .56, y + .111 + .041 * rand()))
    }
    for (let i = 0; i < 6; i++) {
      const j = (i + 1) % 6
      const c = tint(hue, .85 + rand() * .4), shadow = tint(hue, .56)
      tri(rim[i], shoulders[i], rim[j], c)
      tri(rim[j], shoulders[i], shoulders[j], c, c, shadow)
      tri(shoulders[i], top, shoulders[j], c, layer === 4 ? tint(0x91b75f) : shadow, c)
      tri(rim[j], [0, y + .04, 0], rim[i], shadow)
    }
  }
}

function bush(tri) {
  const rand = randomStream(471)
  const ico = new THREE.IcosahedronGeometry(1)
  const attr = ico.getAttribute('position')
  for (const [cx, cy, cz, r, hue] of [
    [0, .34, .03, .65, 0x6e963b], [.46, .23, .13, .47, 0x82983d],
    [-.49, .19, .19, .39, 0x89ab4b], [-.14, .14, -.41, .43, 0x698b39]
  ]) {
    const pts = [], colors = []
    for (let i = 0; i < attr.count; i++) {
      const x = attr.getX(i), y = attr.getY(i), z = attr.getZ(i)
      const s = r * (1 + .14 * Math.sin(22 * x + y * 14 + z * 3))
      pts.push([cx + x * s, cy + y * s, cz + z * s * .9])
      colors.push(tint(hue, (.77 + y * .64) * (.81 + rand() * .42)))
      if (pts.length === 3) {
        tri(...pts, ...colors)
        pts.length = colors.length = 0
      }
    }
  }
  ico.dispose()
}

function grass(tri) {
  const rand = randomStream(29)
  for (let i = 0; i < 6; i++) {
    const a = i * 2.4, r = .2 * rand()
    const h = .53 + .47 * rand(), w = .027 + .043 * rand()
    const bend = .18 + rand() * .64
    const b = point(a, r, -.13, -w), c = point(a, r, -.13, w)
    const d = point(a, r + bend * .33, h * .6, -w * .56)
    const e = point(a, r + bend * .33, h * .6, w * .56)
    const tip = point(a, r + bend, h)
    const root = tint(0xa6773e), mid = tint(i % 2 ? 0xd89a43 : 0xdbb451)
    tri(b, c, d, root, root, mid)
    tri(d, c, e, mid, root, mid)
    tri(d, e, tip, mid, mid, tint(0xffec91))
  }
}

// Low-detail silhouettes keep entire hillsides visible without tessellating
// individual fronds and branches outside the immediate driving area.
function distantPalm(tri){
  const dark=tint(0x553e30),brown=tint(0x956445)
  for(let i=0;i<5;i++){
    const a=tau*i/5,b=tau*(i+1)/5
    const l=point(a,.023,-.04),r=point(b,.023,-.04),u=point(a,.015,.8),v=point(b,.015,.8)
    tri(l,u,v,dark,brown,brown)
    tri(l,v,r,dark,brown,dark)
  }
  for(let i=0;i<12;i++){
    const a=i*2.4,c=point(a,0,.8),h=i%3
    const l=point(a,.146,.81+.056*h,-.038),r=point(a,.146,.81+.056*h,.038)
    const tip=point(a,.302,.625+.134*h),green=tint(h===0?0x41703a:0x74a247)
    tri(c,l,r,tint(0x284727),green,green)
    tri(r,l,tip,green)
  }
}

function distantPine(tri){
  for(let i=0;i<6;i++){
    const a=i*tau/6,b=(i+1)*tau/6
    for(let k=0;k<2;k++){
      const r=.2-k*.07,y=.12+.32*k
      tri(point(a,r,y),[0,.7+.3*k,0],point(b,r,y),tint(0x214c3e),tint(0x819a4d),tint(0x38633b))
    }
  }
}

export function createFlora(scene) {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })
  const prototypes = {palm, pine, bush, grass}
  const tiles = new Map()

  function placement(kind) {
    return (x, y, z, height, seed) => {
      const size = kind==='palm' ? 115 : 164
      const key = kind + ':' + Math.floor(x / size) + ':' + Math.floor(z / size)
      if (!tiles.has(key)) tiles.set(key, {kind, instances: []})
      tiles.get(key).instances.push([x, y, z, height, seed])
    }
  }

  function finish() {
    const transform = new THREE.Object3D(), color = new THREE.Color()
    const shapes = {}
    const far = {palm:geometry(distantPalm),pine:geometry(distantPine)}
    for (const [key, {kind, instances}] of tiles) {
      const geo = shapes[kind] ??= geometry(prototypes[kind])
      const mesh = new THREE.InstancedMesh(geo, material, instances.length)
      mesh.name = key
      mesh.userData.far = far[kind]
      mesh.receiveShadow = true
      mesh.castShadow = kind !== 'grass'
      for (let i = 0; i < instances.length; i++) {
        const [x, y, z, h, seed] = instances[i]
        const rand = randomStream(Math.imul(seed, 0x1e35a7bd))
        transform.position.set(x, y, z)
        transform.rotation.y = rand() * tau
        transform.scale.set((.85 + .27 * rand()) * h, h, (.86 + .28 * rand()) * h)
        transform.updateMatrix()
        mesh.setMatrixAt(i, transform.matrix)
        const warmth = rand()
        if (kind === 'grass' && warmth < .37) color.set(0x8bcd88)
        else color.setRGB(.7 + .44 * warmth, .85 + .21 * rand(), 1.08 - warmth * .42)
        mesh.setColorAt(i, color.multiplyScalar(.86 + .3 * rand()))
      }
      mesh.computeBoundingSphere()
      mesh.matrixAutoUpdate = false
      scene.add(mesh)
    }
    tiles.clear()
  }
  return { palm: placement('palm'), pine: placement('pine'), bush: placement('bush'),
    grass: placement('grass'), finish }
}
