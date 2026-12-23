import * as T from 'three';
import { unit, cells, bathDoorZ, stops, createWorld, shopNames, doors } from './world.js';
import {
  street as outside,
  loadPlace,
  exitSpot,
  doorAhead,
  crossedDoor,
  bathDoor,
  labelFor,
} from './places.js';

import { addPeople, faceCamera, personAhead } from './people.js';
import { talk } from './conversation.js';

const el = (id) => document.getElementById(id);
const view = el('view'),
  street = el('street'),
  dialog = el('guide');
const state = { ...stops[0] };
let place = outside,
  entered = null,
  busy = false,
  action = null;
const actionLabel = el('action').querySelector('span');
const direction = new T.Vector3();
const keys = new Set();
const tapped = new Map();
let scrollMove = 0,
  scrollTurn = 0,
  forward = 0,
  lateral = 0,
  turn = 0;
let padX = 0,
  padY = 0,
  drag = null,
  target = null,
  steps = 0;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
let noticeTimer;
function notify(text) {
  el('notice').textContent = text;
  el('notice').classList.add('active');
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => el('notice').classList.remove('active'), 1700);
}
function stop() {
  keys.clear();
  tapped.clear();
  padX = padY = scrollMove = scrollTurn = forward = lateral = turn = 0;
  drag = target = null;
  el('knob').style.transform = '';
}
function travel(destination) {
  if (busy) return;
  stop();
  place = outside;
  entered = null;
  el('leave').hidden = true;
  Object.assign(state, destination);
  dialog.close();
  street.classList.toggle('exploring', destination !== stops[0]);
  if (destination !== stops[0]) notify(destination.name);
}
async function enter(door) {
  if (busy || !door) return;
  busy = true;
  stop();
  dialog.close();
  el('action').hidden = true;
  el('veil').classList.add('dark');
  try {
    const returning = door === 'outside';
    const [next] = await Promise.all([
      returning ? outside : loadPlace(door),
      new Promise((resolve) => setTimeout(resolve, reduced ? 0 : 175)),
    ]);
    const spawn = returning ? exitSpot(entered) : next.spawn;
    place = next;
    entered = returning ? null : door;
    Object.assign(state, spawn);
    el('leave').hidden = returning;
    street.classList.add('exploring');
    notify(returning ? 'Outside' : shopNames[door.name]);
  } catch (error) {
    console.error(error);
    if (place === outside) Object.assign(state, exitSpot(door));
    notify('The doorway could not load. Try again.');
  } finally {
    stop();
    busy = false;
    requestAnimationFrame(() => requestAnimationFrame(() => el('veil').classList.remove('dark')));
    view.focus({ preventScroll: true });
  }
}
function interact() {
  if (action?.person) {
    stop();
    street.classList.add('exploring');
    talk(action);
  } else if (action) enter(action);
}
el('action').onclick = interact;
el('leave').onclick = () => enter('outside');
function updateAction() {
  if (busy || dialog.open || el('conversation').open) return;
  camera.getWorldDirection(direction);
  const next =
    personAhead(place, camera.position, direction) || doorAhead(place, camera.position, direction);
  if (action !== next || el('action').hidden === !!next) {
    action = next;
    el('action').hidden = !action;
    if (action)
      actionLabel.textContent = action.person ? 'Talk to ' + action.person.name : labelFor(action);
  }
}
function drawMap() {
  const ctx = el('plan').getContext('2d');
  const u = 8.4;
  const a = (x) => 290 + x * u,
    b = (z) => 398 + z * u;
  ctx.clearRect(0, 0, 640, 640);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  function road(points, width, color) {
    ctx.beginPath();
    for (const [x, z] of points) ctx.lineTo(a(x * unit), b(z * unit));
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
  const paths = [
    [
      [0, -3.45],
      [0, 3.25],
    ],
    [
      [-2.15, 0],
      [3, 0],
      [3, -3],
      [0, -3],
    ],
  ];
  for (const [width, color] of [
    [49, '#907254'],
    [46, '#483e40'],
  ])
    paths.forEach((path) => road(path, width, color));
  road(
    [
      [0, -3.54],
      [0, bathDoorZ / unit],
    ],
    28,
    '#b34438',
  );
  for (const [x, z] of cells) {
    ctx.beginPath();
    ctx.arc(a(x * unit), b(z * unit), 3, 0, 2 * Math.PI);
    ctx.fillStyle = '#eab483';
    ctx.fill();
  }
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f4cb96';
  ctx.font = '28px Garamond,Georgia';
  ctx.textAlign = 'left';
  ctx.fillText('Bathhouse', a(0) + 38, b(bathDoorZ) + 7);
  const labels = [
    [0.2, 13.8],
    [-13, 0],
    [19.8, -6.6],
    [0, -28],
  ];
  labels.forEach(([x, z], i) => {
    ctx.save();
    ctx.translate(a(x), b(z));
    if (i === 0) ctx.translate(42, 0);
    else if (i === 1) ctx.translate(-58, 51);
    else if (i === 2) {
      ctx.translate(-45, 0);
      ctx.textAlign = 'right';
    } else ctx.translate(40, 0);
    ctx.fillStyle = '#fff0cd';
    ctx.fillText(stops[i].name, 0, 0);
    ctx.restore();
  });
  const marker = entered ? exitSpot(entered) : state;
  ctx.save();
  ctx.translate(a(marker.x), b(marker.z));
  ctx.rotate(-marker.angle);
  ctx.fillStyle = '#fff4d5';
  ctx.shadowColor = '#ffb537';
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.lineTo(-13, 13);
  ctx.lineTo(0, 8);
  ctx.lineTo(13, 13);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
function openPanel(map) {
  if (busy) return;
  if (dialog.open) {
    dialog.close();
    return;
  }
  stop();
  el('mapContent').hidden = !map;
  el('controls').hidden = map;
  if (map) drawMap();
  dialog.showModal();
}
function toggleFullscreen() {
  const task = document.fullscreenElement ? document.exitFullscreen() : street.requestFullscreen?.();
  task?.catch(() => notify('Fullscreen is unavailable here'));
}
document.addEventListener('fullscreenchange', () => {
  el('fullscreen').setAttribute('aria-pressed', !!document.fullscreenElement);
  el('fullscreen').ariaLabel = document.fullscreenElement ? 'Exit fullscreen' : 'Enter fullscreen';
});
if (!document.fullscreenEnabled) el('fullscreen').style.display = 'none';
el('fullscreen').onclick = toggleFullscreen;
el('help').onclick = () => openPanel(false);
el('map').onclick = () => openPanel(true);
el('audio').onclick = async () => {
  const sound = el('night');
  if (sound.paused) {
    sound.volume = 0.49;
    try {
      await sound.play();
    } catch {
      notify('Sound is unavailable');
      return;
    }
  } else sound.pause();
  el('audio').setAttribute('aria-pressed', !sound.paused);
  el('audio').ariaLabel = el('audio').title = sound.paused ? 'Turn sound on' : 'Turn sound off';
};
el('controls').querySelector('.reset').onclick = () => travel(stops[0]);
stops.forEach((s) => {
  const b = document.createElement('button');
  b.textContent = s.name;
  b.title = 'Go to ' + s.name;
  b.onclick = () => travel(s);
  el('stops').appendChild(b);
});
for (const door of [bathDoor, doors.find((d) => d.name === 'food' && d.cz > 4)]) {
  const button = document.createElement('button');
  button.textContent = shopNames[door.name];
  button.onclick = () => enter(door);
  el('stops').appendChild(button);
}
dialog.addEventListener('click', (e) => {
  if (e.target === dialog) {
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
      dialog.close();
  }
});
dialog.addEventListener('close', () => view.focus({ preventScroll: true }));
const walkingKeys = [
  'ArrowUp',
  'ArrowDown',
  'ArrowRight',
  'ArrowLeft',
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'PageUp',
  'PageDown',
  'ShiftLeft',
  'ShiftRight',
];
window.addEventListener('keydown', (e) => {
  if (busy || el('conversation').open || e.ctrlKey || e.metaKey || e.altKey) return;
  if (dialog.open) {
    if (e.code === 'KeyM' || e.key === '?') dialog.close();
    return;
  }
  if (walkingKeys.includes(e.code)) {
    e.preventDefault();
    if (!keys.has(e.code)) tapped.set(e.code, performance.now() + 80);
    keys.add(e.code);
    target = null;
    street.classList.add('exploring');
  } else if (!e.repeat) {
    if (e.code === 'KeyE') interact();
    if (e.code === 'KeyR') travel(stops[0]);
    if (e.code === 'KeyM') openPanel(true);
    if (e.code === 'KeyF') toggleFullscreen();
    if (e.code === 'KeyH') street.classList.toggle('hidden');
    if (e.key === '?') openPanel(false);
    if (e.key === 'Escape') {
      if (entered) enter('outside');
      else {
        street.classList.remove('hidden');
        street.classList.remove('exploring');
      }
    }
  }
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', stop);
let wasPlaying = false;
document.addEventListener('visibilitychange', () => {
  stop();
  if (document.hidden) {
    wasPlaying = !el('night').paused;
    el('night').pause();
  } else if (wasPlaying)
    el('night')
      .play()
      .catch(() => {});
});
const clamp = T.MathUtils.clamp;
view.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    if (dialog.open || busy || e.ctrlKey) return;
    street.classList.add('exploring');
    const d = e.deltaMode === 1 ? 20 : 1;
    scrollMove = clamp(scrollMove - e.deltaY * d * 0.01, -2.7, 2.7);
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY) * 0.35)
      scrollTurn = clamp(scrollTurn - e.deltaX * d * 0.003, -0.82, 0.82);
    target = null;
  },
  { passive: false },
);
const camera = new T.PerspectiveCamera(63, 1, 0.045, 185);
camera.layers.enable(1);
camera.layers.enable(2);
view.addEventListener('pointerdown', (e) => {
  if (drag || busy || e.button !== 0) return;
  view.setPointerCapture(e.pointerId);
  drag = {
    x: e.clientX,
    y: e.clientY,
    id: e.pointerId,
    angle: state.angle,
    tilt: state.tilt,
    moved: false,
  };
  target = null;
});
function ray(e) {
  return new T.Vector3((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2, 0.5)
    .unproject(camera)
    .sub(camera.position)
    .normalize();
}
view.addEventListener('pointermove', (e) => {
  if (!drag && e.pointerType === 'mouse') {
    const dir = ray(e);
    view.classList.toggle(
      'selectable',
      !!(personAhead(place, camera.position, dir, true) || doorAhead(place, camera.position, dir, 7.8)),
    );
  }
  if (drag?.id !== e.pointerId) return;
  const x = e.clientX - drag.x,
    y = e.clientY - drag.y;
  if (Math.hypot(x, y) < 4 && !drag.moved) return;
  drag.moved = true;
  street.classList.add('exploring');
  const scale = 2.51 / Math.max(500, Math.min(innerWidth, innerHeight * 1.4));
  state.angle = drag.angle + x * scale;
  state.tilt = clamp(drag.tilt + y * scale, -1.24, 1.42);
});
view.addEventListener('pointerup', (e) => {
  if (drag?.id !== e.pointerId) return;
  if (!drag.moved) {
    const dir = ray(e);
    const person = personAhead(place, camera.position, dir, true);
    if (person) {
      stop();
      street.classList.add('exploring');
      talk(person);
      return;
    }
    const door = doorAhead(place, camera.position, dir, 7.8);
    if (door) {
      enter(door);
      return;
    }
    if (dir.y < -0.07) {
      for (let s = 0.14; s < 22; s += 0.08) {
        const x = state.x + dir.x * s,
          z = state.z + dir.z * s;
        if (!place.canWalk(x, z)) break;
        target = { x, z };
        if (camera.position.y + s * dir.y <= place.elevation(z)) break;
      }
      if (target) street.classList.add('exploring');
    }
  }
  drag = null;
});
view.addEventListener('lostpointercapture', (e) => {
  if (drag?.id === e.pointerId) drag = null;
});
const pad = el('pad');
function thumb(e) {
  if (!pad.hasPointerCapture(e.pointerId)) return;
  const rect = pad.getBoundingClientRect();
  let x = e.clientX - rect.x - rect.width / 2,
    y = e.clientY - rect.y - rect.height / 2;
  const r = Math.max(37, Math.hypot(x, y));
  padX = x / r;
  padY = -y / r;
  el('knob').style.transform = 'translate(' + padX * 37 + 'px,' + -padY * 37 + 'px)';
}
pad.onpointerdown = (e) => {
  pad.setPointerCapture(e.pointerId);
  thumb(e);
  target = null;
  street.classList.add('exploring');
};
pad.onpointermove = thumb;
pad.onlostpointercapture = () => {
  padX = padY = 0;
  el('knob').style.transform = '';
};
const key = (...k) => (k.some((code) => keys.has(code) || tapped.get(code) > performance.now()) ? 1 : 0);
function update(dt) {
  const ease = 1 - Math.exp(-dt * 13);
  const walk = key('ArrowUp', 'KeyW') - key('ArrowDown', 'KeyS') + padY;
  const side = key('KeyD') - key('KeyA') + padX;
  const speed = (key('ShiftLeft', 'ShiftRight') ? 5.7 : 3.25) / Math.max(1, Math.hypot(walk, side));
  forward += (walk * speed - forward) * ease;
  lateral += (side * speed - lateral) * ease;
  turn += ((key('ArrowLeft') - key('ArrowRight')) * 1.68 - turn) * ease;
  state.angle += turn * dt + scrollTurn * ease;
  state.tilt = clamp(state.tilt + dt * (key('PageUp') - key('PageDown')), -1.24, 1.42);
  const sn = Math.sin(state.angle),
    cs = Math.cos(state.angle);
  const distance = dt * forward + scrollMove * ease;
  scrollMove *= 1 - ease;
  scrollTurn *= 1 - ease;
  let dx = cs * lateral * dt - sn * distance,
    dz = -cs * distance - sn * lateral * dt;
  if (target) {
    const x = target.x - state.x,
      z = target.z - state.z,
      d = Math.hypot(x, z);
    if (d < 0.08) target = null;
    else {
      const ratio = Math.min(1, (dt * 3.6) / d);
      dx = x * ratio;
      dz = z * ratio;
    }
  }
  const divisions = Math.ceil(Math.hypot(dx, dz) / 0.09);
  for (let i = 0; i < divisions; i++) {
    if (place.canWalk(state.x + dx / divisions, state.z)) state.x += dx / divisions;
    else target = null;
    if (place.canWalk(state.x, state.z + dz / divisions)) state.z += dz / divisions;
    else target = null;
  }
  steps += Math.hypot(dx, dz);
  if (divisions && !busy) {
    const door = crossedDoor(place, state);
    if (door) enter(door);
  }
  const bob = reduced
    ? 0
    : 0.019 * Math.sin(steps * 4.15) * Math.min(1, Math.hypot(dx, dz) / Math.max(0.004, dt) / 3);
  camera.position.set(state.x, 1.63 + place.elevation(state.z) + bob, state.z);
  camera.rotation.set(state.tilt, state.angle, 0, 'YXZ');
  camera.updateMatrixWorld();
}
async function start() {
  const renderer = new T.WebGLRenderer({
    canvas: view,
    antialias: true,
    powerPreference: 'high-performance',
    alpha: false,
  });
  const scene = new T.Scene();
  const reflection = new T.WebGLRenderTarget(640, 380);
  const mirror = new T.PerspectiveCamera();
  const world = await createWorld(scene, renderer, reflection);
  Object.assign(outside, world, { scene });
  await addPeople(outside, world.kit);
  let dirty = true;
  function resize() {
    const aspect = innerWidth / innerHeight;
    renderer.setPixelRatio(
      Math.min(devicePixelRatio, 1.65, Math.sqrt(2700000 / (innerWidth * innerHeight))),
    );
    renderer.setSize(innerWidth, innerHeight, false);
    reflection.setSize(
      Math.min(960, Math.round(innerWidth * 0.62)),
      Math.min(620, Math.round(innerHeight * 0.62)),
    );
    camera.aspect = aspect;
    camera.fov = clamp(61 / Math.pow(aspect / 1.6, 0.32), 56, 87);
    camera.updateProjectionMatrix();
    dirty = true;
  }
  window.addEventListener('resize', resize);
  resize();
  let last = performance.now(),
    time = 0,
    prev = '';
  function render(now) {
    const dt = clamp((now - last) / 1000, 0.001, 0.065);
    last = now;
    time += dt;
    if (!busy) update(dt);
    place.tick(time, camera, view.height);
    faceCamera(place, camera, time);
    updateAction();
    const position =
      place.name + [state.x, state.z, state.angle, state.tilt].map((v) => v.toFixed(4)).join();
    if ((dirty || prev !== position) && (place === outside || place.name === 'bath')) {
      mirror.copy(camera);
      mirror.layers.set(0);
      mirror.position.y *= -1;
      mirror.rotation.set(-state.tilt, state.angle, 0, 'YXZ');
      renderer.setRenderTarget(reflection);
      world.floor.visible = false;
      renderer.render(place.scene, mirror);
      renderer.setRenderTarget(null);
      world.floor.visible = true;
      dirty = false;
      prev = position;
    }
    renderer.render(place.scene, camera);
    requestAnimationFrame(render);
  }
  render(performance.now());
  el('loading').classList.add('ready');
  el('loading').setAttribute('aria-hidden', 'true');
  view.focus({ preventScroll: true });
}
start().catch((error) => {
  console.error(error);
  el('loadText').textContent = 'The street couldn’t load. Reload in a WebGL 2 browser.';
});
