import * as THREE from './three.module.min.js';
import { BRANDS } from './brands.js';

const canvas = document.getElementById('hero3d');
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const isMobile = window.innerWidth < 860;

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x12040f, 10, 26);
const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
camera.position.set(0, 1.2, 13);

// ---------- Lights ----------
scene.add(new THREE.AmbientLight(0xffffff, 0.35));
const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(4, 6, 6); scene.add(key);
const rim = new THREE.PointLight(0xd82878, 60, 20); rim.position.set(-4, 2, -2); scene.add(rim);
const core = new THREE.PointLight(0xff4fa3, 40, 8); core.position.set(0, -0.6, 0); scene.add(core);
const fill = new THREE.PointLight(0x8a3fa0, 30, 18); fill.position.set(5, -3, 4); scene.add(fill);

// ---------- Environment (soft studio reflections) ----------
const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene();
const envGeo = new THREE.SphereGeometry(10, 32, 16);
const envMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  uniforms: {},
  vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'varying vec3 vP; void main(){ float h = normalize(vP).y; vec3 c = mix(vec3(0.07,0.01,0.06), vec3(0.95,0.55,0.8), smoothstep(0.2,1.0,h)); c += vec3(1.0,0.3,0.6)*smoothstep(0.85,1.0,normalize(vP).x)*0.6; gl_FragColor = vec4(c,1.0); }'
});
envScene.add(new THREE.Mesh(envGeo, envMat));
scene.environment = pmrem.fromScene(envScene, 0.04).texture;

// ---------- Funnel ----------
const world = new THREE.Group();
scene.add(world);
const funnel = new THREE.Group();
funnel.position.set(isMobile ? 0 : -3.6, -0.4, 0);
world.add(funnel);

const profile = [];
for (let i = 0; i <= 40; i++) {
  const t = i / 40;                       // 0 = bottom spout, 1 = rim
  const y = -2.8 + t * 5.2;
  const r = t < 0.22 ? 0.32 + t * 0.4 : 0.41 + Math.pow((t - 0.22) / 0.78, 1.7) * 2.9;
  profile.push(new THREE.Vector2(r, y));
}
const funnelGeo = new THREE.LatheGeometry(profile, 96);
const funnelMat = new THREE.MeshPhysicalMaterial({
  color: 0x5a1a63, metalness: 0.55, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08,
  side: THREE.DoubleSide, transparent: true, opacity: 0.9, envMapIntensity: 1.4
});
funnel.add(new THREE.Mesh(funnelGeo, funnelMat));

// glowing rings along the funnel = funnel stages
const ringMats = [];
[0.98, 0.74, 0.52, 0.3].forEach((t, i) => {
  const idx = Math.round(t * 40); const p = profile[idx];
  const ring = new THREE.Mesh(new THREE.TorusGeometry(p.x + 0.02, i === 0 ? 0.05 : 0.025, 16, 128),
    new THREE.MeshBasicMaterial({ color: i === 0 ? 0xff5fb0 : 0xd82878, transparent: true, opacity: 0.9 }));
  ring.rotation.x = Math.PI / 2; ring.position.y = p.y; funnel.add(ring); ringMats.push(ring.material);
});

// inner glow disc
const glow = new THREE.Mesh(new THREE.CircleGeometry(3.2, 64), new THREE.MeshBasicMaterial({
  color: 0xd82878, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false }));
glow.rotation.x = -Math.PI / 2; glow.position.y = 2.2; funnel.add(glow);

// ---------- Lead particles: fall into the funnel, exit the spout ----------
const N = isMobile ? 260 : 520;
const pGeo = new THREE.BufferGeometry();
const pos = new Float32Array(N * 3); const seed = new Float32Array(N);
for (let i = 0; i < N; i++) { seed[i] = Math.random(); }
pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
const pMat = new THREE.PointsMaterial({ size: 0.07, color: 0xffc2e0, transparent: true, opacity: 0.95,
  blending: THREE.AdditiveBlending, depthWrite: false });
funnel.add(new THREE.Points(pGeo, pMat));
function radiusAt(y) { // inverse of profile, approx
  for (let i = 0; i < profile.length - 1; i++) if (y >= profile[i].y && y <= profile[i + 1].y) {
    const a = profile[i], b = profile[i + 1]; return a.x + (b.x - a.x) * ((y - a.y) / (b.y - a.y)); }
  return 0.3;
}

// ---------- Brand tiles (3D rounded glass blocks) ----------
function roundedShape(w, h, r) {
  const s = new THREE.Shape(); const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s;
}
const tileGeo = new THREE.ExtrudeGeometry(roundedShape(1, 1, 0.24), { depth: 0.22, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 6, curveSegments: 12 });
tileGeo.center();

