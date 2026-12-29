// Loads the Tesla, gives it night-time materials, and spins its wheels.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import FILE from '../models/tesla_model_3_performance_2024.glb?url';
import { CAR } from './facts.js';
import { LIGHT_BARS, motion } from './track.js';

// Adds the passing light bars to a shiny material's reflections.
function reflectBars(material, strength) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, motion);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTrack;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvTrack = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vTrack;\n${LIGHT_BARS}`)
      .replace('#include <opaque_fragment>', /* glsl */`
        {
          vec3 eye = normalize(vViewPosition);
          float grazing = pow(1.0 - clamp(dot(normal, eye), 0.0, 1.0), 5.0);
          vec3 ray = inverseTransformDirection(reflect(-eye, normal), viewMatrix);
          float bars = lightBars(vTrack, ray, 0.012);
          outgoingLight += vec3(0.86, 0.93, 1.05) * bars * (0.10 + 0.9 * grazing) * ${strength.toFixed(1)};
          #ifndef OPAQUE
            diffuseColor.a = min(1.0, diffuseColor.a + bars * 0.5);
          #endif
        }
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => `bars-${strength}`;
  return material;
}

function dress(old, centre) {
  const name = old.name;
  if (/^Stealth_Grey/.test(name)) {
    if (/Rough/.test(name)) return new THREE.MeshStandardMaterial({ color: old.color, metalness: 0.4, roughness: 0.8, side: old.side });
    return reflectBars(new THREE.MeshPhysicalMaterial({
      color: 0x8d99a8, metalness: 0.6, roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.04, side: old.side,
    }), 26);
  }
  if (/Skybox$/.test(name)) {
    return reflectBars(new THREE.MeshPhysicalMaterial({
      color: 0x020304, roughness: 0.03, transparent: true, opacity: old.opacity * 0.86, depthWrite: false, side: old.side,
    }), 20);
  }
  if (name === 'Lamps_emissive') {
    const front = centre.z < -1.9, rear = centre.z > 1.9;
    const colour = front ? new THREE.Color(0xf4f8ff).multiplyScalar(5) : rear ? new THREE.Color(0xff1408).multiplyScalar(2.4) : new THREE.Color(0x140b04);
    const lamp = new THREE.MeshBasicMaterial({ color: colour });
    if (rear) lamp.name = 'tail';
    return lamp;
  }
  if (name === 'Wishbone_20') {
    return new THREE.MeshStandardMaterial({ map: old.map, normalMap: old.normalMap, color: 0xe4e9ee, metalness: 0.55, roughness: 0.38, envMapIntensity: 2.4 });
  }
  return old;
}

export async function loadTesla(onProgress) {
  const { scene: model } = await new GLTFLoader().loadAsync(FILE, onProgress);
  model.rotation.y = -Math.PI / 2; // the file faces another way
  model.updateMatrixWorld(true);

  const tails = [];
  const box = new THREE.Box3();
  model.traverse((mesh) => {
    if (!mesh.isMesh) return;
    const middle = box.setFromObject(mesh).getCenter(new THREE.Vector3());
    mesh.material = dress(mesh.material, { z: -middle.x });
    if (mesh.material.name === 'tail') tails.push({ material: mesh.material, dim: mesh.material.color.clone() });
  });

  // Each wheel turns around its own centre, together with its brake disc.
  const car = new THREE.Group(), body = new THREE.Group();
  car.add(body);
  const wheels = [], discs = [];
  (function find(node) {
    if (/^Wheel_/.test(node.name)) wheels.push(node);
    else if (/^Rotor_/.test(node.name)) discs.push(node);
    else node.children.forEach(find); // stop at the first match, so each wheel is found once
  })(model);
  const hubs = wheels.map((wheel) => {
    const hub = new THREE.Group();
    box.setFromObject(wheel).getCenter(hub.position);
    car.add(hub);
    hub.updateMatrixWorld(true);
    hub.attach(wheel);
    return hub;
  });
  for (const disc of discs) {
    const at = box.setFromObject(disc).getCenter(new THREE.Vector3());
    hubs.reduce((a, b) => (a.position.distanceTo(at) < b.position.distanceTo(at) ? a : b)).attach(disc);
  }
  body.add(model);

  return {
    object: car,
    wheelCount: hubs.length,
    update({ distance, acceleration, braking }) {
      for (const hub of hubs) hub.rotation.z = -(distance / CAR.tyreRadius) % (Math.PI * 2);
      body.rotation.z = acceleration * 0.0017; // nose lifts a little when pulling away; for looks only
      for (const { material, dim } of tails) material.color.copy(dim).multiplyScalar(1 + braking * 1.8);
    },
  };
}
