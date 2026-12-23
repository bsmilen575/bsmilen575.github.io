import * as T from 'three';

export async function createBathhouse(scene, { textures, loadTexture, painted, reflection }) {
  const [dragon, shoji] = await Promise.all([loadTexture('bath-dragon'), loadTexture('bath-shoji')]);
  const pi = Math.PI,
    tau = pi * 2,
    both = [-1, 1];
  const spawn = { x: 0, z: 0, angle: 0, tilt: 0.06 };
  const exit = { x: 0, z: 1.8, width: 2.6 };
  const hallEnd = -18.2;
  const deckEnd = -27.6;
  const posts = [],
    obstacles = [];
  let seed = 38427;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  scene.background = new T.Color(0x122751);
  scene.fog = new T.FogExp2(0x925369, 0.0185);
  scene.add(new T.HemisphereLight(0xffe6c4, 0xf38b78, 1.85));
  const key = new T.DirectionalLight(0xffcd8d, 1.58);
  key.position.set(-6, 9, 4);
  scene.add(key);
  const moon = new T.DirectionalLight(0x91ceff, 1.13);
  moon.position.set(2, 4, -7);
  scene.add(moon);

  const plane = new T.PlaneGeometry();
  const cube = new T.BoxGeometry();
  const column = new T.CylinderGeometry(1, 1, 1, 20);
  const orb = new T.SphereGeometry(1, 12, 8);
  const flat = new T.MeshBasicMaterial();
  const matte = new T.MeshLambertMaterial();
  const woodgrain = painted(1024, 256, (ctx, w, h) => {
    ctx.fillStyle = '#fff0e4';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 580; i++) {
      const x = random() * w,
        y = random() * h;
      ctx.lineWidth = 0.35 + random() * 4;
      ctx.strokeStyle = 'rgba(65,15,28,' + (0.025 + random() * 0.16) + ')';
      ctx.beginPath();
      ctx.moveTo(x - 525, y);
      ctx.quadraticCurveTo(x, y - 7 + random() * 14, x + 505, y);
      ctx.stroke();
    }
  });
  const wood = new T.MeshLambertMaterial({ map: woodgrain });
  const red = 0xb92a23,
    scarlet = 0xd4442d,
    dark = 0x391825,
    gold = 0xf5b852,
    bronze = 0x925130;
  const bunches = new Map(),
    temp = new T.Object3D();
  let frame = new T.Matrix4();
  function at(x, z, angle = 0) {
    frame.makeRotationY(angle).setPosition(x, 0, z);
  }
  function shape(geo, mat, x, y, z, w, h, d, color, rx = 0, ry = 0, rz = 0) {
    const key = geo.id + '-' + mat.id;
    if (!bunches.has(key)) bunches.set(key, { geo, mat, items: [] });
    temp.position.set(x, y, z);
    temp.scale.set(w, h, d);
    temp.rotation.set(rx, ry, rz, 'YXZ');
    temp.updateMatrix();
    bunches.get(key).items.push([temp.matrix.clone().premultiply(frame), new T.Color(color)]);
  }
  function box(x, y, z, w, h, d, color, mat = wood, rx = 0, ry = 0, rz = 0) {
    shape(cube, mat, x, y, z, w, h, d, color, rx, ry, rz);
  }
  function cyl(x, y, z, r, h, color, mat = matte) {
    shape(column, mat, x, y, z, r, h, r, color);
  }
  function surface(mat, x, y, z, w, h, color = 0xffffff, angle = 0) {
    shape(plane, mat, x, y, z, w, h, 1, color, 0, angle);
  }
  function finish() {
    for (const { geo, mat, items } of bunches.values()) {
      const mesh = new T.InstancedMesh(geo, mat, items.length);
      items.forEach(([transform, tint], i) => {
        mesh.setMatrixAt(i, transform);
        mesh.setColorAt(i, tint);
      });
      mesh.computeBoundingSphere();
      scene.add(mesh);
    }
    bunches.clear();
  }

  // Lacquered plank floor. Shallow reflections follow the actual hall as the viewer moves.
  const planks = painted(1024, 1024, (c, w, h) => {
    c.fillStyle = '#341b21';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 16; i++) {
      const y = 64 * i;
      for (let j = -1; j < 2; j++) {
        const x = (i % 3) * 340 + j * 1024;
        c.fillStyle = ['#995136', '#a05639', '#854134', '#974528', '#8d432a'][Math.floor(random() * 5)];
        c.fillRect(x + 1, y + 1, 1022, 62);
        c.drawImage(woodgrain.image, x + 1, y + 1, 1022, 62);
        c.globalCompositeOperation = 'multiply';
        c.fillRect(x + 1, y + 1, 1022, 62);
        c.globalCompositeOperation = 'source-over';
        c.fillStyle = '#ffaf6644';
        c.fillRect(x + 2, y + 1, 1020, 2);
        c.fillStyle = '#32132166';
        c.fillRect(x + 4, y + 62, 1018, 1);
      }
    }
  });
  planks.wrapS = planks.wrapT = T.RepeatWrapping;
  const surfaceVertex = `
    varying vec4 clip;
    varying vec3 p;
    varying vec2 localUV;
    void main() {
      localUV=uv;
      p=(modelMatrix*vec4(position,1.)).xyz;
      clip=projectionMatrix*viewMatrix*vec4(p,1.);
      gl_Position=clip;
    }`;
  const floorMat = new T.ShaderMaterial({
    uniforms: { mirror: { value: reflection.texture }, grain: { value: planks } },
    vertexShader: surfaceVertex,
    fragmentShader: `
      varying vec4 clip;
      varying vec3 p;
      uniform sampler2D mirror,grain;
      void main() {
        vec3 boards=texture2D(grain,p.xz/4.6).rgb;
        vec2 coord=clip.xy/clip.w*.5+.5;
        vec2 uv=vec2(coord.x,1.-coord.y);
        uv.y+=.003*sin(p.z*19.)+.036*(boards.r-.18);
        vec3 r=texture2D(mirror,clamp(uv,.001,.999)).rgb;
        r+=texture2D(mirror,clamp(uv+vec2(.002,.009),.001,.999)).rgb;
        r+=texture2D(mirror,clamp(uv-vec2(.002,.011),.001,.999)).rgb;
        vec2 v=vec2(abs(p.x),p.z);
        float dist=length(p-cameraPosition);
        float side=abs(v.x-1.53);
        float entry=smoothstep(-15.,-13.7,v.y)*(1.-smoothstep(-3.,-1.7,v.y));
        float lamp=entry*exp(-1.5*length(vec2(side,mod(v.y+4.,3.5)-1.75)));
        float ao=1.-entry*.6*(1.-smoothstep(0.,.39,side));
        float fringe=exp(-abs(v.x-1.21)*90.)*entry;
        float outside=smoothstep(18.,22.,-v.y);
        vec3 tint=mix(vec3(.76,.61,.71),vec3(.29,.47,1.),outside);
        float border=smoothstep(0.,.85,11.4-v.x);
        vec3 col=boards*(tint+lamp*vec3(2.8,1.3,.16))*ao*(.54+.46*border);
        col+=r*(.014+.086*smoothstep(1.,12.,dist))*(.41+boards.r*2.);
        col+=vec3(.43,.22,.05)*fringe;
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  });
  const ground = new T.Mesh(new T.PlaneGeometry(22.9, 29.5), floorMat);
  ground.rotation.x = -pi / 2;
  ground.position.set(0, 0, -12.91);
  ground.layers.set(2);
  scene.add(ground);

  // Ink-blue mineral pools mirror the balconies and pick up gold light on the wave crests.
  const water = new T.ShaderMaterial({
    uniforms: { mirror: { value: reflection.texture }, t: { value: 0 } },
    vertexShader: surfaceVertex,
    fragmentShader: `
      varying vec4 clip;
      varying vec3 p;
      varying vec2 localUV;
      uniform sampler2D mirror;
      uniform float t;
      void main(){
        vec2 coord=clip.xy/clip.w*.5+.5;
        vec2 q=p.xz;
        float x=q.x+.12*sin(4.8*q.y+t),z=q.y+.14*sin(3.5*q.x-1.2*t);
        float a=sin(7.*x+5.*z+t*1.3)+sin(12.*z-2.*x-t*2.2)+.5*cos(21.*x+8.*z+t*1.4);
        float b=sin(10.*x-6.*z-t)+sin(8.*z+4.*x+t*1.6)+.33*sin(18.*z-t);
        vec2 uv=vec2(coord.x,1.-coord.y)+vec2(.006*a,.012*b+.006*a);
        vec3 r=texture2D(mirror,clamp(uv,.001,.999)).rgb;
        float caustic=pow(1.-abs(sin(6.*x+3.2*z+t*.71+1.5*cos(4.9*z-t*.6))),5.);
        float crest=smoothstep(1.86,2.61,b+.28*a);
        vec2 edge=min(localUV,1.-localUV);
        float shadow=smoothstep(0.,.085,min(edge.x,edge.y*1.68));
        vec3 lagoon=mix(vec3(.007,.102,.16),vec3(.028,.54,.55),.57+.19*sin(z*1.1+x*.6+t*.36)+.06*a);
        vec3 col=lagoon*(.55+.45*shadow)+r*vec3(.45,.40,.29);
        col+=vec3(.16,.43,.33)*caustic*.28+vec3(.49,.63,.48)*crest;
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  });
  const haze = [];
  const mistTex = painted(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, '#ffffffff');
    g.addColorStop(0.43, '#ffffff82');
    g.addColorStop(1, '#ffffff00');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
  const softShadow = new T.MeshBasicMaterial({
    map: mistTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.77,
  });
  function shade(x, z, w, d) {
    shape(plane, softShadow, x, 0.013, z, w, d, 1, 0x150e21, -pi / 2);
  }
  function pool(x, z, w, d) {
    const slab = new T.Mesh(new T.PlaneGeometry(w, d), water);
    slab.rotation.x = -pi / 2;
    slab.position.set(x, 0.065, z);
    slab.layers.set(2);
    scene.add(slab);
    obstacles.push([x, z, w / 2 + 0.43, d / 2 + 0.43]);
    for (const s of both) {
      for (const dir of [0, 1]) {
        const u = x + (dir ? (s * w) / 2 : 0),
          v = z + (dir ? 0 : (s * d) / 2);
        const len = dir ? d : w + 0.33;
        box(u, 0.082, v, dir ? 0.31 : len, 0.18, dir ? len : 0.31, 0x643129);
        box(u, 0.202, v, dir ? 0.33 : len, 0.084, dir ? len : 0.33, 0xe69e56);
        box(u, 0.25, v, dir ? 0.31 : len, 0.028, dir ? len : 0.31, 0xffcd84);
        const count = Math.ceil(len / 1.7);
        for (let j = 1; j < count; j++) {
          const position = len * (j / count - 0.5);
          box(
            u + (dir ? 0 : position),
            0.26,
            v + (dir ? position : 0),
            dir ? 0.314 : 0.038,
            0.015,
            dir ? 0.038 : 0.314,
            bronze,
          );
        }
      }
    }
    for (let i = 0; i < Math.round(w * d * 0.7); i++) {
      const sprite = new T.Sprite(
        new T.SpriteMaterial({ map: mistTex, transparent: true, depthWrite: false, color: 0xd2fff8 }),
      );
      sprite.layers.set(2);
      scene.add(sprite);
      haze.push({
        sprite,
        x: x + (random() - 0.5) * (w - 0.5),
        z: z + (random() - 0.5) * (d - 0.5),
        phase: random(),
        size: 0.8 + random(),
      });
    }
  }
  for (const s of both) pool(s * 4.28, -8.35, 5.17, 10.55);
  pool(5.75, -22.7, 6.2, 4.68);

  const paper = new T.MeshBasicMaterial({ map: shoji });
  const mural = new T.MeshBasicMaterial({ map: dragon });
  const leaf = new T.MeshBasicMaterial({ map: textures.azalea, side: T.DoubleSide, alphaTest: 0.43 });
  const greens = new T.MeshBasicMaterial({ map: textures.maple, side: T.DoubleSide, alphaTest: 0.38 });
  const lampShape = new T.LatheGeometry(
    [
      [0.48, -0.5],
      [0.72, -0.46],
      [0.93, -0.33],
      [1, -0.14],
      [1, 0.14],
      [0.93, 0.33],
      [0.72, 0.46],
      [0.48, 0.5],
    ].map((p) => new T.Vector2(...p)),
    24,
  );
  function lanternPaper(warm) {
    const map = painted(512, 256, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h);
      const colors = warm ? ['#b94219', '#ff9d3d', '#fff1a1'] : ['#7b0b23', '#ee271c', '#ff8046'];
      [0, 0.25, 0.5, 0.75, 1].forEach((t, i) => g.addColorStop(t, colors[2 - Math.abs(2 - i)]));
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 256; i += 11) {
        c.fillStyle = '#4a172253';
        c.fillRect(0, i, w, 1.4);
        c.fillStyle = '#ffd68f70';
        c.fillRect(0, i + 2, w, 1.3);
      }
      for (let x = 0; x < 512; x += 128) {
        c.strokeStyle = warm ? '#a63924' : '#fbb457';
        c.lineWidth = 3;
        c.beginPath();
        c.arc(x + 64, 128, 39, 0, tau);
        c.stroke();
        for (let j = 0; j < 8; j++) {
          const a = (j * pi) / 4;
          c.beginPath();
          c.ellipse(x + 64 + 16 * Math.sin(a), 128 + 16 * Math.cos(a), 8, 16, -a, 0, tau);
          c.stroke();
        }
      }
    });
    return new T.MeshBasicMaterial({ map });
  }
  const redLamp = lanternPaper(false),
    amberLamp = lanternPaper(true);
  const glowMat = new T.MeshBasicMaterial({
    map: mistTex,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    opacity: 0.36,
    side: T.DoubleSide,
  });
  function lantern(x, y, z, r, top, warm = false) {
    const h = 2.28 * r;
    cyl(x, (top + y + h / 2) / 2, z, 0.016, top - y - h / 2, dark);
    shape(lampShape, warm ? amberLamp : redLamp, x, y, z, r, h, r, 0xffffff, 0, 0.23);
    for (const s of both) {
      cyl(x, y + s * h * 0.51, z, r * 0.51, 0.19 * r, dark);
      cyl(x, y + s * h * 0.47, z, r * 0.59, 0.055 * r, gold);
    }
    cyl(x, y - h * 0.65, z, 0.055 * r, r * 0.5, gold);
    cyl(x, y - h * 0.78, z, 0.106 * r, 0.48 * r, red);
    surface(glowMat, x, y, z + r * 1.03, r * 5.7, r * 5.7, warm ? 0xff9a43 : 0xe83418);
  }
  function torch(x, z, scale = 1) {
    shade(x, z, scale * 1.8, scale * 1.8);
    box(x, 0.15 * scale, z, 0.52 * scale, 0.3 * scale, 0.52 * scale, 0x55212b);
    box(x, 0.64 * scale, z, 0.39 * scale, 0.76 * scale, 0.39 * scale, 0xffd782, flat);
    for (const a of both)
      for (const b of both)
        box(
          x + 0.207 * a * scale,
          0.64 * scale,
          z + 0.207 * b * scale,
          0.042 * scale,
          0.78 * scale,
          0.042 * scale,
          dark,
        );
    for (const h of [0.28, 0.44, 0.88, 1.01])
      box(x, h * scale, z, 0.44 * scale, 0.034 * scale, 0.44 * scale, bronze);
    box(x, 1.06 * scale, z, 0.58 * scale, 0.097 * scale, 0.58 * scale, dark);
    box(x, 1.13 * scale, z, 0.4 * scale, 0.05 * scale, 0.4 * scale, bronze);
    shape(orb, matte, x, 1.21 * scale, z, 0.061 * scale, 0.09 * scale, 0.061 * scale, gold);
    surface(glowMat, x, 0.68 * scale, z + 0.24 * scale, 1.62 * scale, 1.75 * scale, 0xff8b39);
  }
  function planter(x, z, r) {
    shade(x, z, r * 4.1, r * 3.9);
    cyl(x, 0.6 * r, z, r, 1.2 * r, 0x2d5964);
    for (const h of [0.15, 1, 1.2]) cyl(x, h * r, z, r * 1.05, 0.09 * r, gold);
    for (let i = 0; i < 3; i++) surface(leaf, x, 2.43 * r, z, 3.8 * r, 3.7 * r, 0xffe9ca, (i * pi) / 3);
    posts.push([x, z, r + 0.32]);
  }
  function balustrade(x, y, z, len) {
    for (const [height, width, depth, tint] of [
      [0, 0.18, 0.22, red],
      [0.21, 0.08, 0.1, scarlet],
      [0.81, 0.15, 0.17, scarlet],
      [0.91, 0.045, 0.2, gold],
    ])
      box(x, y + height, z, len, width, depth, tint);
    const n = Math.round(len / 0.23);
    for (let i = 0; i <= n; i++) {
      const a = x + len * (i / n - 0.5);
      if (i % 5 === 0) {
        box(a, y + 0.48, z, 0.123, 1.06, 0.122, scarlet);
        box(a, y + 1.02, z, 0.159, 0.07, 0.15, bronze);
        shape(orb, matte, a, y + 1.12, z, 0.071, 0.12, 0.071, gold);
      } else box(a, y + 0.46, z, 0.055, 0.68, 0.055, red);
    }
  }
  function pillar(x, z, height, r = 0.29) {
    posts.push([x, z, r + 0.35]);
    shade(x, z, 2.9, 2.9);
    cyl(x, height / 2, z, r, height, red);
    for (const [y, width, factor, tint] of [
      [0.12, 0.24, 1.37, dark],
      [0.26, 0.06, 1.35, gold],
      [0.45, 0.36, 1.18, 0x312335],
      [0.65, 0.046, 1.22, gold],
      [0.73, 0.062, 1.08, bronze],
    ])
      cyl(x, y, z, r * factor, width, tint);
    for (const level of [3.55, 6.85, 10.15]) {
      if (level > height + 0.1) continue;
      cyl(x, level - 0.69, z, r * 1.14, 0.08, gold);
      cyl(x, level - 0.57, z, r * 1.21, 0.145, bronze);
      box(x, level - 0.42, z, 0.76, 0.22, 0.76, scarlet);
      box(x, level - 0.29, z, 0.84, 0.051, 0.85, gold);
      for (const s of both) {
        box(x + s * 0.46, level - 0.21, z, 0.23, 0.46, 0.38, red, wood, 0, 0, -s * 0.84);
        box(x, level - 0.21, z + s * 0.46, 0.38, 0.46, 0.23, red, wood, s * 0.84);
      }
      box(x, level - 0.09, z, 1.39, 0.18, 0.89, scarlet);
      box(x, level + 0.03, z, 1.54, 0.065, 0.97, bronze);
    }
  }
  // Recessed galleries run around the three-story atrium.
  for (const side of both) {
    at(side * 11.4, -8.2, (-side * pi) / 2);
    box(0, 5.35, -0.12, 20.2, 10.75, 0.22, dark);
    for (let row = 0; row < 3; row++) {
      const y = row * 3.3;
      for (let j = 0; j < 4; j++) {
        const x = (j - 1.5) * 5;
        surface(paper, x, y + 1.75, 0.025, 5.05, 3.37, [0xdbac8f, 0xffe0b5, 0xb97866][row]);
        box(x - 2.5, y + 1.74, 0.14, 0.19, 3.42, 0.23, red);
        if (row > 0) {
          balustrade(x, y + 0.25, 3.49, 5);
          for (const offset of [-1.17, 1.17])
            lantern(x + offset, y + 1.94, 3.76, 0.29, y + 3.46, row === 2);
        }
      }
      const level = y + 3.5;
      box(0, level, 1.78, 20.12, 0.21, 3.73, dark);
      box(0, level, 3.67, 20.12, 0.32, 0.23, red);
      box(0, level - 0.133, 3.8, 20.1, 0.061, 0.051, gold);
      for (let i = 0; i < 40; i++) box(-9.75 + i * 0.5, level - 0.19, 1.92, 0.109, 0.135, 3.68, bronze);
    }
    at(0, 0);
    for (let i = 0; i <= 4; i++) pillar(side * 7.89, 1.8 - i * 5, 10.25);
    for (const z of [-3.2, -8.2, -13.2]) {
      planter(side * 10.72, z, 0.42);
      torch(side * 1.73, z, 0.88);
    }
    for (const z of [-5.7, -10.7, -15.7, -0.7]) {
      lantern(side * 9.06, 2.51, z, 0.336, 3.44, true);
      lantern(side * 7.27, 2.53, z, 0.367, 3.46);
    }
  }
  // Front and back partitions. The broad center openings lead outside.
  function partition(back) {
    const gap = back ? 2.28 : 1.48;
    at(0, back ? hallEnd : 1.8, back ? 0 : pi);
    for (const s of both) {
      const len = 11.41 - gap,
        center = (11.41 + gap) * 0.5 * s;
      box(center, 1.72, -0.14, len, 3.48, 0.26, dark);
      for (let i = 0; i < 2; i++) {
        const x = center + (i - 0.5) * len * 0.5;
        surface(paper, x, 1.73, 0.021, len * 0.5, 3.4, 0xe9b894);
        if (back) surface(paper, x, 1.73, -0.286, len * 0.5, 3.4, 0xb47e78, pi);
      }
      box(s * gap, 1.74, 0.13, 0.31, 3.5, 0.49, red);
      box(s * (gap - 0.17), 1.75, 0.12, 0.037, 3.5, 0.37, gold);
      for (const y of [0.23, 2.85, 3.19]) box(s * gap, y, 0.13, 0.36, 0.119, 0.54, bronze);
      lantern(s * (gap + 0.91), 2.14, 0.7, 0.385, 3.36, true);
    }
    box(0, 6.99, -0.16, 22.82, 7.12, 0.35, dark);
    box(0, 3.41, 0.23, 22.83, 0.33, 0.74, red);
    box(0, 3.25, 0.61, 22.83, 0.049, 0.062, gold);
    for (const s of both) {
      for (let i = 0; i < 2; i++) {
        const y = 3.62 + i * 3.26;
        surface(paper, s * 8.69, y + 1.58, 0.04, 5.49, 3.15, i ? 0xd89a76 : 0xe9ba9a);
        balustrade(s * 8.69, y, 0.97, 5.49);
        box(s * 8.69, y - 0.07, 0.46, 5.54, 0.17, 1.17, scarlet);
        lantern(s * 6.8, y + 1.84, 1.06, 0.31, y + 3.07);
      }
    }
    if (back) {
      surface(mural, 0, 6.64, 0.113, 11.66, 5.83);
      for (const s of both) {
        box(0, 6.64 + s * 2.98, 0.19, 11.96, 0.13, 0.16, gold);
        box(s * 5.91, 6.64, 0.19, 0.13, 6.01, 0.16, gold);
        box(s * 6.05, 6.64, 0.18, 0.14, 6.34, 0.24, red);
      }
    } else {
      for (const s of both)
        for (let i = 0; i < 2; i++) surface(paper, s * 3.03, 5.2 + i * 3.26, 0.062, 6.1, 3.26, 0xc88665);
      for (let i = 0; i < 2; i++) {
        balustrade(0, 3.62 + i * 3.26, 0.98, 11.98);
        box(0, 3.55 + i * 3.26, 0.45, 12, 0.18, 1.17, red);
      }
    }
  }
  partition(true);
  partition(false);
  at(0, 0);
  // A coffered cedar ceiling and suspended tier of pendant lights.
  box(0, 10.51, -8.2, 22.9, 0.3, 20.3, 0x49202a);
  for (let i = 0; i <= 10; i++) {
    const x = (i - 5) * 1.55,
      z = 1.8 - i * 2;
    box(x, 10.26, -8.2, 0.2, 0.19, 20.3, red);
    box(x, 10.15, -8.2, 0.037, 0.036, 20.3, gold);
    box(0, 10.23, z, 15.94, 0.23, 0.2, scarlet);
    box(0, 10.102, z, 15.94, 0.037, 0.04, bronze);
  }
  for (const s of both)
    for (const z of [-3.24, -8.2, -13.21]) {
      const x = 4.77 * s;
      lantern(x, 4.22, z, 0.57, 10.13);
      lantern(x - 0.96 * s, 5.33, z - 0.31, 0.311, 10.14, true);
      lantern(x + 0.91 * s, 5.58, z + 0.13, 0.356, 10.14, true);
      cyl(x, 5.98, z, 0.081, 0.27, gold);
    }
  for (const z of [-3.2, -8.2, -13.2]) {
    box(0, 9.97, z, 15.89, 0.39, 0.32, red);
    box(0, 9.75, z, 15.89, 0.06, 0.36, gold);
  }
  lantern(0, 7.39, -8.2, 0.924, 9.78, true);
  for (let i = 0; i < 8; i++) {
    const a = (tau * i) / 8;
    lantern(1.6 * Math.sin(a), 7.23 + 0.38 * Math.cos(2 * a), -8.2 + 1.6 * Math.cos(a), 0.328, 10.24);
  }

  function noren(back) {
    const width = back ? 4.29 : 2.77;
    const map = painted(1024, 256, (c, w, h) => {
      c.fillStyle = back ? '#174855' : '#87212b';
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < w; i++) {
        const a = 0.078 + 0.068 * Math.sin(i * 0.05) + random() * 0.063;
        c.fillStyle = 'rgba(8,0,34,' + a + ')';
        c.fillRect(i, 0, 1, h);
      }
      c.fillStyle = '#ebbe76';
      for (const y of [16, 22, 229, 235]) c.fillRect(0, y, w, 3);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = '148px Brush,serif';
      const label = back ? '湯' : '出口';
      [...label].forEach((char, i) => c.fillText(char, w / 2 + (i - (label.length - 1) / 2) * 154, 130));
      c.strokeStyle = '#efbe75';
      c.lineWidth = 5;
      for (const x of [141, 883]) {
        c.beginPath();
        c.arc(x, 128, 62, 0, tau);
        c.stroke();
        for (let j = 0; j < 8; j++) {
          const a = (j * pi) / 4;
          c.beginPath();
          c.ellipse(x + 26 * Math.sin(a), 128 + 26 * Math.cos(a), 13, 25, -a, 0, tau);
          c.stroke();
        }
      }
      for (const x of [284, 740]) {
        c.clearRect(x, 33, 5, 224);
      }
    });
    const mat = new T.MeshBasicMaterial({ map, side: T.DoubleSide, alphaTest: 0.35 });
    at(0, back ? hallEnd : 1.8, back ? 0 : pi);
    box(0, 3.11, 0.22, width + 0.58, 0.068, 0.068, gold);
    surface(mat, 0, 2.74, 0.25, width, 0.84);
    at(0, 0);
  }
  noren(true);
  noren(false);
  for (const s of both) {
    planter(s * 3.88, hallEnd + 0.83, 0.52);
    planter(s * 3.64, 0.93, 0.48);
    torch(s * 1.82, -0.19, 1.04);
    posts.push([s * 1.82, -0.19, 0.51]);
  }
  // A second, open-air room overlooking the town through a ring of maples.
  // Project the painted panorama onto a complete dome. Fade the poles into
  // midnight blue and use moonless parts of the painting for the side views.
  const vista = new T.ShaderMaterial({
    side: T.BackSide,
    uniforms: { panorama: { value: textures.sky } },
    vertexShader: `
      varying vec3 direction;
      void main(){
        direction=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform sampler2D panorama;
      varying vec3 direction;
      void main() {
        vec3 d=normalize(direction);
        float angle=atan(d.x,-d.z);
        float u=.9+angle*.393;
        float v=.345+asin(d.y)*1.124;
        if(u>1.)u=1.-(u-1.)*1.1763;
        u=abs(u);
        vec3 sky=texture2D(panorama,vec2(u,clamp(v,.001,.999))).rgb;
        if(angle>.34 && angle<.66 && v>.76){
          vec3 clearSky=texture2D(panorama,vec2(u-.23,clamp(v,.001,.999))).rgb;
          float mask=smoothstep(.34,.424,angle)*(1.-smoothstep(.52,.66,angle));
          sky=mix(sky,clearSky,mask*smoothstep(.76,.818,v));
        }
        sky=mix(sky,vec3(.002,.006,.046),smoothstep(.935,1.03,v));
        sky=mix(vec3(.003,.006,.024),sky,smoothstep(-.05,.16,v));
        gl_FragColor=vec4(sky,1.);
        #include <colorspace_fragment>
      }`,
  });
  const segment = new T.SphereGeometry(53, 64, 36);
  const sky = new T.Mesh(segment, vista);
  sky.position.set(0, 1.63, -12);
  scene.add(sky);
  for (const s of both) {
    surface(greens, 6.85 * s, 2.25, -31.45, 13.2, 8.8, 0xd2becf, -s * 0.41);
    surface(greens, 12.28 * s, 2.52, -23.21, 14.4, 9.6, 0xffd6c4, (-s * pi) / 2);
    surface(greens, 5.28 * s, 2.51, 8.6, 13.5, 9, 0xc8cedf, -s * 0.64);
    surface(greens, 10.11 * s, 2.93, -34.22, 17.4, 11.6, 0x8eacd2, -s * 0.23);
    at(11.32 * s, -22.9, (-s * pi) / 2);
    balustrade(0, 0.02, 0, 9.4);
    at(0, 0);
    for (const z of [-19.14, -26.84]) {
      planter(s * 10.29, z, 0.51);
      torch(s * 8.76, z, 0.92);
      posts.push([s * 8.76, z, 0.53]);
    }
  }
  at(0, deckEnd);
  balustrade(0, 0.02, 0, 22.76);
  at(0, 0);
  box(0, 3.93, -19.43, 22.94, 0.28, 2.8, 0x502333);
  box(0, 3.73, -20.84, 22.97, 0.22, 0.19, red);
  box(0, 3.58, -20.84, 22.97, 0.045, 0.19, gold);
  for (let i = -5; i <= 5; i++) {
    const x = i * 2.05;
    lantern(x, 2.77, -20.73, 0.283, 3.59, i % 2 === 0);
    if (i % 2 !== 0) pillar(x, -20.32, 3.81, 0.161);
  }
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 4.34;
    torch(x, deckEnd + 0.33, 0.84);
    posts.push([x, deckEnd + 0.33, 0.55]);
    if (i === 2 || i === 3) planter(x * 0.7, deckEnd + 0.49, 0.32);
  }
  // Low tea tables, zabuton, porcelain cups and folded towels along the bathing deck.
  function teaTable(x, z) {
    obstacles.push([x, z, 1.66, 1.33]);
    shade(x, z, 4.3, 3.25);
    box(x, 0.42, z, 2.67, 0.126, 1.21, 0x9c4931);
    box(x, 0.36, z, 2.69, 0.041, 1.23, bronze);
    for (const a of both)
      for (const b of both) {
        box(x + 1.11 * a, 0.173, z + 0.44 * b, 0.13, 0.36, 0.13, dark);
        const cx = x + 0.68 * a,
          cz = z + 0.35 * b;
        cyl(cx, 0.498, cz, 0.143, 0.026, 0x202735);
        cyl(cx, 0.558, cz, 0.087, 0.125, 0x9cbcc5);
        cyl(cx, 0.624, cz, 0.071, 0.012, 0x593025);
        box(cx, 0.122, z + 1.08 * b, 0.83, 0.17, 0.69, 0x243d50);
        box(cx, 0.131, z + 1.08 * b, 0.85, 0.028, 0.71, bronze);
      }
    shape(orb, matte, x, 0.668, z, 0.271, 0.21, 0.228, 0x294453);
    cyl(x, 0.827, z, 0.183, 0.059, 0x486777);
    cyl(x, 0.877, z, 0.071, 0.058, bronze);
    shape(column, matte, x + 0.26, 0.72, z, 0.065, 0.24, 0.065, 0x294453, 0, 0, -1.01);
    const handle = new T.TorusGeometry(0.132, 0.032, 8, 16);
    shape(handle, matte, x - 0.246, 0.693, z, 1, 1, 1, 0x364559);
  }
  teaTable(-5.4, -23.54);
  teaTable(-8.97, -23.54);
  for (const s of both)
    for (const z of [-4.88, -11.89]) {
      const x = s * 9.79;
      obstacles.push([x, z, 0.77, 1.5]);
      shade(x, z, 2.16, 3.44);
      box(x, 0.394, z, 0.76, 0.128, 2.39, 0xcc7640);
      for (const a of both) box(x, 0.175, z + a * 0.92, 0.63, 0.35, 0.15, bronze);
      for (let i = 0; i < 3; i++)
        box(x, 0.51 + i * 0.097, z - 0.58, 0.56, 0.09, 0.5, 0xffe5bf, matte, 0, i * 0.044);
      cyl(x, 0.676, z + 0.47, 0.28, 0.426, 0xd68c4a);
      for (const h of [0.55, 0.8]) cyl(x, h, z + 0.47, 0.285, 0.033, 0x60382d);
      cyl(x, 0.895, z + 0.47, 0.241, 0.01, 0x5f4443);
    }
  finish();

  function canWalk(x, z) {
    if (Math.abs(x) > 10.96 || z > 1.64 || z < deckEnd + 0.48) return false;
    if (z > 1.08 && Math.abs(x) > 1.23) return false;
    if (Math.abs(z - hallEnd) < 0.66 && Math.abs(x) > 1.86) return false;
    for (const [px, pz, w, d] of obstacles)
      if (Math.abs(x - px) < w && Math.abs(z - pz) < d) return false;
    for (const [px, pz, r] of posts) if ((x - px) ** 2 + (z - pz) ** 2 < r * r) return false;
    return true;
  }
  function tick(time, camera) {
    water.uniforms.t.value = time;
    sky.position.x = camera.position.x;
    sky.position.z = camera.position.z;
    for (const { sprite, x, z, phase, size } of haze) {
      const f = (time * 0.152 + phase) % 1;
      sprite.position.set(
        x + Math.sin(phase * 21 + time * 0.69) * f * 0.47,
        0.13 + f * 1.83,
        z + Math.sin(time * 0.56 + phase * 26) * 0.21,
      );
      sprite.scale.set(size * (1.24 + f), size * (0.56 + 1.28 * f), 1);
      sprite.material.opacity = 0.128 * Math.sin(pi * f);
    }
  }
  return { canWalk, tick, spawn, exit };
}
