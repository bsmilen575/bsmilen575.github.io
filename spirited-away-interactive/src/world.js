import * as T from 'three';

export const unit = 6.6;
export const cells = [];
for (let j = -3; j <= 3; j++) cells.push([0, j]);
for (let i = -2; i <= 3; i++) if (i) cells.push([i, 0]);
cells.push([3, -1], [3, -2], [3, -3], [2, -3], [1, -3]);
export const bridgeStart = -3.5 * unit;
export const bridgeEnd = -5.5 * unit;
export const bathDoorZ = bridgeEnd - 6.4;
export function elevation(z) {
  return z < bridgeStart && z > bridgeEnd
    ? 0.84 * Math.sin((Math.PI * (bridgeStart - z)) / (bridgeStart - bridgeEnd))
    : 0;
}
const isRoad = (i, j) => cells.some(([x, z]) => x === i && z === j);
const borders = [];
for (const [i, j] of cells) {
  for (const [dx, dz] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    if (isRoad(i + dx, j + dz)) continue;
    const open =
      (j === -3 && dz === -1) ||
      (j === 3 && dz === 1) ||
      (i === 3 && dx === 1) ||
      (j === -3 && dx === -1) ||
      (i === -2 && dx === -1);
    borders.push({
      i,
      j,
      dx,
      dz,
      open,
      x: (i + dx * 0.5) * unit,
      z: (j + dz * 0.5) * unit,
      angle: Math.atan2(-dx, -dz),
    });
  }
}
export const shopNames = {
  food: 'Night Kitchen',
  tea: 'Tea House',
  books: 'Moon Books',
  buns: 'Bun Shop',
  bath: 'Bathhouse',
};
const doorOffsets = { food: 2.41, tea: -1.15, books: 1.96, buns: -2.43 };
export const doors = [];
for (const b of borders) {
  if (b.open) continue;
  const { i, j, dx, dz, x, z, angle } = b;
  const n = doors.length;
  let name = ['tea', 'books', 'buns', 'food'][(n + Math.floor(n / 4) * 2) % 4];
  if (!i && dx)
    name = (
      dx < 0
        ? ['tea', 'books', 'buns', '', 'food', 'tea', 'books']
        : ['books', 'food', 'tea', '', 'tea', 'buns', 'food']
    )[j + 3];
  if (i === -2 && dz === 1) name = 'books';
  if (i === 3 && j === -1) name = 'tea';
  const offset = doorOffsets[name];
  const door = { name, angle, x: x - dz * offset, z: z + dx * offset, dx, dz, cx: x, cz: z, offset };
  b.door = door;
  doors.push(door);
}
doors.push({
  name: 'bath',
  angle: 0,
  x: 0,
  z: bathDoorZ,
  dx: 0,
  dz: -1,
  cx: 0,
  cz: bathDoorZ,
  offset: 0,
});
export function canWalk(x, z) {
  if (Math.abs(z + 21.45) < 0.47 && Math.abs(Math.abs(x) - 2.48) < 0.44) return false;
  if (z <= bridgeEnd) {
    const side = Math.abs(x);
    if (z < bathDoorZ + 0.23 || side > 4.64) return false;
    if (side > 1.89 && z > bridgeEnd - 0.45) return false;
    if (side > 1.12 && z < bathDoorZ + 1.16) return false;
    return side < 1.7 || side > 2.52 || Math.abs(z - bathDoorZ - 1.67) > 0.51;
  }
  if (z < bridgeStart) return Math.abs(x) < 1.91;
  const i = Math.round(x / unit),
    j = Math.round(z / unit);
  if (!isRoad(i, j)) return false;
  // A recessed shop doorway takes precedence over a neighboring corner's sidewalk clearance.
  for (const d of doors) {
    const depth = (d.x - x) * d.dx + (d.z - z) * d.dz;
    const offset = (d.x - x) * d.dz - (d.z - z) * d.dx;
    if (depth > 0.21 && depth < 1.55 && Math.abs(offset) < 0.63) return true;
  }
  for (const edge of borders) {
    if (!edge.i && edge.j === -3 && edge.dz === -1 && Math.abs(x) < 1.91) continue;
    const vx = x - edge.x,
      vz = z - edge.z;
    const offset = -vx * edge.dz + vz * edge.dx;
    const along = Math.abs(offset);
    const distance = Math.abs(vx * edge.dx + vz * edge.dz);
    const inDoorway = edge.door && Math.abs(offset - edge.door.offset) < 0.67;
    if (
      Math.hypot(Math.max(0, along - unit / 2), distance) < (inDoorway ? 0.22 : edge.open ? 0.64 : 1.34)
    )
      return false;
  }
  return true;
}
export const stops = [
  { name: 'Lantern Lane', x: 0, z: 12.4, angle: 0, tilt: 0.085 },
  { name: 'Moon Books', x: -11.7, z: 0, angle: Math.PI, tilt: 0.04 },
  { name: 'Tea Terrace', x: 18.9, z: -4.7, angle: 0.17, tilt: 0.035 },
  { name: 'Red Bridge', x: 0, z: -23.75, angle: 0, tilt: 0.2 },
];
export async function createWorld(scene, renderer, reflection) {
  let seed = 314151;
  const rnd = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const PI = Math.PI,
    V = T.Vector3;
  const loader = new T.TextureLoader();
  const textures = {};
  const textureNames = [
    'sky',
    'food',
    'tea',
    'books',
    'buns',
    'vermilion',
    'teal',
    'stone',
    'maple',
    'onsen',
    'azalea',
    'entrance',
  ];
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const loads = new Map();
  function loadTexture(name) {
    if (!loads.has(name)) {
      loads.set(
        name,
        readTexture(name).catch((error) => {
          loads.delete(name);
          throw error;
        }),
      );
    }
    return loads.get(name);
  }
  async function readTexture(name) {
    const tex = await loader.loadAsync(globalThis.embeddedArt?.[name] || 'assets/' + name + '.webp');
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = aniso;
    textures[name] = tex;
    return tex;
  }
  await Promise.all([document.fonts.load('48px Brush'), ...textureNames.map(loadTexture)]);
  function painted(w, h, draw) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    draw(canvas.getContext('2d'), w, h);
    const tex = new T.CanvasTexture(canvas);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = aniso;
    return tex;
  }
  function grain(ctx, w, h, count) {
    for (let i = 0; i < count; i++) {
      ctx.fillStyle = rnd() < 0.5 ? 'rgba(255,220,149,.09)' : 'rgba(44,10,25,.09)';
      ctx.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 2);
    }
  }
  const radial = painted(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [stop, alpha] of [
      [0, 1],
      [0.12, 0.71],
      [0.27, 0.37],
      [0.52, 0.12],
      [0.8, 0.035],
      [1, 0],
    ])
      g.addColorStop(stop, 'rgba(255,255,255,' + alpha + ')');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
  const cube = new T.BoxGeometry(),
    plane = new T.PlaneGeometry(),
    cylinder = new T.CylinderGeometry(1, 1, 1, 12);
  const ball = new T.SphereGeometry(1, 10, 7),
    potGeo = new T.CylinderGeometry(1, 0.72, 1, 12);
  const woodTexture = painted(512, 128, (c, w, h) => {
    c.fillStyle = '#fcf4e8';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 240; i++) {
      c.strokeStyle = 'rgba(70,33,59,' + rnd() * 0.17 + ')';
      c.lineWidth = 0.5 + rnd() * 2;
      const x = rnd() * w,
        y = rnd() * h;
      c.beginPath();
      c.moveTo(x - 240, y);
      c.quadraticCurveTo(x, y - 5 + rnd() * 10, x + 200, y);
      c.stroke();
    }
    grain(c, w, h, 7000);
  });
  const wood = new T.MeshLambertMaterial({ map: woodTexture });
  const solid = new T.MeshLambertMaterial();
  const flat = new T.MeshBasicMaterial();
  const lit = new T.MeshBasicMaterial({
    map: radial,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  const shadow = new T.MeshBasicMaterial({
    map: radial,
    transparent: true,
    depthWrite: false,
    opacity: 0.82,
  });
  const objects = new Map();
  const frame = new T.Matrix4();
  const temp = new T.Object3D();
  function base(x = 0, y = 0, z = 0, angle = 0) {
    frame.makeRotationY(angle).setPosition(x, y, z);
  }
  function make(geo, mat, x, y, z, w, h, d, col, rx = 0, ry = 0, rz = 0) {
    let group = objects.get(geo.id + '_' + mat.id);
    if (!group) {
      group = { geo, mat, items: [] };
      objects.set(geo.id + '_' + mat.id, group);
    }
    temp.position.set(x, y, z);
    temp.scale.set(w, h, d);
    if (rx?.isQuaternion) temp.quaternion.copy(rx);
    else temp.rotation.set(rx, ry, rz, 'YXZ');
    temp.updateMatrix();
    group.items.push([temp.matrix.clone().premultiply(frame), new T.Color(col)]);
  }
  function box(x, y, z, w, h, d, col, mat = wood, pitch = 0, yaw = 0, roll = 0) {
    make(cube, mat, x, y, z, w, h, d, col, pitch, yaw, roll);
  }
  function rod(a, b, r, col, mat = solid) {
    const p = new V(...a),
      q = new V(...b),
      mid = p.clone().lerp(q, 0.5);
    const vec = q.sub(p);
    const rot = new T.Quaternion().setFromUnitVectors(new V(0, 1, 0), vec.clone().normalize());
    make(cylinder, mat, mid.x, mid.y, mid.z, r, vec.length(), r, col, rot);
  }
  function post(x, y, z, r, h, col, mat = solid) {
    make(cylinder, mat, x, y, z, r, h, r, col);
  }
  function glow(x, y, z, size, col, angle = 0) {
    make(plane, lit, x, y, z, size, size, 1, col, 0, angle);
  }
  function shade(x, y, z, w, d) {
    make(plane, shadow, x, y, z, w, d, 1, 0x100b29, -PI / 2);
  }
  function buildBatches() {
    for (const { geo, mat, items } of objects.values()) {
      const mesh = new T.InstancedMesh(geo, mat, items.length);
      items.forEach(([matrix, col], i) => {
        mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, col);
      });
      mesh.computeBoundingSphere();
      if (mat === foundation) mesh.layers.set(1);
      scene.add(mesh);
    }
    objects.clear();
  }

  scene.background = new T.Color(0x102352);
  scene.fog = new T.FogExp2(0x4f578e, 0.0139);
  scene.add(new T.HemisphereLight(0xffedfb, 0xf89871, 1.6));
  const sun = new T.DirectionalLight(0xffdfaf, 1.84);
  sun.position.set(-5, 10, 6);
  scene.add(sun);
  const skyTex = textures.sky;
  skyTex.wrapS = T.MirroredRepeatWrapping;
  skyTex.repeat.x = 2;
  const heavens = new T.SphereGeometry(133, 96, 64);
  const uv = heavens.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setY(i, Math.max(0.008, (uv.getY(i) - 0.35) * 1.525));
  const sky = new T.Mesh(
    heavens,
    new T.MeshBasicMaterial({ map: skyTex, side: T.BackSide, fog: false }),
  );
  sky.rotation.y = 2.2;
  sky.position.y = 2.5;
  scene.add(sky);
  const onsen = new T.Mesh(
    new T.PlaneGeometry(23.9, 23.9),
    new T.MeshBasicMaterial({ map: textures.onsen, alphaTest: 0.28, fog: false }),
  );
  onsen.position.set(0, 9.83, bathDoorZ - 2.3);
  scene.add(onsen);
  const treeMat = new T.MeshBasicMaterial({ map: textures.maple, alphaTest: 0.43, side: T.DoubleSide });
  function tree(x, y, z, size, yaw = 0, color = 0xffffff) {
    make(
      plane,
      treeMat,
      x,
      y + size * 0.5,
      z,
      (size * textures.maple.image.width) / textures.maple.image.height,
      size,
      1,
      color,
      0,
      yaw,
    );
  }
  for (let n = 0; n < 95; n++) {
    let a = (2 * PI * n) / 95;
    const x = 12 + Math.sin(a) * (39 + 7 * rnd()),
      z = -7 + Math.cos(a) * (43 + 8 * rnd());
    let h = 10 + 12 * rnd();
    if (Math.abs(x) < 18 && z < -30) continue;
    h = 7 + rnd() * 6.7;
    tree(x, -13, z, h, a, 0xa4afce);
  }
  box(0, -8, bathDoorZ - 6, 24, 12, 11, 0x131630, flat);
  box(0, -14, 0, 170, 0.2, 165, 0x162b50, flat);
  for (const s of [-1, 1]) {
    for (let n = 0; n < 8; n++) {
      tree(s * (9 + 4 * rnd() + n * 0.78), -8.1, -27 - n * 3.8, 8.4 + rnd() * 5, -s * 0.94);
    }
  }
  for (let n = 0; n < 12; n++) tree(n * 1.65 + 6.4, -7.4, -31 - rnd() * 4, 5 + 3.8 * rnd(), rnd() * 0.6);
  for (let n = 0; n < 12; n++)
    tree(31 + rnd() * 5, -8, -24 + n * 2.55, 6.5 + 3 * rnd(), -PI / 2 + rnd() * 0.38);
  tree(-23, -7, -5, 11, PI / 2);
  tree(-7, -7, 30, 13, 0.22);
  tree(7, -7, 31, 10, -0.55);

  const pavement = textures.stone;
  pavement.wrapS = pavement.wrapT = T.RepeatWrapping;
  const groundMat = new T.ShaderMaterial({
    uniforms: {
      paving: { value: pavement },
      mirror: { value: reflection.texture },
      unit: { value: unit },
    },
    vertexShader: `
      varying vec3 world;
      varying vec4 screen;
      void main() {
        world = (modelMatrix * instanceMatrix * vec4(position,1.)).xyz;
        screen = projectionMatrix * viewMatrix * vec4(world,1.);
        gl_Position = screen;
      }`,
    fragmentShader: `
      varying vec3 world;
      varying vec4 screen;
      uniform sampler2D paving, mirror;
      uniform float unit;
      void main() {
        vec2 uv=world.xz/4.4;
        vec3 tile=texture2D(paving,uv).rgb;
        vec2 wet=texture2D(paving,uv*.27+0.09).rb;
        float height=tile.r+tile.b;
        vec2 offset=vec2(tile.r-.105,tile.g-.115)*vec2(.049,.36);
        offset.y+=.036*sin(uv.y*8.+wet.x*3.)+.05*wet.r;
        vec2 coord=screen.xy/screen.w*.5+.5;
        vec3 reflection=texture2D(mirror,clamp(vec2(coord.x,1.-coord.y)+offset,.001,.999)).rgb;
        float roughness=smoothstep(.06,.37,wet.x+.26*height);
        float dist=length(cameraPosition-world);
        vec2 edge=abs(fract(world.xz/unit+.5)-.5)*2.;
        float shop=abs(world.x)<3.3 && abs(world.z)>3.3 ? edge.x:edge.y;
        if(world.x>16.5 && world.z< -3.3 && world.z> -16.5)shop=edge.x;
        float light=pow(shop,1.9)*.79+.19*sin(uv.x*4.+uv.y*3.)+.28;
        vec3 warm=vec3(2.75,.98,.22);
        vec3 rock=tile*(vec3(.35,.38,.64)+warm*light*.72);
        float shine=(.19+.79*roughness)*smoothstep(.08,.24,height)*smoothstep(1.2,6.,dist);
        vec3 col=rock*.59+reflection*shine*.88;
        col=mix(col,vec3(.06,.082,.25),smoothstep(10.,65.,dist)*.45);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  });
  const foundation = new T.MeshBasicMaterial();
  const floor = new T.InstancedMesh(plane, groundMat, cells.length);
  cells.forEach(([x, z], i) => {
    temp.position.set(x * unit, 0, z * unit);
    temp.scale.set(unit + 0.001, unit + 0.001, 1);
    temp.rotation.set(-PI / 2, 0, 0);
    temp.updateMatrix();
    floor.setMatrixAt(i, temp.matrix);
    box(x * unit, -3.02, z * unit, unit, 6, unit, 0x25243d, foundation);
  });
  scene.add(floor);
  const brickMats = {};
  function wall(name) {
    if (!brickMats[name]) {
      const mat = new T.MeshBasicMaterial({ map: textures[name] });
      mat.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <map_fragment>',
          `
          #include <map_fragment>
          vec2 p=vMapUv;
          float ao=smoothstep(.0,.22,min(p.x,1.-p.x))*.27+.73;
          ao*=.5+.5*smoothstep(0.,.23,1.-p.y);
          ao*=.61+.39*smoothstep(0.,.19,p.y);
          diffuseColor.rgb*=ao*vec3(1.17,1.,.92);
        `,
        );
      };
      brickMats[name] = mat;
    }
    return brickMats[name];
  }
  const signs = {};
  function sign(label, theme = 0) {
    if (signs[label + theme]) return signs[label + theme];
    const [paper, ink, rim] = [
      ['#faaf64', '#4a1c29', '#9a3322'],
      ['#8e2130', '#ffde9f', '#e28f5e'],
      ['#193a41', '#ffe0b0', '#b2864d'],
      ['#ffd794', '#542631', '#b4412a'],
    ][theme];
    const map = painted(240, 720, (c, w, h) => {
      c.fillStyle = paper;
      c.fillRect(0, 0, w, h);
      const g = c.createLinearGradient(0, 0, w, 0);
      g.addColorStop(0, '#2e0a2377');
      g.addColorStop(0.45, '#ffc37320');
      g.addColorStop(1, '#3b0c2377');
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
      c.strokeStyle = rim;
      c.lineWidth = 5;
      c.strokeRect(11, 11, w - 22, h - 22);
      c.lineWidth = 2;
      c.strokeRect(19, 19, w - 38, h - 38);
      c.textBaseline = 'middle';
      c.textAlign = 'center';
      c.fillStyle = ink;
      c.font = Math.min(180, 600 / label.length) + 'px Brush,serif';
      [...label].forEach((ch, i) => c.fillText(ch, w / 2, 40 + ((i + 0.5) * 640) / label.length));
      grain(c, w, h, 28000);
    });
    return (signs[label + theme] = new T.MeshBasicMaterial({ map }));
  }
  const lanternMats = {};
  function paperLamp(style, word = '') {
    const id = style + word;
    if (lanternMats[id]) return lanternMats[id];
    const tones = [
      ['#641735', '#ff4626', '#ff9e51'],
      ['#90361c', '#ffa744', '#fff6ad'],
      ['#752426', '#ee7035', '#ffe187'],
    ][style];
    const map = painted(768, 384, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h);
      [0, 0.23, 0.5, 0.77, 1].forEach((n, i) => g.addColorStop(n, tones[2 - Math.abs(i - 2)]));
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < h; i += 16) {
        c.fillStyle = '#6415215e';
        c.fillRect(0, i, w, 2);
        c.fillStyle = '#ffeb8f54';
        c.fillRect(0, i + 3, w, 2.4);
      }
      for (let i = 0; i < w; i += 64) {
        c.fillStyle = '#5c101225';
        c.fillRect(i, 0, 2, h);
      }
      if (word) {
        c.fillStyle = '#411320';
        c.font = (word.length > 1 ? 111 : 160) + 'px Brush,serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        for (let i = 0; i < 3; i++)
          [...word].forEach((ch, j) =>
            c.fillText(ch, 128 + i * 256, h / 2 + (j - (word.length - 1) / 2) * 107),
          );
      }
      grain(c, w, h, 18000);
    });
    return (lanternMats[id] = new T.MeshBasicMaterial({ map }));
  }
  const lampShape = new T.LatheGeometry(
    [
      [0.48, -0.5],
      [0.73, -0.46],
      [0.91, -0.36],
      [1, -0.19],
      [1, 0.19],
      [0.91, 0.36],
      [0.73, 0.46],
      [0.48, 0.5],
    ].map((p) => new T.Vector2(...p)),
    24,
  );
  const glowPoints = [];
  function lamp(x, y, z, r, style = 0, word = '', tall = 2.45) {
    const h = tall * r;
    make(lampShape, paperLamp(style, word), x, y, z, r, h, r, 0xffffff, 0, 0.17);
    for (const s of [-1, 1]) {
      post(x, y + s * h * 0.51, z, r * 0.51, r * 0.2, 0x361c27);
      post(x, y + s * h * 0.467, z, r * 0.6, r * 0.058, 0x982e22);
    }
    const pt = new V(x, y, z).applyMatrix4(frame);
    glowPoints.push([pt, r, style]);
  }

  function line(x, y, z, x2, y2, z2, drop, count, size) {
    const path = (t) => [x + (x2 - x) * t, y + (y2 - y) * t - drop * 4 * t * (1 - t), z + (z2 - z) * t];
    for (let j = 0; j < 20; j++) rod(path(j / 20), path((j + 1) / 20), 0.015, 0x191522);
    for (let j = 0; j < count; j++) {
      const [a, b, c] = path((j + 0.5) / count);
      const r = size * (0.91 + 0.18 * rnd());
      rod([a, b, c], [a, b - 0.19, c], 0.012, 0x1e1624);
      lamp(a, b - 0.17 - r * 1.13, c, r, j % 3 === 1 ? 1 : 0, '', 2.24);
    }
  }
  const petals = new T.MeshBasicMaterial({ map: textures.azalea, alphaTest: 0.47, side: T.DoubleSide });
  const saucer = new T.LatheGeometry(
    [
      [0.04, -0.45],
      [0.46, -0.45],
      [0.46, -0.31],
      [0.67, -0.22],
      [0.91, 0.14],
      [1, 0.4],
      [0.97, 0.48],
      [0.88, 0.44],
      [0, 0.3],
    ].map((p) => new T.Vector2(...p)),
    16,
  );
  function planter(x, y, z, r, flowers = false) {
    shade(x, y + 0.012, z, 3.5 * r, 3 * r);
    const col = pick([0x535674, 0x785046, 0x24505b, 0x9b4934]);
    make(potGeo, solid, x, y + 0.61 * r, z, r, 1.22 * r, r, col);
    post(x, y + r * 1.18, z, r * 1.07, r * 0.23, col);
    post(x, y + 1.33 * r, z, r * 0.92, r * 0.08, 0x2e2234);
    const ratio = (flowers ? 3.7 : 3.32) * r;
    const hue = flowers ? 0xffd5ba : 0x85a993;
    const angle = rnd() * 1.45;
    for (let l = 0; l < 3; l++) {
      make(
        plane,
        petals,
        x,
        y + r * 1.25 + ratio * 0.37,
        z,
        ratio,
        ratio,
        1,
        hue,
        0,
        angle + (l * PI) / 3,
      );
    }
  }
  function railing(width, high = 1.06, y = 0, z = 0, red = false) {
    const painted = red ? 0xc93d27 : 0x854337;
    const count = Math.ceil(width / 0.32);
    for (let i = 0; i <= count; i++) {
      const x = width * (i / count - 0.5);
      const size = i % 5 === 0 ? 0.11 : 0.061;
      box(x, y + high * 0.48, z, size, high * 0.95, size, painted);
    }
    box(0, y + high * 0.25, z, width, 0.084, 0.102, painted);
    box(0, y + high - 0.05, z, width + 0.06, 0.117, 0.17, painted);
    box(0, y + high + 0.014, z, width + 0.1, 0.036, 0.19, red ? 0xf99549 : 0x30202c);
  }
  function toro(x, y, z, s) {
    shade(x, y + 0.012, z, 1.65 * s, 1.55 * s);
    const dark = 0x37222a;
    box(x, y + 0.085 * s, z, 0.54 * s, 0.17 * s, 0.54 * s, 0x514653, solid);
    box(x, y + 0.49 * s, z, 0.37 * s, 0.68 * s, 0.37 * s, 0xffc068, flat);
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        box(x + 0.19 * s * a, y + 0.52 * s, z + b * 0.19 * s, 0.043 * s, 0.75 * s, 0.043 * s, dark);
    for (let i = 0; i < 3; i++)
      box(x, y + (0.18 + i * 0.33) * s, z, 0.408 * s, 0.032 * s, 0.407 * s, dark);
    box(x, y + 0.91 * s, z, 0.56 * s, 0.087 * s, 0.56 * s, dark);
    make(potGeo, solid, x, y + 1 * s, z, 0.225 * s, 0.13 * s, 0.225 * s, 0x52404b, PI, PI / 4);
    glow(x, y + 0.54 * s, z + 0.23 * s, 1.65 * s, 0x9d461d);
  }
  const steam = [];
  const profiles = {
    food: ['御食事処', '酒', 0xa33e2c, 1],
    tea: ['花茶房', '茶', 0x27616a, 2],
    books: ['月見書店', '本', 0x344061, 3],
    buns: ['福饅頭', '福', 0xb73525, 0],
  };
  function eaves(y, depth, tileColor) {
    const slope = 0.26;
    box(0, y - 0.12, depth * 0.5, 6.72, 0.133, depth + 0.09, 0x4b2530, wood, slope);
    box(0, y - 0.12 - 0.09 * depth, depth, 6.76, 0.18, 0.141, 0x6c3229);
    box(0, y + 0.007 - 0.09 * depth, depth, 6.8, 0.043, 0.17, 0xaa6541);
    box(0, y + 0.015, depth * 0.49, 6.76, 0.106, depth + 0.14, tileColor, solid, slope);
    for (let i = -16; i <= 16; i++) {
      let x = i * 0.205;
      rod(
        [x, y + 0.12 + depth * 0.13, -0.06],
        [x, y + 0.12 - depth * 0.13, depth + 0.11],
        0.058,
        tileColor,
      );
      if (i % 3 === 0) box(x, y - 0.27, depth * 0.49, 0.1, 0.13, depth, 0x75412f, wood, slope);
    }
  }
  function facade(name, n, bi, bj) {
    const [text, word, trim, theme] = profiles[name];
    const dark = 0x3e2130;
    const h = 3.18;
    const stories = Math.abs(bi * 17 + bj * 9) % 5 < 2 ? 1 : 2;
    const depth = 6.56;
    box(0, 3.08, -3.3, 6.56, 6.38, depth, 0x271e36, solid);
    for (const s of [-1, 1]) {
      for (let k = 0; k <= stories; k++) {
        make(
          plane,
          wall('teal'),
          s * 3.286,
          1.55 + k * 3.03,
          -3.3,
          6.54,
          k === 2 ? 2.61 : 3.08,
          1,
          0x756b87,
          0,
          (s * PI) / 2,
        );
      }
    }
    make(plane, wall(name), 0, h * 0.5 + 0.105, 0, 6.6, h, 1, 0xffffff);
    box(0, 0.074, 0.235, 6.58, 0.15, 0.67, 0x574454, solid);
    box(0, 0.17, 0.165, 6.56, 0.075, 0.4, 0x9c6351);
    shade(0, 0.015, 0.33, 9.6, 1.9);
    for (let j = 0; j < 11; j++) {
      box(
        -3 + j * 0.6,
        0.054,
        0.63,
        0.583,
        0.11,
        0.32,
        pick([0x75707d, 0x776375, 0x554f63, 0x706077]),
        solid,
      );
    }
    for (const s of [-1, 1]) {
      const x = 3.16 * s;
      box(x, 1.69, 0.076, 0.18, 3.13, 0.225, trim);
      box(x, 0.3, 0.08, 0.236, 0.4, 0.275, 0x403543, solid);
      box(x, 2.92, 0.17, 0.277, 0.24, 0.37, trim);
      rod([x, 2.53, 0.17], [x, 3.07, 0.79], 0.076, 0x71352c);
      box(x, 4.68, 0.062, 0.135, 3.03, 0.17, trim);
    }
    const upper =
      n % 3 === 0 ? 'vermilion' : n % 3 === 2 ? 'teal' : name === 'tea' ? 'teal' : 'vermilion';
    make(plane, wall(upper), 0, 4.74, 0, 6.59, 3.07, 1, n % 2 ? 0xf8ebeb : 0xcfc4d6);
    if (stories === 2) {
      box(0, 7.52, -3.3, 6.56, 2.65, depth, 0x221b32, solid);
      make(plane, wall(n % 2 ? 'teal' : 'vermilion'), 0, 7.52, 0, 6.58, 2.65, 1, 0x9f99ac);
      box(0, 8.81, -3.31, 6.66, 0.28, 6.74, 0x26384b, solid);
    }
    eaves(3.31, 1.0, 0x264357);
    if (n % 3 !== 1) {
      railing(6.42, 0.78, 3.42, 0.72);
      if (n % 2) {
        for (let i = 0; i < 5; i++) {
          let x = -1.54 + i * 0.46;
          make(plane, petals, x, 3.99, 0.61, 0.9, 0.83, 1, 0x938163, 0, 0.1 * Math.sin(i), -0.1 * i);
        }
      }
    }
    eaves(6.32, 0.85, 0x293951);
    if (stories === 2) eaves(8.94, 0.88, 0x25384c);
    const sx = bj === 1 && Math.abs(bi) === 1 ? (bi < 0 ? 2.28 : -2.28) : n % 2 === 0 ? 2.18 : -2.18;
    const panelY = bj === 1 && Math.abs(bi) === 1 ? 4.65 : 4.21 + (n % 3) * 0.29;
    box(sx, panelY + 0.95, 0.87, 0.087, 0.12, 1.88, dark);
    box(sx, panelY, 1.34, 0.12, 1.84, 0.69, dark);
    for (const s of [-1, 1]) {
      make(
        plane,
        sign(text, theme),
        sx + s * 0.062,
        panelY,
        1.34,
        0.6,
        1.752,
        1,
        0xffffff,
        0,
        (s * PI) / 2,
      );
      if (theme === 0 || theme === 3) glow(sx + s * 0.09, panelY, 1.34, 2.55, 0x864325, (s * PI) / 2);
    }
    for (let i = 0; i < 2; i++) {
      const x = (i === 0 ? -1 : 1) * (2.41 + rnd() * 0.22);
      rod([x, 3.16, 0.82], [x, 2.68, 0.82], 0.019, dark);
      lamp(x, 2.35, 0.82, 0.294, name === 'tea' || name === 'buns' ? 1 : 0, word, 2.78);
    }
    if (name === 'food' || name === 'buns') {
      const pos = name === 'food' ? -0.58 : 0.66;
      const cHeight = name === 'food' ? 1.21 : 0.974;
      box(pos, cHeight, 0.235, 4.85, 0.105, 0.51, 0xa34a2e);
      box(pos, cHeight + 0.052, 0.25, 4.88, 0.016, 0.51, 0xe8a159);
      for (let k = 0; k < 4; k++) {
        let bx = pos - 1.7 + 1.11 * k;
        shade(bx, cHeight + 0.064, 0.27, 0.6, 0.47);
        if (k === 1 || k === 3) {
          const count = k === 3 ? 2 : 1;
          for (let level = 0; level < count; level++) {
            const y = cHeight + 0.129 + level * 0.13;
            post(bx, y, 0.25, 0.168, 0.131, 0xc67838, wood);
            for (const offset of [-0.05, 0.05]) post(bx, y + offset, 0.25, 0.17, 0.014, 0x7d3927);
          }
          for (let a = 0; a < 5; a++)
            make(
              ball,
              solid,
              bx + 0.091 * Math.sin(a * 1.26),
              cHeight + 0.06 + count * 0.13,
              0.25 + 0.091 * Math.cos(a * 1.26),
              0.057,
              0.054,
              0.059,
              0xffdfa7,
            );
        } else {
          make(saucer, solid, bx, cHeight + 0.145, 0.26, 0.164, 0.178, 0.164, 0xcaccce);
          post(bx, cHeight + 0.195, 0.26, 0.162, 0.015, 0x2a3955);
          make(ball, solid, bx, cHeight + 0.207, 0.26, 0.133, 0.063, 0.133, 0xffe4ad);
          for (let a = 0; a < 3; a++)
            make(
              ball,
              solid,
              bx - 0.045 + a * 0.047,
              cHeight + 0.27,
              0.26,
              0.024,
              0.015,
              0.043,
              0x547342,
            );
        }
        const q = 1.0 + 0.06 * rnd();
        shade(bx, 0.018, q, 1.26, 1.38);
        post(bx, 0.556, q, 0.225, 0.103, 0x8a3924, wood);
        post(bx, 0.516, q, 0.23, 0.027, 0x3d2022);
        post(bx, 0.622, q, 0.213, 0.037, 0xcc7640, wood);
        for (let l = 0; l < 3; l++) {
          const a = (2 * PI * l) / 3;
          rod(
            [bx + Math.sin(a) * 0.2, 0.024, q + Math.cos(a) * 0.2],
            [bx + Math.sin(a) * 0.13, 0.56, q + Math.cos(a) * 0.13],
            0.036,
            0x642b21,
          );
        }
      }
      steam.push(new V(pos - 0.29, cHeight + 0.3, 0.47).applyMatrix4(frame));
    } else {
      toro(name === 'tea' ? -2.19 : -1.78, 0.12, 0.66, 0.91);
      planter(0.48, 0.1, 0.58, 0.265, true);
    }
    if (name !== 'buns') planter(-2.88, 0.075, 0.74, 0.31, n % 3 === 0);
    if (name !== 'food') planter(2.92, 0.079, 0.63, 0.25, true);
    if (n % 2 === 0 && name === 'food') planter(-2.18, 0.1, 0.67, 0.184, false);
    if (n % 3 === 0 && name === 'buns') toro(2.1, 0.1, 0.69, 0.88);
    // A brass-edged runner marks the part of each storefront you can walk through.
    const entry = doorOffsets[name];
    box(entry, 0.119, 0.7, 1.18, 0.023, 0.78, 0xa33e31);
    box(entry, 0.018, 1.18, 1.18, 0.028, 0.52, 0x92372c);
    for (const s of [-1, 1]) {
      box(entry + s * 0.52, 0.139, 0.7, 0.025, 0.012, 0.75, 0xffbe6d);
      box(entry + s * 0.52, 0.036, 1.18, 0.025, 0.01, 0.51, 0xe59851);
    }
    box(entry, 0.038, 1.39, 1.1, 0.012, 0.025, 0xe59851);
  }
  let n = 0;
  for (const { i, j, dx, dz, x, z, angle, open, door } of borders) {
    base(x, 0, z, angle);
    if (open) {
      if (!i && j === -3 && dz === -1) {
        for (const s of [-1, 1]) {
          box(2.78 * s, 0.53, 0, 1.08, 1.06, 0.24, 0x72302c);
          toro(2.63 * s, 1.08, 0, 0.86);
        }
        continue;
      }
      railing(unit, 1.05, 0, 0.115, true);
      for (const s of [-1, 1]) {
        box(s * 2.75, 0.68, 0.11, 0.192, 1.36, 0.2, 0x862426);
        toro(s * 2.75, 1.29, 0.11, 0.67);
      }
      if (j % 2 === 0) planter(-1.91, 0, 0.54, 0.28, true);
    } else {
      facade(door.name, n++, i + dx, j + dz);
    }
  }
  base();
  line(-3.22, 5.59, 7.56, 3.23, 5.15, 6.47, 0.84, 7, 0.211);
  line(-3.22, 5.56, 3.58, 3.23, 6.16, 3.48, 0.92, 8, 0.17);
  line(-3.23, 6.17, -6.8, 3.23, 5.92, -6.45, 0.88, 7, 0.19);
  line(-3.23, 5.37, -14.5, 3.23, 5.86, -13.5, 0.75, 6, 0.235);
  line(-3.23, 5.4, 17.53, 3.23, 6.33, 18.4, 1.3, 7, 0.18);
  for (const x of [-12, -6, 6, 13, 19]) line(x - 0.35, 5.52, -3.4, x + 0.66, 5.48, 3.4, 1.18, 7, 0.18);
  for (const z of [-7, -13]) {
    post(22.7, 2.91, z, 0.088, 5.82, 0x31223c);
    line(16.5, 5.88, z + 0.47, 22.7, 5.82, z, 1.24, 7, 0.17);
  }
  const sections = 65,
    step = (bridgeStart - bridgeEnd) / sections;
  for (let i = 0; i < sections; i++) {
    let z = bridgeEnd + (i + 0.5) * step,
      y = elevation(z);
    let angle = Math.atan2(elevation(z - step * 0.5) - elevation(z + step * 0.5), step);
    box(
      0,
      y - 0.105,
      z,
      4.62,
      0.21,
      step * 1.005,
      pick([0x904939, 0x77363a, 0x953b2b, 0xa64b33]),
      wood,
      angle,
    );
    for (const s of [-1, 1]) {
      for (const h of [0.14, 0.45, 1.1])
        box(2.22 * s, y + h, z, 0.177, 0.105, step * 1.08, 0xd5371c, wood, angle);
      box(2.22 * s, y + 1.174, z, 0.19, 0.052, step * 1.08, 0xf68b40, wood, angle);
      if (i % 2 === 0) box(2.22 * s, y + 0.58, z, 0.064, 1.06, 0.068, 0xb72b23);
      if (i % 16 === 0) {
        box(2.22 * s, y + 0.66, z, 0.243, 1.32, 0.24, 0xc23c25);
        toro(2.22 * s, y + 1.23, z, 0.72);
      }
    }
  }
  // The arched span meets a wide landing at the bathhouse gates.
  base(0, 0, bathDoorZ);
  box(0, -2.2, 3.2, 10.7, 4.32, 6.4, 0x342232);
  for (let i = 0; i < 25; i++) {
    box(0, -0.053, (i + 0.5) * 0.256, 10.6, 0.105, 0.252, pick([0x87402e, 0x9a5137, 0x85432e]), wood);
  }
  box(0, 0.009, 2.92, 2.76, 0.014, 5.84, 0x9e2822, wood);
  const entrance = new T.MeshBasicMaterial({ map: textures.entrance });
  make(plane, entrance, 0, 2.35, 0, 10.33, 4.7, 1, 0xffffff);
  box(0, 2.27, -1.17, 10.36, 4.69, 2.28, 0x6a241d);
  box(0, 4.65, 0.94, 10.95, 0.25, 2.62, 0x482033);
  box(0, 4.43, 2.13, 10.89, 0.23, 0.18, 0xab2717);
  box(0, 4.37, 2.23, 10.93, 0.038, 0.05, 0xffbf52);
  for (let i = -14; i <= 14; i++) {
    box(i * 0.375, 4.51, 0.97, 0.15, 0.14, 2.62, 0xaa4f29);
    box(i * 0.375, 4.51, 2.29, 0.145, 0.13, 0.039, 0xf1ad50);
    rod([i * 0.375, 5.06, -0.26], [i * 0.375, 4.81, 2.46], 0.088, 0x294557);
  }
  for (const s of [-1, 1]) {
    box(s * 1.27, 0.021, 2.92, 0.035, 0.008, 5.82, 0xebad55);
    box(s * 1.19, 0.021, 2.92, 0.018, 0.008, 5.82, 0xebad55);
    post(s * 2.1, 2.25, 1.67, 0.181, 4.5, 0xc43421);
    for (const height of [0.18, 0.34, 3.99, 4.19]) {
      post(s * 2.1, height, 1.67, 0.213, 0.089, 0xe79a3d);
    }
    box(s * 2.1, 4.22, 1.67, 0.65, 0.24, 0.58, 0xef582b);
    lamp(s * 1.37, 3.28, 1.73, 0.32, 1, '湯', 2.77);
    rod([s * 1.37, 3.6, 1.73], [s * 1.37, 4.56, 1.73], 0.019, 0x282031);
    glow(s * 1.14, 1.41, 0.11, 3.55, 0xe5832b);
    planter(3.92 * s, 0.02, 0.64, 0.52, true);
    toro(2.98 * s, 0, 0.77, 1.22);
    base(3.72 * s, 0, bridgeEnd, PI);
    railing(3.06, 1.04, 0, 0, true);
    base(5.25 * s, 0, bridgeEnd - 3.2, PI / 2);
    railing(6.4, 1.04, 0, 0, true);
    base(0, 0, bathDoorZ);
    toro(s * 4.98, 1.06, 6.36, 0.82);
  }
  box(0, 0.023, 5.73, 2.54, 0.008, 0.038, 0xebad55);
  base();
  for (const s of [-1, 1]) {
    const x = 2.48 * s;
    post(x, 2.32, -21.45, 0.15, 4.65, 0xb73020);
    post(x, 0.4, -21.45, 0.19, 0.8, 0x272337);
    box(x, 4.45, -21.45, 0.54, 0.21, 0.55, 0xa53720);
    lamp(x * 0.72, 3.22, -21.45, 0.32, 1, '湯', 2.82);
    rod([x * 0.72, 3.55, -21.45], [x * 0.72, 4.1, -21.45], 0.025, 0x241326);
  }
  box(0, 3.95, -21.45, 6.14, 0.18, 0.2, 0xc63421);
  box(0, 4.47, -21.45, 6.92, 0.24, 0.38, 0xe65625);
  box(0, 4.67, -21.45, 7.28, 0.2, 0.49, 0x262334);
  box(0, 4.22, -21.45, 0.48, 0.52, 0.27, 0xca4b24);
  buildBatches();

  const lightGeometry = new T.BufferGeometry();
  lightGeometry.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      glowPoints.flatMap(([p]) => p.toArray()),
      3,
    ),
  );
  lightGeometry.setAttribute(
    'size',
    new T.Float32BufferAttribute(
      glowPoints.map(([, r]) => r),
      1,
    ),
  );
  lightGeometry.setAttribute(
    'tone',
    new T.Float32BufferAttribute(
      glowPoints.map(([, r, style]) => style),
      1,
    ),
  );
  const lights = new T.Points(
    lightGeometry,
    new T.ShaderMaterial({
      uniforms: { res: { value: 1 }, time: { value: 0 } },
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      vertexShader: `
      attribute float size, tone;
      uniform float res,time;
      varying vec3 tint;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        p.z+=size*1.24;
        tint=mix(vec3(.89,.105,.016),vec3(.93,.42,.087),tone);
        tint*=.88+.105*sin(time*2.1+position.z*2.+position.x*4.);
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(res*size*7.7/max(.1,-p.z),1.,650.);
      }`,
      fragmentShader: `
      varying vec3 tint;
      void main(){
        float r=length(gl_PointCoord-.5)*2.;
        float a=pow(max(0.,1.-r),2.45)*.88;
        gl_FragColor=vec4(tint,a);
        #include <colorspace_fragment>
      }`,
    }),
  );
  lights.renderOrder = 4;
  scene.add(lights);
  const sparkCount = 490;
  const motes = new T.BufferGeometry();
  const seeds = Array.from({ length: sparkCount }, () => {
    const [x, z] = pick(cells);
    return [x * unit + (rnd() - 0.5) * 6, rnd() * 6, z * unit + (rnd() - 0.5) * 6];
  });
  motes.setAttribute('position', new T.Float32BufferAttribute(seeds.flat(), 3));
  const sparks = new T.Points(
    motes,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { time: { value: 0 }, res: { value: 1 } },
      vertexShader: `
      uniform float time,res;
      varying float alpha;
      void main() {
        vec3 q=position;
        float t=time+position.x*13.+position.y*7.;
        q.x+=.23*sin(t*.52);q.y+=.34*sin(t*.71)+.4*cos(t*.46);q.z+=.31*cos(t*.25);
        vec4 p=modelViewMatrix*vec4(q,1.);
        alpha=(.55+.44*sin(t*1.41))*smoothstep(0.,1.,-p.z);
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(res*.046/max(.1,-p.z),1.5,10.);
      }`,
      fragmentShader: `
      varying float alpha;
      void main(){
        float d=length(gl_PointCoord-.5);
        gl_FragColor=vec4(1.,.76,.33,alpha*(1.-smoothstep(.06,.49,d)));
      }`,
    }),
  );
  scene.add(sparks);
  const mist = [];
  for (const p of [...steam, new V(7.36, 18.7, bathDoorZ - 2.3)]) {
    const large = p.z < -40;
    for (let i = 0; i < 7; i++) {
      const sprite = new T.Sprite(
        new T.SpriteMaterial({
          map: radial,
          depthWrite: false,
          transparent: true,
          color: large ? 0x9bb7dd : 0xffedde,
        }),
      );
      scene.add(sprite);
      mist.push({ sprite, p, scale: large ? 7 : 1, delay: i / 7 });
    }
  }
  function tick(t, camera, height) {
    sky.position.x = camera.position.x;
    sky.position.z = camera.position.z;
    for (const points of [lights, sparks]) {
      points.material.uniforms.time.value = t;
      points.material.uniforms.res.value = height * 0.5 * camera.projectionMatrix.elements[5];
    }
    for (const { sprite, p, scale, delay } of mist) {
      const f = (delay + t / (scale > 1 ? 9 : 3.5)) % 1;
      sprite.scale.setScalar(scale * (0.44 + f * 1.01));
      sprite.position.copy(p);
      sprite.position.x += scale * f * (Math.sin(f * 6 + t) * 0.23 + (scale > 1 ? 0.84 : 0.1));
      sprite.position.y += scale * f * 1.8;
      sprite.position.z += scale * f * 0.24;
      sprite.material.opacity = Math.sin(f * Math.PI) * 0.24;
    }
  }
  return { floor, tick, kit: { textures, loadTexture, painted, reflection } };
}
