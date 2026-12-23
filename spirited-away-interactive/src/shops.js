import * as T from 'three';

export async function createShop(scene, kit, name) {
  const { painted, loadTexture, textures } = kit;
  const mural = await loadTexture('shop-' + name);
  const tea = name === 'tea',
    books = name === 'books',
    bakery = name === 'buns';
  const pi = Math.PI;
  let seed = 815;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const pick = (values) => values[Math.floor(random() * values.length)];
  const lacquer = tea ? 0x246562 : books ? 0x413551 : bakery ? 0xb72628 : 0x80222b;
  const dark = 0x462233,
    trim = 0xad5737,
    gold = 0xf2ae55;
  const obstacles = [];
  const block = (x, z, w, d) => obstacles.push({ x, z, w: w / 2, d: d / 2 });
  scene.background = new T.Color(0x261532);
  scene.fog = new T.FogExp2(0x6c3450, 0.024);
  scene.add(new T.HemisphereLight(0xffefdc, 0xffc8d1, 1.66));
  const light = new T.DirectionalLight(0xffebc9, 1.05);
  light.position.set(-3, 7, 3);
  scene.add(light);
  function bulb(x, y, z, power) {
    const point = new T.PointLight(0xffb05a, power, 5.8, 1.65);
    point.position.set(x, y, z);
    scene.add(point);
  }
  const grain = painted(512, 128, (c, w, h) => {
    c.fillStyle = '#fff6dc';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 550; i++) {
      let x = random() * w,
        y = random() * h;
      c.strokeStyle = 'rgba(75,27,39,' + (0.03 + random() * 0.2) + ')';
      c.lineWidth = 0.45 + random() * 2.1;
      c.beginPath();
      c.moveTo(x - 180, y);
      c.quadraticCurveTo(x, y + 8 * random() - 4, x + 220, y);
      c.stroke();
    }
  });
  const bloom = painted(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [p, a] of [
      [0, 1],
      [0.15, 0.74],
      [0.4, 0.3],
      [0.65, 0.12],
      [1, 0],
    ])
      g.addColorStop(p, 'rgba(255,255,255,' + a + ')');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
  const paper = painted(256, 512, (c, w, h) => {
    const g = c.createRadialGradient(128, 240, 27, 128, 240, 310);
    g.addColorStop(0, '#fff8c7');
    g.addColorStop(0.56, '#ffcc86');
    g.addColorStop(1, '#b55645');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 16000; i++) {
      c.fillStyle = random() < 0.5 ? '#72453513' : '#ffffff18';
      c.fillRect(random() * w, random() * h, 1 + random() * 4, random() * 3);
    }
  });
  const basic = (map) => new T.MeshBasicMaterial({ map });
  const wood = new T.MeshLambertMaterial({ map: grain });
  const clay = new T.MeshLambertMaterial();
  const wall = basic(mural),
    lit = basic(paper),
    flat = basic(null);
  const shadow = new T.MeshBasicMaterial({
    map: bloom,
    transparent: true,
    depthWrite: false,
    color: 0x170913,
    opacity: 0.85,
  });
  const cube = new T.BoxGeometry(),
    plane = new T.PlaneGeometry();
  const ball = new T.SphereGeometry(1, 18, 12),
    cylinder = new T.CylinderGeometry(1, 1, 1, 24);
  const cup = new T.CylinderGeometry(1, 0.64, 1, 24);
  const batches = new Map(),
    stamp = new T.Object3D(),
    frame = new T.Matrix4();
  function orient(x = 0, z = 0, yaw = 0) {
    frame.makeRotationY(yaw).setPosition(x, 0, z);
  }
  function draw(shape, material, x, y, z, w, h, d, color, rx = 0, ry = 0, rz = 0) {
    const key = shape.id + '-' + material.id;
    if (!batches.has(key)) batches.set(key, { shape, material, items: [] });
    stamp.position.set(x, y, z);
    stamp.rotation.set(rx, ry, rz, 'YXZ');
    stamp.scale.set(w, h, d);
    stamp.updateMatrix();
    batches
      .get(key)
      .items.push({ matrix: stamp.matrix.clone().premultiply(frame), color: new T.Color(color) });
  }
  const box = (x, y, z, w, h, d, col, material = wood, angle = 0) =>
    draw(cube, material, x, y, z, w, h, d, col, 0, angle);
  const round = (x, y, z, r, h, col, material = clay) => draw(cylinder, material, x, y, z, r, h, r, col);
  const oval = (x, y, z, w, h, d, col) => draw(ball, clay, x, y, z, w, h, d, col);
  const shade = (x, y, z, w, d) => draw(plane, shadow, x, y + 0.004, z, w, d, 1, 0xffffff, -pi / 2);
  const muralPanel = (x, y, z, w, h, material, col = 0xffffff) =>
    draw(plane, material, x, y, z, w, h, 1, col);
  function halo(x, y, z, size, opacity) {
    const s = new T.Sprite(
      new T.SpriteMaterial({
        map: bloom,
        color: 0xffa54a,
        transparent: true,
        depthWrite: false,
        opacity,
        blending: T.AdditiveBlending,
      }),
    );
    s.position.set(x, y, z).applyMatrix4(frame);
    s.scale.set(size, size, 1);
    scene.add(s);
    return s;
  }

  // Floorboards, exposed rafters and the painted wall at the end of the shop.
  const width = 7.2,
    height = 3.8,
    rear = -6.6,
    front = 1.8;
  box(0, -0.09, -2.4, width + 0.1, 0.14, 8.5, dark);
  for (let row = 0; row < 32; row++) {
    const z = rear + ((row + 0.5) * 8.4) / 32;
    const join = (random() - 0.5) * 4.6;
    for (const [start, end] of [
      [-3.6, join],
      [join, 3.6],
    ]) {
      box(
        (start + end) / 2,
        -0.038,
        z,
        end - start - 0.008,
        0.076,
        8.4 / 32 - 0.005,
        pick(books ? [0x8f6958, 0xa87859, 0xaa785d] : [0xbc7853, 0xc48156, 0xb46b4d, 0xb77353]),
      );
    }
  }
  box(0, 3.9, -2.4, 7.3, 0.2, 8.5, 0x6b3430);
  for (let j = -4; j <= 4; j++) box(j * 0.86, 3.73, -2.4, 0.09, 0.16, 8.4, 0x482022);
  for (let j = 0; j <= 6; j++) {
    const z = rear + j * 1.4;
    box(0, 3.57, z, width, 0.21, 0.17, dark);
    box(0, 3.46, z, width, 0.035, 0.175, trim);
  }
  muralPanel(0, height / 2, rear, width, height, wall);
  for (const x of [-3.54, 3.54]) box(x, 1.9, rear + 0.04, 0.16, 3.8, 0.22, dark);
  for (const y of [0.09, 3.65]) box(0, y, rear + 0.05, 7.2, 0.14, 0.19, dark);
  if (books || bakery) {
    const shelves = books
      ? [0.13, 0.24, 0.35, 0.47, 0.59, 0.72, 0.86]
      : [0.29, 0.442, 0.567, 0.69, 0.855];
    for (const v of shelves)
      box(0, height * v, rear + 0.036, 7.13, 0.038, 0.098, books ? 0x774032 : 0x9b3425);
  }
  if (name === 'food') {
    box(0, 0.965, rear + 0.12, 7.1, 0.086, 0.3, trim);
    box(0, 0.48, rear + 0.095, 7, 0.96, 0.18, 0x8d2b28);
    for (let i = -4; i <= 4; i++) box(i * 0.78, 0.64, rear + 0.196, 0.14, 0.04, 0.045, gold, clay);
  }
  function lattice(x, w, y, h, z, tint, columns, rows) {
    muralPanel(x, y, z, w, h, lit, tint);
    for (let i = 0; i <= columns; i++)
      box(x - w / 2 + (i * w) / columns, y, z + 0.025, i % 4 === 0 ? 0.072 : 0.027, h, 0.047, dark);
    for (let j = 0; j <= rows; j++)
      box(
        x,
        y - h / 2 + (j * h) / rows,
        z + 0.026,
        w,
        j === 0 || j === rows ? 0.085 : 0.025,
        0.04,
        dark,
      );
  }
  for (const side of [-1, 1]) {
    orient(side * 3.6, -2.4, (-side * pi) / 2);
    if (books) {
      muralPanel(0, 1.9, 0, 8.4, 3.8, wall, 0xc0bbdf);
      for (const v of [0.13, 0.24, 0.35, 0.47, 0.59, 0.72, 0.86])
        box(0, height * v, 0.045, 8.4, 0.045, 0.104, trim);
    } else {
      box(0, 1.9, -0.05, 8.4, 3.8, 0.1, lacquer);
      for (let i = -1; i <= 1; i++) {
        const x = i * 2.8;
        lattice(x, 2.65, 1.94, 2.17, 0.012, side === 1 ? 0xffd49f : 0xffecd3, 8, 7);
        for (let j = -5; j <= 5; j++) box(x + j * 0.235, 0.44, 0.035, 0.221, 0.79, 0.045, lacquer);
        for (let j = -7; j <= 7; j++) box(x + j * 0.172, 3.29, 0.038, 0.052, 0.43, 0.055, trim);
      }
    }
    for (let i = 0; i <= 3; i++) box(-4.2 + i * 2.8, 1.9, 0.057, 0.17, 3.8, 0.18, dark);
    for (const y of books ? [0.1, 3.49] : [0.1, 0.82, 3.05, 3.48])
      box(0, y, 0.075, 8.4, 0.11, 0.17, dark);
  }
  // Blue light marks the street-facing sliding doors.
  orient(0, front, pi);
  box(0, 1.9, -0.07, 7.2, 3.8, 0.14, lacquer);
  for (const s of [-1, 1]) {
    lattice(s * 2.29, 2.33, 1.96, 1.95, 0.02, 0xffd398, 8, 6);
    lattice(s * 0.472, 0.928, 1.53, 1.98, 0.038, 0x85c3ff, 4, 6);
    box(s * 0.47, 0.27, 0.041, 0.91, 0.54, 0.08, dark);
    box(s * 0.109, 1.04, 0.112, 0.036, 0.272, 0.055, gold, clay);
    box(s * 1.01, 1.7, 0.09, 0.158, 3.4, 0.2, dark);
  }
  box(0, 2.59, 0.1, 2.28, 0.14, 0.22, dark);
  box(0, 0.016, 0.09, 1.94, 0.036, 0.19, trim);
  lattice(0, 6.96, 3.27, 0.46, 0.018, 0xd39e8e, 28, 2);
  orient();
  function lamp(x, z, y, r) {
    round(x, (3.76 + y) / 2, z, 0.015, 3.76 - y, dark);
    round(x, y, z, r, r * 1.85, 0xffeeb3, lit);
    for (let i = -4; i <= 4; i++)
      round(
        x,
        y + i * r * 0.23,
        z,
        r * 1.012,
        i % 4 === 0 ? 0.048 : 0.009,
        i % 4 === 0 ? dark : 0xb86c39,
      );
    for (let i = 0; i < 8; i++) {
      const a = (pi * i) / 4;
      round(x + r * Math.sin(a), y, z + r * Math.cos(a), 0.008, r * 1.85, 0x60332b);
    }
    round(x, y - r, z, r * 0.7, 0.055, gold);
    halo(x, y, z, 2.5, 0.32);
  }
  for (const side of [-1, 1]) {
    lamp(side * 2.25, -0.87, 2.78, 0.245);
    lamp(side * 1.83, -4.52, 2.68, 0.275);
    bulb(side * 1.83, 2.33, -3.96, 6.8);
  }
  bulb(0, 2.6, -0.56, 5.7);
  const steam = [];
  function mist(x, y, z) {
    for (let j = 0; j < 5; j++) {
      const sprite = halo(x, y, z, 0.29, 0.14);
      sprite.material.color.set(0xffe9cf);
      steam.push({ sprite, x, y, z, offset: j / 5 + random() * 0.14 });
    }
  }
  function table(x, z, w, d, h) {
    block(x, z, w, d);
    shade(x, 0, z, w * 1.85, d * 1.85);
    for (const i of [-1, 1])
      for (const j of [-1, 1])
        box(x + i * (w / 2 - 0.11), h / 2, z + j * (d / 2 - 0.1), 0.095, h, 0.095, dark);
    box(x, h - 0.115, z, w - 0.09, 0.135, d - 0.09, lacquer);
    box(x, h - 0.052, z, w, 0.103, d, 0x9a4729);
    box(x, h - 0.022, z, w + 0.007, 0.013, d + 0.007, gold);
    box(x, h - 0.009, z, w, 0.018, d, 0xc67848);
  }
  function teaSet(x, y, z) {
    shade(x, y, z, 0.96, 0.72);
    box(x, y + 0.021, z, 0.74, 0.042, 0.47, 0x461924);
    const base = y + 0.043;
    oval(x + 0.053, base + 0.119, z - 0.04, 0.147, 0.121, 0.138, 0x497c76);
    round(x + 0.053, base + 0.222, z - 0.04, 0.08, 0.023, 0x9bc7a7);
    oval(x + 0.053, base + 0.25, z - 0.04, 0.027, 0.027, 0.027, gold);
    draw(cup, clay, x - 0.088, base + 0.153, z - 0.04, 0.042, 0.17, 0.042, 0x54837a, 0, 0, 0.87);
    draw(
      new T.TorusGeometry(0.14, 0.012, 8, 24, pi),
      clay,
      x + 0.053,
      base + 0.166,
      z - 0.04,
      1,
      1,
      1,
      dark,
    );
    for (const s of [-1, 1]) {
      draw(cup, clay, x + 0.246 * s, base + 0.05, z + 0.109, 0.054, 0.097, 0.054, 0xfff5cf);
      round(x + 0.246 * s, base + 0.1, z + 0.109, 0.048, 0.003, 0x995021);
    }
  }
  function flowers(x, y, z) {
    shade(x, y, z, 0.66, 0.56);
    oval(x, y + 0.18, z, 0.149, 0.19, 0.149, 0x668bab);
    round(x, y + 0.32, z, 0.072, 0.184, 0xf4e3bc);
    round(x, y + 0.42, z, 0.085, 0.025, 0x355673);
    for (let i = 0; i < 6; i++) {
      const a = (random() - 0.5) * 1.5,
        b = random() * 0.4 + 0.42;
      draw(
        cylinder,
        clay,
        x - Math.sin(a) * b * 0.5,
        y + 0.38 + Math.cos(a) * b * 0.5,
        z,
        0.008,
        b,
        0.008,
        dark,
        0,
        0,
        a,
      );
      for (let j = 0; j < 8; j++) {
        const t = b * (0.5 + 0.5 * random());
        oval(
          x - Math.sin(a) * t + random() * 0.114 - 0.057,
          y + 0.38 + Math.cos(a) * t,
          z + random() * 0.16 - 0.08,
          0.042,
          0.036,
          0.04,
          pick([0xff8e9e, 0xffc6b2, 0xffdbd7, 0xe65a78]),
        );
      }
    }
  }
  function rug(x, z, w, d, color) {
    box(x, 0.013, z, w, 0.025, d, color);
    for (const side of [-1, 1]) {
      box(x + side * (w / 2 - 0.075), 0.027, z, 0.033, 0.004, d - 0.07, gold);
      box(x, 0.027, z + side * (d / 2 - 0.075), w - 0.07, 0.004, 0.033, gold);
    }
  }
  if (tea) {
    for (const side of [-1, 1]) {
      for (let j = 0; j < 2; j++) {
        const x = 2.19 * side,
          z = -0.82 - j * 3.25;
        rug(x, z, 2.45, 3.19, 0xc5a469);
        table(x, z, 1.63, 0.84, 0.52);
        teaSet(x, 0.52, z);
        for (const s of [-1, 1])
          for (const t of [-1, 1]) {
            const cx = x + s * 0.42,
              cz = z + t * 0.85;
            shade(cx, 0.028, cz, 0.99, 0.86);
            box(cx, 0.099, cz, 0.66, 0.13, 0.6, 0x296e65);
            box(cx, 0.115, cz, 0.664, 0.012, 0.604, 0xb2ba78);
          }
      }
    }
    table(0, -6.15, 5.25, 0.59, 0.65);
    flowers(-1.78, 0.65, -6.15);
    flowers(1.78, 0.65, -6.15);
    teaSet(0, 0.65, -6.15);
  } else if (books) {
    const colors = [0x2f4663, 0xa43935, 0x487b6e, 0x9d6f3b, 0x63415d];
    function stack(x, y, z, count) {
      shade(x, y, z, 0.65, 0.69);
      for (let n = 0; n < count; n++) {
        const angle = random() * 0.49 - 0.25,
          cover = pick(colors);
        box(x, y + 0.034, z, 0.27, 0.052, 0.34, 0xffe5ba, wood, angle);
        for (const h of [0.006, 0.062]) box(x, y + h, z, 0.29, 0.012, 0.36, cover, wood, angle);
        y += 0.068;
      }
    }
    rug(0, -2.8, 2.35, 6.28, 0x9c3546);
    for (const side of [-1, 1]) {
      const x = side * 2.22;
      block(x, -2.12, 0.72, 3.5);
      shade(x, 0, -2.12, 1.62, 5.3);
      box(x, 0.75, -2.12, 0.65, 1.5, 3.5, dark);
      for (const s of [-1, 1]) {
        orient(x + s * 0.333, -2.12, (s * pi) / 2);
        muralPanel(0, 0.765, 0, 3.45, 1.39, wall);
      }
      orient();
      box(x, 1.52, -2.12, 0.73, 0.087, 3.61, trim);
      for (let n = 0; n < 3; n++) stack(x, 1.565, -0.79 - n * 0.69, 2 + n);
      flowers(x, 1.565, -3.32);
    }
    table(0, -5.18, 2.93, 1.04, 0.87);
    for (let i = 0; i < 4; i++) stack(i * 0.34 - 0.98, 0.87, -5.14, 2 + Math.floor(random() * 6));
    teaSet(0.86, 0.87, -5.21);
    lamp(0.35, -5.2, 2.33, 0.23);
  } else {
    const z = -4.06,
      top = 1.01;
    table(0.52, z, 5.76, 0.91, top);
    box(0.52, 0.471, z, 5.64, 0.898, 0.8, lacquer);
    for (let i = 0; i < 7; i++) {
      const x = -1.88 + i * 0.8;
      box(x, 0.471, z + 0.404, 0.72, 0.74, 0.042, 0x693037);
      box(x, 0.471, z + 0.432, 0.678, 0.693, 0.024, lacquer);
      box(x, 0.71, z + 0.466, 0.145, 0.031, 0.051, gold, clay);
    }
    if (bakery) {
      for (let n = 0; n < 7; n++) {
        const x = -1.89 + n * 0.797,
          levels = [3, 1, 2, 1, 1, 2, 3][n];
        shade(x, top, z, 0.95, 0.94);
        for (let k = 0; k < levels; k++) {
          const y = top + 0.158 * k;
          round(x, y + 0.08, z, 0.335, 0.156, 0xe8a55a, wood);
          for (const h of [0.014, 0.147]) round(x, y + h, z, 0.341, 0.018, 0x9d512c, wood);
        }
        const y = top + levels * 0.158;
        round(x, y, z, 0.311, 0.008, 0x9b5d38);
        for (let j = 0; j < 7; j++) {
          const a = (pi * j) / 3,
            r = j === 6 ? 0 : 0.205;
          const bx = x + Math.sin(a) * r,
            bz = z + Math.cos(a) * r;
          oval(bx, y + 0.052, bz, 0.101, 0.088, 0.101, [0xffedbf, 0xe4a2ae, 0xbac477][n % 3]);
          oval(bx, y + 0.139, bz, 0.022, 0.008, 0.022, 0xde9856);
        }
        if (n % 2 === 0) mist(x, y + 0.14, z);
      }
      table(-2.64, -1.17, 1.16, 1.48, 0.91);
      flowers(-2.64, 0.91, -1.49);
      teaSet(-2.64, 0.91, -0.93);
      rug(0.15, -1.35, 1.73, 3.36, 0x9e2536);
    } else {
      for (let n = 0; n < 5; n++) {
        const x = -1.72 + n * 1.08;
        block(x, z + 0.87, 0.52, 0.52);
        shade(x, 0, z + 0.87, 0.97, 0.97);
        round(x, 0.06, z + 0.87, 0.251, 0.1, dark);
        round(x, 0.32, z + 0.87, 0.068, 0.59, trim);
        round(x, 0.604, z + 0.87, 0.27, 0.096, dark);
        round(x, 0.66, z + 0.87, 0.253, 0.069, lacquer);
        shade(x, top, z, 0.87, 0.66);
        box(x, top + 0.013, z, 0.76, 0.026, 0.52, dark);
        draw(cup, clay, x, top + 0.112, z, 0.201, 0.167, 0.201, 0xffebce);
        round(x, top + 0.165, z, 0.199, 0.023, 0x284b76);
        round(x, top + 0.197, z, 0.188, 0.004, 0xaf5324);
        oval(x + 0.051, top + 0.2, z, 0.065, 0.014, 0.068, 0xffecc5);
        oval(x + 0.051, top + 0.213, z, 0.035, 0.007, 0.036, 0xffad2c);
        for (let k = 0; k < 12; k++)
          oval(
            x - 0.08 + random() * 0.095,
            top + 0.205,
            z + random() * 0.145 - 0.07,
            0.014,
            0.009,
            0.017,
            0x7caa42,
          );
        for (const s of [-1, 1]) box(x + 0.275 + s * 0.014, top + 0.04, z, 0.011, 0.012, 0.37, gold);
        mist(x, top + 0.21, z);
      }
      table(2.7, -0.72, 1.34, 1.4, 0.78);
      teaSet(2.7, 0.78, -0.72);
    }
  }
  for (const { shape, material, items } of batches.values()) {
    const mesh = new T.InstancedMesh(shape, material, items.length);
    items.forEach(({ matrix, color }, i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, color);
    });
    mesh.computeBoundingSphere();
    scene.add(mesh);
  }
  function canWalk(x, z) {
    if (Math.abs(x) > 3.19 || z < rear + 0.46 || z > front - 0.26) return false;
    return !obstacles.some(
      (o) =>
        Math.hypot(Math.max(0, Math.abs(x - o.x) - o.w), Math.max(0, Math.abs(z - o.z) - o.d)) < 0.26,
    );
  }
  function tick(time) {
    for (const m of steam) {
      const t = (time * 0.62 + m.offset) % 1;
      m.sprite.position.set(
        m.x + Math.sin(t * 6 + m.offset * 8) * 0.08,
        m.y + t * 0.72,
        m.z + 0.034 * Math.cos(t * 5),
      );
      m.sprite.scale.set(0.14 + t * 0.28, 0.26 + t * 0.4, 1);
      m.sprite.material.opacity = 0.195 * Math.sin(t * pi);
    }
  }
  return {
    canWalk,
    tick,
    spawn: { x: 0, z: 0, angle: 0, tilt: 0.025 },
    exit: { x: 0, z: 1.8, width: 1.9 },
  };
}
