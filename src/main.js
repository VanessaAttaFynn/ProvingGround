// Starts everything and draws each picture.
import * as THREE from 'three';
import '@fontsource/barlow-condensed/500.css';
import '@fontsource/barlow-condensed/600.css';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createSimulation } from './physics.js';
import { createTrack } from './track.js';
import { loadTesla } from './tesla.js';
import { createPanel } from './panel.js';
import { GATE } from './layout.js';

const canvas = document.getElementById('view');
const loading = document.getElementById('loading');
const bar = document.querySelector('#bar i');
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const LOOK_AT = new THREE.Vector3(0, 0.75, 0);
const SHOTS = {
  ready: { from: new THREE.Vector3(5.6, 1.35, 4.3), lens: 34 },
  running: { from: new THREE.Vector3(-6.4, 1.75, 3.5), lens: 46 },
  stopping: { from: new THREE.Vector3(4.6, 1.2, 4.9), lens: 36 },
};
SHOTS.finished = SHOTS.stopping;

// Soft light around the car, so its shape shows in the dark.
function nightLight(renderer) {
  const room = new THREE.Scene();
  room.background = new THREE.Color(0x060a11);
  const panel = (w, h, colour, power, x, y, z) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(colour).multiplyScalar(power), side: THREE.DoubleSide }));
    mesh.position.set(x, y, z);
    mesh.lookAt(0, 0.7, 0);
    room.add(mesh);
  };
  panel(16, 1.4, 0xc4d6ff, 5.5, 0, 2.4, 9);
  panel(16, 1.4, 0xc4d6ff, 5.5, 0, 2.4, -9);
  panel(4, 1.2, 0xe6eeff, 4.0, 11, 1.4, 0);
  panel(4, 1.2, 0xe6eeff, 3.0, -11, 1.4, 0);
  panel(9, 5, 0xc9dcff, 2.2, 0, 8, 0);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const texture = pmrem.fromScene(room, 0.01, 0.1, 60).texture;
  pmrem.dispose();
  return texture;
}

