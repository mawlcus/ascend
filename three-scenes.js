// Three.js scenes: rotatable anatomical model with selectable muscle groups, and the 3D HQ hub on the dashboard.
import * as THREE from 'three';
import { OrbitControls } from './OrbitControls.js';

const css = (v, fb) => getComputedStyle(document.documentElement).getPropertyValue(v).trim() || fb;

function baseScene(el, { camPos, target, fov = 32 }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  el.append(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fov, 1, 0.05, 50);
  camera.position.set(...camPos);
  scene.add(new THREE.HemisphereLight(0xdde6ff, 0x1a1530, 1.6));
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(2, 3, 3); scene.add(key);
  const rim = new THREE.DirectionalLight(0x8a7dff, 1.6); rim.position.set(-3, 2, -3); scene.add(rim);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(...target); controls.enableDamping = true; controls.enablePan = false;
  const size = () => { const w = el.clientWidth || 300, hh = el.clientHeight || 300; renderer.setSize(w, hh, false); camera.aspect = w / hh; camera.updateProjectionMatrix(); };
  const ro = new ResizeObserver(size); ro.observe(el); size();
  let raf, alive = true; const hooks = [];
  const loop = (t) => { if (!alive) return; hooks.forEach((f) => f(t)); controls.update(); renderer.render(scene, camera); raf = requestAnimationFrame(loop); };
  raf = requestAnimationFrame(loop);
  // pick helper (tap without drag)
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
  const pick = (ev, objs) => { const r = renderer.domElement.getBoundingClientRect(); ptr.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ptr, camera); return ray.intersectObjects(objs, false)[0]?.object; };
  const dispose = () => { alive = false; cancelAnimationFrame(raf); ro.disconnect(); controls.dispose(); scene.traverse((o) => { o.geometry?.dispose(); if (o.material) [].concat(o.material).forEach((m) => { m.map?.dispose(); m.dispose(); }); }); renderer.dispose(); renderer.domElement.remove(); };
  return { renderer, scene, camera, controls, hooks, pick, dispose };
}

function onTap(dom, fn) {
  let sx, sy;
  dom.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; });
  dom.addEventListener('pointerup', (e) => { if (Math.hypot(e.clientX - sx, e.clientY - sy) < 6) fn(e); });
}

// ---------------- Anatomy ----------------
const PARTS = [
  // [group|null, kind, pos, scale, rotZ, mirror]
  [null, 'e', [0, 1.72, 0], [0.105, 0.125, 0.115]],
  [null, 'c', [0, 1.585, -0.01], [0.052, 0.07]],
  [null, 'e', [0, 1.27, 0], [0.165, 0.27, 0.098]],
  [null, 'e', [0, 1.0, 0], [0.155, 0.095, 0.1]],
  ['traps', 'e', [0.075, 1.525, -0.025], [0.085, 0.045, 0.06], -0.35, true],
  ['delts', 'e', [0.205, 1.44, 0], [0.072, 0.082, 0.078], 0, true],
  ['chest', 'e', [0.083, 1.37, 0.078], [0.092, 0.068, 0.04], 0.1, true],
  ['traps', 'e', [0.075, 1.38, -0.085], [0.085, 0.075, 0.035], 0, true],
  ['lats', 'e', [0.115, 1.24, -0.06], [0.065, 0.13, 0.045], 0.22, true],
  ['abs', 'e', [0, 1.17, 0.083], [0.075, 0.135, 0.035]],
  ['obliques', 'e', [0.115, 1.14, 0.05], [0.04, 0.1, 0.05], -0.1, true],
  ['lowback', 'e', [0.042, 1.1, -0.08], [0.042, 0.085, 0.032], 0, true],
  ['glutes', 'e', [0.075, 0.97, -0.075], [0.082, 0.088, 0.058], 0, true],
  [null, 'c', [0.25, 1.28, 0], [0.04, 0.19], 0.05, true],
  ['biceps', 'e', [0.252, 1.28, 0.03], [0.038, 0.095, 0.033], 0.05, true],
  ['triceps', 'e', [0.252, 1.29, -0.032], [0.04, 0.105, 0.035], 0.05, true],
  ['forearms', 'e', [0.272, 1.03, 0.012], [0.038, 0.12, 0.038], 0.04, true],
  [null, 'e', [0.282, 0.86, 0.012], [0.032, 0.06, 0.02], 0, true],
  ['quads', 'e', [0.088, 0.735, 0.032], [0.072, 0.18, 0.066], 0.03, true],
  ['hams', 'e', [0.088, 0.745, -0.038], [0.063, 0.17, 0.058], 0.03, true],
  ['adductors', 'e', [0.038, 0.8, 0.004], [0.033, 0.12, 0.048], 0, true],
  [null, 'e', [0.09, 0.535, 0.01], [0.05, 0.05, 0.05], 0, true],
  [null, 'c', [0.09, 0.32, 0.012], [0.034, 0.24], 0, true],
  ['calves', 'e', [0.09, 0.37, -0.032], [0.05, 0.12, 0.048], 0, true],
  [null, 'e', [0.09, 0.05, 0.035], [0.045, 0.03, 0.1], 0, true],
];