function faceTexture(b) {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 512, 512);
  grd.addColorStop(0, '#ffffff'); grd.addColorStop(1, '#f1e6f2');
  g.fillStyle = grd; g.fillRect(0, 0, 512, 512);
  if (b.path) {
    g.save(); g.translate(116, 116); g.scale(280 / 24, 280 / 24);
    g.fillStyle = b.hex === '#000000' ? '#111' : b.hex; g.fill(new Path2D(b.path)); g.restore();
  } else {
    g.fillStyle = b.hex; g.font = '800 ' + (b.text.length > 7 ? 70 : 84) + 'px Assistant, Arial, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(b.text, 256, 262);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const sideMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0.1, roughness: 0.08, clearcoat: 1, transmission: 0.35, thickness: 0.4, transparent: true, opacity: 0.96 });
const tiles = BRANDS.map((b, i) => {
  const face = new THREE.MeshPhysicalMaterial({ map: faceTexture(b), roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.05 });
  const m = new THREE.Mesh(tileGeo, [face, sideMat]);
  // ExtrudeGeometry groups: 0 = caps (front/back), 1 = sides
  const holder = new THREE.Group(); holder.add(m); world.add(holder);
  return { holder, mesh: m, phase: i / BRANDS.length, speed: 0.045 + (i % 3) * 0.006, tilt: Math.random() * Math.PI * 2 };
});
// fix UVs of caps so the texture spans the face
(() => {
  const uv = tileGeo.attributes.uv, p = tileGeo.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 1.1 + 0.5, p.getY(i) / 1.1 + 0.5);
  uv.needsUpdate = true;
})();

// ---------- Sizing ----------
function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  const m = w < 860;
  funnel.position.x = m ? 0 : -3.6;
  funnel.position.y = m ? -3.4 : -0.4;
  funnel.scale.setScalar(m ? 0.62 : 1);
}
window.addEventListener('resize', resize); resize();

// ---------- Pointer parallax ----------
const target = { x: 0, y: 0 };
window.addEventListener('pointermove', e => { target.x = (e.clientX / window.innerWidth - 0.5); target.y = (e.clientY / window.innerHeight - 0.5); });

// ---------- Loop ----------
const clock = new THREE.Clock();
let visible = true;
new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(canvas);

function tick() {
  requestAnimationFrame(tick);
  if (!visible) return;
  const t = reduce ? 6 : clock.getElapsedTime();

  world.rotation.y += ((target.x * 0.35) - world.rotation.y) * 0.04;
  world.rotation.x += ((target.y * 0.15) - world.rotation.x) * 0.04;
  funnel.rotation.y = t * 0.25;
  core.intensity = 34 + Math.sin(t * 2.4) * 10;
  ringMats.forEach((m, i) => { m.opacity = 0.55 + 0.45 * Math.sin(t * 2 - i * 0.9); });

  // particles: spiral down from above the rim, through the funnel, out the spout
  for (let i = 0; i < N; i++) {
    const k = (seed[i] + t * 0.09) % 1;          // 0 → 1 life
    const y = 4.2 - k * 8.4;                       // from y 4.2 to -4.2
    let r;
    if (y > 2.4) r = 3.4 * (1 - (4.2 - y) / 1.8 * 0.15);
    else if (y > -2.8) r = radiusAt(y) * 0.88;
    else r = 0.25 + (-2.8 - y) * 0.6;
    const a = seed[i] * 40 + t * (1.5 + (2.4 - Math.min(y, 2.4)) * 0.5);
    pos[i * 3] = Math.cos(a) * r * (0.6 + seed[i] * 0.4);
    pos[i * 3 + 1] = y;
    pos[i * 3 + 2] = Math.sin(a) * r * (0.6 + seed[i] * 0.4);
  }
  pGeo.attributes.position.needsUpdate = true;

  // brand tiles: emerge from the funnel mouth and orbit outward in a rising spiral
  const fx = funnel.position.x, fs = funnel.scale.x;
  tiles.forEach((o, i) => {
    const k = (o.phase + t * o.speed) % 1;
    const ease = 1 - Math.pow(1 - Math.min(k / 0.35, 1), 3);
    const ang = o.phase * Math.PI * 2 + k * Math.PI * 2.2;
    const rad = (0.3 + ease * (isMobile ? 2.6 : 3.0)) * fs;
    o.holder.position.set(fx + Math.cos(ang) * rad * (isMobile ? 0.75 : 1.1), funnel.position.y + (1.7 + k * (isMobile ? 2.4 : 3.6)) * fs, Math.sin(ang) * rad * 0.7);
    const sc = (0.25 + ease * 0.75) * (k > 0.85 ? 1 - (k - 0.85) / 0.15 : 1) * (isMobile ? 0.65 : 0.85) * fs;
    o.holder.scale.setScalar(Math.max(sc, 0.001));
    o.mesh.rotation.set(Math.sin(t * 0.8 + o.tilt) * 0.35, Math.sin(t * 0.6 + o.tilt) * 0.5 - world.rotation.y, Math.sin(t * 0.5 + o.tilt) * 0.12);
  });

  renderer.render(scene, camera);
}
tick();
document.documentElement.classList.add('hero-ready');
