import * as T from 'three';
import { addPeople } from './people.js';
import { doors, shopNames, canWalk, elevation, bathDoorZ } from './world.js';
import { createBathhouse } from './bathhouse.js';
import { createShop } from './shops.js';

export const street = { name: 'street', canWalk, elevation };
export const bathDoor = doors.find((d) => d.name === 'bath');
const caches = new Map();

export async function loadPlace(door) {
  if (caches.has(door.name)) return caches.get(door.name);
  const scene = new T.Scene();
  const room =
    door.name === 'bath'
      ? await createBathhouse(scene, street.kit)
      : await createShop(scene, street.kit, door.name);
  const result = { ...room, scene, name: door.name, elevation: () => 0 };
  await addPeople(result, street.kit);
  caches.set(door.name, result);
  return result;
}

export function exitSpot(door) {
  const { dx, dz, cx, cz, offset, angle } = door;
  // Keep the player's shoulders clear of the adjacent facade at a corner.
  for (const f of [1, 0.77, 0.5, 0]) {
    const x = cx - dz * offset * f - dx * 2.04,
      z = cz + dx * offset * f - dz * 2.04;
    if (canWalk(x, z)) return { x, z, angle: angle + Math.PI, tilt: 0.018 };
  }
  throw new Error('Blocked return to street');
}
export function crossedDoor(place, state) {
  if (place !== street) {
    const { x, z, width } = place.exit;
    if (state.z >= z - 0.46 && Math.abs(state.x - x) < width * 0.5) return 'outside';
    return null;
  }
  for (const door of doors) {
    const { x, z, dx, dz } = door;
    const normal = (x - state.x) * dx + (z - state.z) * dz;
    const along = (x - state.x) * dz - (z - state.z) * dx;
    if (normal > 0.01 && normal < 0.73 && Math.abs(along) < (door.name === 'bath' ? 1.15 : 0.68))
      return door;
  }
  return null;
}

// Hit test the facade from the pedestrian side. Only the closest visible storefront can be selected.
export function doorAhead(place, position, dir, range = 5.1) {
  if (place !== street) {
    const { x, z, width } = place.exit;
    if (dir.z < 0.2) return null;
    const d = (z - position.z) / dir.z;
    const y = position.y + dir.y * d;
    return d < range && Math.abs(position.x + dir.x * d - x) < width * 0.6 && y > -0.3 && y < 3.2
      ? 'outside'
      : null;
  }
  let choice = null;
  for (const door of doors) {
    const { cx, cz, dx, dz } = door;
    const aim = dir.x * dx + dir.z * dz;
    if (aim < 0.22) continue;
    const d = ((cx - position.x) * dx + (cz - position.z) * dz) / aim;
    if (d < 0 || d >= range) continue;
    const a = (position.x + d * dir.x - cx) * dz - (position.z + d * dir.z - cz) * dx;
    const y = position.y + dir.y * d;
    const bath = door.name === 'bath';
    if (Math.abs(a) > (bath ? 1.76 : 3.3) || y < -0.15 || y > (bath ? 4.7 : 3.38)) continue;
    if (bath && position.z > bathDoorZ + 9) continue;
    choice = door;
    range = d;
  }
  return choice;
}
export function labelFor(door) {
  if (door === 'outside') return 'Go outside';
  return 'Enter ' + shopNames[door.name];
}