export function mountAnatomy(el, { onSelect, heat = {} } = {}) {
  const S = baseScene(el, { camPos: [0, 1.2, 3.1], target: [0, 1.0, 0] });
  S.controls.minDistance = 1.4; S.controls.maxDistance = 4.5; S.controls.autoRotate = true; S.controls.autoRotateSpeed = 1.2;
  S.controls.addEventListener('start', () => (S.controls.autoRotate = false));
  const sph = new THREE.SphereGeometry(1, 28, 18);
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x7d879c, roughness: 0.55, metalness: 0.1 });
  const muscles = [];
  const body = new THREE.Group(); S.scene.add(body);
  const lowC = new THREE.Color(css('--muscle-low', '#3d4a6e')), hiC = new THREE.Color(css('--accent', '#8b7bff'));
  const colorFor = (g) => lowC.clone().lerp(hiC, Math.min(1, (heat[g] || 0) / 10));
  for (const [group, kind, pos, sc, rz = 0, mirror] of PARTS) {
    for (const side of mirror ? [1, -1] : [1]) {
      let mesh;
      if (kind === 'c') mesh = new THREE.Mesh(new THREE.CapsuleGeometry(sc[0], sc[1], 6, 14), group ? null : baseMat);
      else { mesh = new THREE.Mesh(sph, null); mesh.scale.set(...sc); }
      mesh.position.set(pos[0] * side, pos[1], pos[2]); mesh.rotation.z = rz * side;
      if (group) { mesh.material = new THREE.MeshStandardMaterial({ color: colorFor(group), roughness: 0.45, metalness: 0.05, emissive: 0x000000 }); mesh.userData.group = group; muscles.push(mesh); }
      else mesh.material = baseMat;
      body.add(mesh);
    }
  }
  const floor = new THREE.Mesh(new THREE.CircleGeometry(0.6, 48), new THREE.MeshBasicMaterial({ color: hiC, transparent: true, opacity: 0.12 }));
  floor.rotation.x = -Math.PI / 2; S.scene.add(floor);
  let selected = null, hover = null;
  const paint = () => muscles.forEach((m) => { const g = m.userData.group; m.material.emissive.set(g === selected ? hiC : g === hover ? 0x333344 : 0x000000); m.material.emissiveIntensity = g === selected ? 0.55 : 1; });
  onTap(S.renderer.domElement, (e) => { const o = S.pick(e, muscles); selected = o ? o.userData.group : null; paint(); onSelect?.(selected); });
  S.renderer.domElement.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; const o = S.pick(e, muscles); const g = o?.userData.group || null; if (g !== hover) { hover = g; paint(); S.renderer.domElement.style.cursor = g ? 'pointer' : 'grab'; } });
  return {
    dispose: S.dispose,
    select(g) { selected = g; paint(); },
    view(side) { S.controls.autoRotate = false; const d = S.camera.position.distanceTo(S.controls.target); const ang = side === 'back' ? Math.PI : side === 'left' ? -Math.PI / 2 : side === 'right' ? Math.PI / 2 : 0; S.camera.position.set(Math.sin(ang) * d, 1.2, Math.cos(ang) * d); },
    setHeat(hh) { Object.assign(heat, hh); muscles.forEach((m) => m.material.color.copy(colorFor(m.userData.group))); },
  };
}