async function start() {
  const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  scene.environment = nightLight(renderer);
  const camera = new THREE.PerspectiveCamera(SHOTS.ready.lens, 1, 0.1, 1500);

  await document.fonts.load('600 40px "Barlow Condensed"').catch(() => {});
  const track = createTrack(scene);
  const above = new THREE.DirectionalLight(0xd7e4ff, 1.8);
  above.position.set(1, 6, 1.5);
  scene.add(above);

  const controls = new OrbitControls(camera, canvas);
  controls.target.copy(LOOK_AT);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.minDistance = 4;
  controls.maxDistance = 14;
  controls.minPolarAngle = 0.9;
  controls.maxPolarAngle = Math.PI / 2 - 0.02;

  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.34, 0.55, 1.0));
  composer.addPass(new OutputPass());

  let sharpness = Math.min(devicePixelRatio, 1.5), pictures = 2;
  const redraw = (n = 2) => { pictures = Math.max(pictures, n); };
  const stepBack = () => THREE.MathUtils.clamp(1.6 / (innerWidth / innerHeight), 1, 1.9); // tall screens

  function resize() {
    renderer.setPixelRatio(sharpness);
    renderer.setSize(innerWidth, innerHeight, false);
    composer.setPixelRatio(sharpness);
    composer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    // Slide the picture left on wide screens, so the car sits beside the table.
    if (innerWidth > 900) camera.setViewOffset(innerWidth, innerHeight, innerWidth * 0.1, 0, innerWidth, innerHeight);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    redraw();
  }
  addEventListener('resize', resize);
  controls.addEventListener('change', () => redraw());

  const tesla = await loadTesla((e) => { if (e.total) bar.style.transform = `scaleX(${e.loaded / e.total})`; });
  scene.add(tesla.object);

  const sim = createSimulation();
  let following = true; // the camera moves by itself until you drag it
  const place = new THREE.Spherical().setFromVector3(SHOTS.ready.from.clone().sub(LOOK_AT));
  controls.addEventListener('start', () => { following = false; });

  function launch() {
    if (sim.car.state === 'running' || sim.car.state === 'stopping') return;
    following = true;
    place.setFromVector3(camera.position.clone().sub(LOOK_AT));
    sim.launch();
    redraw();
  }
  const panel = createPanel(launch);
  addEventListener('keydown', (e) => {
    if (e.code === 'Space' && e.target.tagName !== 'BUTTON') { e.preventDefault(); launch(); }
  });

  // Where the camera should be for a shot, kept inside the light posts.
  function spotFor(shot) {
    const spot = new THREE.Spherical().setFromVector3(shot.from.clone().sub(LOOK_AT));
    spot.radius = Math.min(spot.radius * stepBack(), controls.maxDistance);
    const widest = Math.min(1, (GATE.post - 0.9) / (spot.radius * Math.sin(spot.phi)));
    if (Math.cos(spot.theta) > widest) spot.theta = Math.sign(spot.theta) * Math.acos(widest);
    return spot;
  }

  function moveCamera(dt) {
    const shot = SHOTS[sim.car.state];
    const goal = spotFor(shot);
    const k = calm.matches ? 1 : 1 - Math.exp(-dt * 1.9);
    const lens = shot.lens + (calm.matches ? 0 : Math.min(sim.car.speed / 57, 1) * 7);
    if (following) {
      place.theta += Math.atan2(Math.sin(goal.theta - place.theta), Math.cos(goal.theta - place.theta)) * k;
      place.phi += (goal.phi - place.phi) * k;
      place.radius += (goal.radius - place.radius) * k;
      camera.position.setFromSpherical(place).add(LOOK_AT);
      camera.lookAt(LOOK_AT);
    } else controls.update();
    if (Math.abs(camera.fov - lens) > 0.01) {
      camera.fov += (lens - camera.fov) * k;
      camera.updateProjectionMatrix();
    }
    if (following && Math.abs(goal.radius - place.radius) + Math.abs(goal.theta - place.theta) % (Math.PI * 2) > 0.003) redraw();
  }

  let braking = 0;
  function frame(dt) {
    const { car } = sim;
    sim.advance(dt);
    const moving = car.state === 'running' || car.state === 'stopping';
    braking += ((car.state === 'stopping' ? 1 : 0) - braking) * Math.min(1, dt * 14);
    track.update(car.distance, car.speed * 0.009, braking);
    tesla.update({ distance: car.distance, acceleration: car.acceleration, braking });
    panel.show(car);
    moveCamera(dt);
    if (moving || braking > 0.01) redraw();
  }

  place.copy(spotFor(SHOTS.ready));
  resize();
  frame(0);
  await renderer.compileAsync(scene, camera);

  let before = performance.now(), last = 0, slow = 0;
  renderer.setAnimationLoop((now) => {
    // A run is timed by the real clock. After a hidden tab or a long pause, carry on from where it was.
    const dt = Math.min(0.25, Math.max(0, now - before) / 1000);
    before = now;
    frame(dt);
    if (pictures <= 0) { last = 0; return; }
    pictures--;
    composer.render();
    if (last) slow = now - last > 34 ? slow + 1 : Math.max(0, slow - 1);
    last = now;
    if (slow > 20 && sharpness > 0.65) { // too slow: draw a little less sharply
      sharpness = Math.max(0.65, sharpness * 0.82);
      slow = 0;
      resize();
    }
  });

  loading.classList.add('done');
  document.getElementById('launch').focus({ preventScroll: true, focusVisible: false });
  window.provingGround = { renderer, scene, camera, composer, controls, sim, tesla, track, frame, redraw, launch };
}

start().catch((error) => {
  console.error(error);
  document.getElementById('status').textContent = 'The track could not load. Press F12 and send me the red text in the Console.';
});
