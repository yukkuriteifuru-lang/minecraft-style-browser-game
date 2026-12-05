import * as THREE from 'three';
import './style.css';

const canvas = document.querySelector('#game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87b9df);
scene.fog = new THREE.FogExp2(0x87b9df, 0.018);

const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.1, 250);

const hemi = new THREE.HemisphereLight(0xc9e3ff, 0x4d5935, 1.8);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff3d1, 2.8);
sun.position.set(-35, 55, 25);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -35;
sun.shadow.camera.right = 35;
sun.shadow.camera.top = 35;
sun.shadow.camera.bottom = -35;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 130;
scene.add(sun);

const colors = [0x72a84a, 0x90704e, 0x777d7c, 0xb9a16a, 0x8a6849];
const materials = colors.map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.82, metalness: 0 }));
const selectedMaterials = [...materials];
const blockGeometry = new THREE.BoxGeometry(1, 1, 1);
const blocks = new Map();

function key(x, y, z) { return `${x},${y},${z}`; }
function heightAt(x, z) {
  return Math.floor(3 + Math.sin(x * 0.22) * 1.2 + Math.cos(z * 0.18) * 1.1 + Math.sin((x + z) * 0.11));
}

for (let x = -24; x <= 24; x++) {
  for (let z = -24; z <= 24; z++) {
    const h = heightAt(x, z);
    for (let y = -2; y <= h; y++) {
      let type = 1;
      if (y === h) type = 0;
      else if (y >= h - 2) type = 3;
      else type = 2;
      addBlock(x, y, z, type, false);
    }
  }
}

function addBlock(x, y, z, type, addToScene = true) {
  const k = key(x, y, z);
  if (blocks.has(k)) return;
  const mesh = new THREE.Mesh(blockGeometry, selectedMaterials[type]);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.blockType = type;
  mesh.userData.grid = [x, y, z];
  blocks.set(k, mesh);
  if (addToScene) scene.add(mesh);
}

// Placeholder for initial terrain meshes: addBlock currently adds after initialization too.
blocks.clear();

for (let x = -24; x <= 24; x++) {
  for (let z = -24; z <= 24; z++) {
    const h = heightAt(x, z);
    for (let y = -2; y <= h; y++) {
      let type = 1;
      if (y === h) type = 0;
      else if (y >= h - 2) type = 3;
      else type = 2;
      addBlock(x, y, z, type, true);
    }
  }
}

// Simple distant clouds
const cloudMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.72 });
for (let i = 0; i < 18; i++) {
  const cloud = new THREE.Mesh(new THREE.BoxGeometry(8 + Math.random() * 8, 0.7, 3 + Math.random() * 3), cloudMaterial);
  cloud.position.set(-55 + Math.random() * 110, 20 + Math.random() * 7, -55 + Math.random() * 110);
  scene.add(cloud);
}

// Sun disc
const sunDisc = new THREE.Mesh(new THREE.SphereGeometry(3, 24, 24), new THREE.MeshBasicMaterial({ color: 0xfff1b8 }));
sunDisc.position.set(-70, 70, -40);
scene.add(sunDisc);

const player = { position: new THREE.Vector3(0, heightAt(0, 0) + 3, 8), velocity: new THREE.Vector3(), yaw: 0, pitch: 0, grounded: false };
camera.position.copy(player.position);

const keys = new Set();
let locked = false;
addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (/^Digit[1-5]$/.test(e.code)) selectedSlot = Number(e.code.slice(-1)) - 1;
  if (e.code === 'KeyR') player.position.set(0, heightAt(0, 0) + 3, 8);
});
addEventListener('keyup', (e) => keys.delete(e.code));

canvas.addEventListener('click', () => canvas.requestPointerLock());
document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === canvas;
  document.querySelector('#hint').classList.toggle('hidden', locked);
});

document.addEventListener('mousemove', (e) => {
  if (!locked) return;
  player.yaw -= e.movementX * 0.0022;
  player.pitch -= e.movementY * 0.0022;
  player.pitch = Math.max(-Math.PI / 2 + 0.05, Math.min(Math.PI / 2 - 0.05, player.pitch));
});