// ---------------- HQ hub ----------------
function labelSprite(text, color) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const x = c.getContext('2d'); x.font = '600 30px system-ui, -apple-system, Segoe UI, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillStyle = color; x.fillText(text, 128, 32);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  sp.scale.set(0.9, 0.225, 1); return sp;
}

// areas: [{ key, label, pct (0-100), color }]
export function mountHub(el, { areas, onPick, reduced }) {
  const S = baseScene(el, { camPos: [0, 1.6, 4.4], target: [0, 0, 0], fov: 38 });
  S.controls.enableZoom = false; S.controls.autoRotate = !reduced; S.controls.autoRotateSpeed = 0.8;
  S.controls.minPolarAngle = 0.6; S.controls.maxPolarAngle = 1.5;
  const accent = new THREE.Color(css('--accent', '#8b7bff'));
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1), new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.55, roughness: 0.25, metalness: 0.4, flatShading: true }));
  const wire = new THREE.Mesh(new THREE.IcosahedronGeometry(0.58, 1), new THREE.MeshBasicMaterial({ color: accent, wireframe: true, transparent: true, opacity: 0.22 }));
  S.scene.add(core, wire);
  const textCol = css('--text', '#eef0ff');
  const nodes = [];
  areas.forEach((a, i) => {
    const r = 0.95 + i * 0.2; const col = new THREE.Color(a.color);
    const tilt = new THREE.Group(); tilt.rotation.x = Math.PI / 2 + (i % 2 ? 0.18 : -0.18); tilt.rotation.y = i * 0.35; S.scene.add(tilt);
    const track = new THREE.Mesh(new THREE.TorusGeometry(r, 0.006, 6, 120), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.18 }));
    const arc = new THREE.Mesh(new THREE.TorusGeometry(r, 0.018, 8, 120, Math.max(0.02, (a.pct / 100) * Math.PI * 2)), new THREE.MeshBasicMaterial({ color: col }));
    tilt.add(track, arc);
    const node = new THREE.Mesh(new THREE.SphereGeometry(0.075, 20, 14), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.6 }));
    node.userData = { key: a.key, r, speed: 0.15 + (i % 3) * 0.05, phase: i * 1.3, tilt };
    const lab = labelSprite(a.label, textCol); lab.position.y = 0.17; node.add(lab);
    tilt.add(node); nodes.push(node);
  });
  S.hooks.push((t) => {
    const k = reduced ? 0 : t / 1000;
    core.rotation.y = k * 0.3; core.rotation.x = k * 0.15; wire.rotation.y = -k * 0.2;
    nodes.forEach((n) => { const a = n.userData.phase + k * n.userData.speed; n.position.set(Math.cos(a) * n.userData.r, Math.sin(a) * n.userData.r, 0); n.children[0].material.rotation = 0; });
  });
  onTap(S.renderer.domElement, (e) => { const o = S.pick(e, nodes); if (o) onPick?.(o.userData.key); });
  S.renderer.domElement.addEventListener('pointermove', (e) => { const o = S.pick(e, nodes); S.renderer.domElement.style.cursor = o ? 'pointer' : 'grab'; });
  return { dispose: S.dispose };
}

export function webglOK() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } }
