import * as T from 'three';
import { cast } from './cast.js';

const up = new T.Vector3(0, 1, 0);
const hitPoint = new T.Vector3();
export async function addPeople(place, kit) {
  const people = [];
  const shade = kit.painted(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, '#190818e0');
    g.addColorStop(0.44, '#1f0d2399');
    g.addColorStop(1, '#25112400');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
  const bubble = kit.painted(128, 112, (c) => {
    c.fillStyle = '#fff4d7';
    c.strokeStyle = '#492620';
    c.lineWidth = 5;
    c.beginPath();
    c.roundRect(7, 6, 114, 79, 38);
    c.fill();
    c.stroke();
    c.beginPath();
    c.moveTo(38, 80);
    c.lineTo(36, 103);
    c.lineTo(65, 81);
    c.fill();
    c.stroke();
    c.fillStyle = '#502926';
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.arc(39 + i * 25, 46, 7, 0, Math.PI * 2);
      c.fill();
    }
  });
  await Promise.all(
    Object.entries(cast)
      .filter(([, person]) => person.place === place.name)
      .map(async ([id, person]) => {
        const { x, z, height, width } = person;
        const map = await kit.loadTexture(id);
        const body = new T.Mesh(
          new T.PlaneGeometry((height * map.image.width) / map.image.height, height),
          new T.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.33, side: T.DoubleSide }),
        );
        body.position.set(x, height * 0.487 + 0.018, z);
        const shadow = new T.Mesh(
          new T.PlaneGeometry(width * 4, width * 2.12),
          new T.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false }),
        );
        shadow.position.set(x, 0.042, z);
        shadow.rotation.x = -Math.PI / 2;
        const speech = new T.Sprite(
          new T.SpriteMaterial({ map: bubble, transparent: true, depthWrite: false }),
        );
        speech.position.set(x, height + 0.27, z);
        speech.scale.set(0.255, 0.223, 1);
        speech.layers.set(2);
        place.scene.add(body, shadow, speech);
        people.push({ person, id, body, speech, map });
      }),
  );
  place.people = people;
  const original = place.canWalk;
  place.canWalk = (x, z) =>
    original(x, z) && people.every(({ person: p }) => Math.hypot(p.x - x, p.z - z) > p.width + 0.19);
}

export function faceCamera(place, camera, time) {
  for (const { person: p, body, speech } of place.people || []) {
    const x = camera.position.x - p.x,
      z = camera.position.z - p.z;
    body.rotation.y = Math.atan2(x, z);
    const d = Math.hypot(x, z);
    speech.visible = d < 6.5;
    speech.material.opacity = T.MathUtils.smoothstep(6.5 - d, 0, 1.25);
    speech.position.y = p.height + 0.24 + Math.sin(time * 2.1 + p.x) * 0.019;
  }
}

export function personAhead(place, origin, dir, byMouse = false) {
  let match = null,
    closest = byMouse ? 7.8 : 3.55;
  for (const actor of place.people || []) {
    const p = actor.person;
    hitPoint.set(p.x, 0, p.z).sub(origin);
    hitPoint.y = 0;
    const d = hitPoint.length();
    if (d > closest || d < 0.01) continue;
    const along = dir.dot(hitPoint) / d;
    if (along <= 0) continue;
    const y = origin.y + (dir.y * d) / along;
    const horizontal = Math.abs(hitPoint.cross(up).dot(dir) / along);
    if (byMouse) {
      if (horizontal > p.width + 0.11 || y < 0 || y > p.height + 0.42) continue;
    } else if (horizontal > Math.max(0.64, d * 0.3) || y < -0.5 || y > p.height + 1.1) continue;
    match = actor;
    closest = d;
  }
  return match;
}