const raycaster = new THREE.Raycaster();
const center = new THREE.Vector2(0, 0);

canvas.addEventListener('contextmenu', (e) => e.preventEvent?.());
canvas.addEventListener('mousedown', (e) => {
  if (!locked) return;
  raycaster.setFromCamera(center, camera);
  raycaster.far = 7;
  const hits = raycaster.intersectObjects([...blocks.values()], false);
  if (!hits.length) return;
  const mesh = hits[0].object;
  if (e.button === 0) {
    const [x, y, z] = mesh.userData.grid;
    if (y > -2) {
      scene.remove(mesh);
      blocks.delete(key(x, y, z));
    }
  } else if (e.button === 2) {
    const normal = hits[0].face.normal;
    const [x, y, z] = mesh.userData.grid;
    const px = x + Math.round(normal.x);
    const py = y + Math.round(normal.y);
    const pz = z + Math.round(normal.z);
    if (!blocks.has(key(px, py, pz))) addBlock(px, py, pz, selectedSlot);
  }
});
addEventListener('contextmenu', (e) => e.preventDefault());

const slotNames = ['草', '土', '石', '砂', '木材'];
let selectedSlot = 0;
const hotbar = document.querySelector('#hotbar');
function renderHotbar() {
  hotbar.innerHTML = '';
  slotNames.forEach((name, i) => {
    const slot = document.createElement('div');
    slot.className = 'slot' + (i === selectedSlot ? ' active' : '');
    slot.innerHTML = `<span>${i + 1}</span>${name}`;
    hotbar.appendChild(slot);
  });
}
renderHotbar();

function isSolid(x, y, z) {
  return blocks.has(key(Math.floor(x), Math.floor(y), Math.floor(z)));
}

function collides(pos) {
  const r = 0.3;
  for (const x of [pos.x - r, pos.x + r]) {
    for (const y of [pos.y - 1.7, pos.y - 0.8, pos.y + 0.05]) {
      for (const z of [pos.z - r, pos.z + r]) {
        if (isSolid(x, y, z)) return true;
      }
    }
  }
  return false;
}

let last = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;

  camera.rotation.order = 'YXZ';
  camera.rotation.y = player.yaw;
  camera.rotation.x = player.pitch;

  const forward = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
  const right = new THREE.Vector3(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
  const wish = new THREE.Vector3();
  if (keys.has('KeyW')) wish.add(forward);
  if (keys.has('KeyS')) wish.sub(forward);
  if (keys.has('KeyD')) wish.add(right);
  if (keys.has('KeyA')) wish.sub(right);
  if (wish.lengthSq()) wish.normalize();

  const speed = keys.has('ShiftLeft') ? 7 : 4.8;
  player.velocity.x = THREE.MathUtils.damp(player.velocity.x, wish.x * speed, 12, dt);
  player.velocity.z = THREE.MathUtils.damp(player.velocity.z, wish.z * speed, 12, dt);

  if (keys.has('Space') && player.grounded) {
    player.velocity.y = 7.2;
    player.grounded = false;
  }
  player.velocity.y -= 18 * dt;

  const nextX = player.position.clone();
  nextX.x += player.velocity.x * dt;
  if (!collides(nextX)) player.position.x = nextX.x;
  else player.velocity.x = 0;

  const nextZ = player.position.clone();
  nextZ.z += player.velocity.z * dt;
  if (!collides(nextZ)) player.position.z = nextZ.z;
  else player.velocity.z = 0;

  const nextY = player.position.clone();
  nextY.y += player.velocity.y * dt;
  if (!collides(nextY)) {
    player.position.y = nextY.y;
    player.grounded = false;
  } else {
    if (player.velocity.y < 0) player.grounded = true;
    player.velocity.y = 0;
  }

  if (player.position.y < -10) {
    player.position.set(0, heightAt(0, 0) + 3, 8);
    player.velocity.set(0, 0, 0);
  }

  camera.position.copy(player.position);
  renderHotbar();
  renderer.render(scene, camera);
}
requestAnimationFrame(animate);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
