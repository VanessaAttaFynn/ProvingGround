// The night test track. The car stays in the middle of the world and the track
// slides past underneath it, which looks the same and keeps the numbers small.
import * as THREE from 'three';
import { FINISH, GATE, NOSE } from './layout.js';

const HORIZON = new THREE.Color(0x0a1220);

// Shared by every moving thing: metres driven, and metres covered during one picture.
export const motion = { travel: { value: 0 }, blur: { value: 0 } };

// Light bars over the road, seen as reflections. Used by the road and the car paint.
export const LIGHT_BARS = /* glsl */`
  uniform float travel; uniform float blur;
  float lightBars(vec3 from, vec3 ray, float softness) {
    if (ray.y < 0.02) return 0.0;
    float reach = (${GATE.height.toFixed(2)} - from.y) / ray.y;
    vec3 hit = from + ray * reach;
    float along = abs(mod(hit.x + travel, ${GATE.gap.toFixed(1)}) - ${(GATE.gap / 2).toFixed(1)});
    float wide = 0.16 + softness * reach + blur * 0.5;
    float bar = exp(-pow(along / wide, 2.0)) * 0.16 / wide * (1.0 + softness * 6.0);
    float across = smoothstep(${GATE.half.toFixed(1)} + softness * reach, ${GATE.half.toFixed(1)} - 0.4 - softness * reach, abs(hit.z));
    return bar * across * exp(-reach * 0.035);
  }`;

function makeRoad() {
  const material = new THREE.ShaderMaterial({
    uniforms: { ...motion, horizon: { value: HORIZON }, braking: { value: 0 } },
    vertexShader: 'varying vec3 vWorld; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */`
      ${LIGHT_BARS}
      uniform vec3 horizon; uniform float braking;
      varying vec3 vWorld;
      float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }
      // How much of a stretch w is covered by dashes of length d repeating every p. Gives smooth motion blur.
      float filled(float x, float p, float d) { return floor(x / p) * d + min(mod(x, p), d); }
      float dashes(float x, float p, float d, float w) { return (filled(x + w * 0.5, p, d) - filled(x - w * 0.5, p, d)) / w; }
      float band(float x, float a, float b, float w) { return clamp((min(x + w * 0.5, b) - max(x - w * 0.5, a)) / w, 0.0, 1.0); }
      float roundedBox(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }

      void main() {
        vec2 p = vWorld.xz;
        float s = p.x + travel;
        vec3 toEye = cameraPosition - vWorld;
        float far = length(toEye);
        vec3 view = toEye / far;
        vec2 pixel = max(fwidth(p), 0.002);
        float wx = pixel.x + blur;
        float wz = pixel.y;

        float road = 1.0 - smoothstep(6.0, 6.0 + wz * 1.5 + 0.02, abs(p.y));

        // Tarmac grain fades into streaks as the car speeds up.
        float still = 1.0 / (1.0 + blur * 60.0);
        float near = exp(-far * 0.09);
        float grain = (hash(floor(vec2(s, p.y) * 90.0)) - 0.5) * still * near;
        float patches = noise(vec2(s * 0.35, p.y * 1.4)) * 0.5 + noise(vec2(s * 0.05, p.y * 5.0)) * 0.5;
        float worn = exp(-pow((abs(p.y) - 0.8) / 0.32, 2.0)); // darker where tyres have been
        vec3 tarmac = vec3(0.040, 0.042, 0.046) * (0.72 + patches * 0.5 + grain * 0.9) * (1.0 - worn * 0.32);
        vec3 grass = vec3(0.007, 0.011, 0.008) * (0.5 + noise(vec2(s, p.y) * 0.8));

        float edge = band(abs(p.y), 5.35, 5.5, wz);
        float middle = band(abs(p.y), 0.0, 0.065, wz) * dashes(s, 9.0, 3.0, wx);
        float start = band(s, ${NOSE.toFixed(2)}, ${(NOSE + 0.3).toFixed(2)}, wx) * step(abs(p.y), 5.35);
        float f = s - ${FINISH.toFixed(3)};
        float check = mod(floor(f / 0.6) + floor(p.y / 0.6), 2.0);
        float finish = band(f, 0.0, 1.8, wx) * mix(check, 0.5, clamp(wx, 0.0, 1.0)) * step(abs(p.y), 5.35);
        float paint = max(max(edge, middle), max(start, finish)) * road;
        vec3 ground = mix(mix(grass, tarmac, road), vec3(0.42), paint * (0.86 + 0.14 * patches));

        // Light from the bars above, falling on the road.
        float under = abs(mod(s, ${GATE.gap.toFixed(1)}) - ${(GATE.gap / 2).toFixed(1)});
        float lit = 0.55 + 3.0 * exp(-under * under / (22.0 + blur * 20.0));
        lit *= exp(-pow(abs(p.y) / 8.0, 4.0)) + 0.06;
        vec3 light = vec3(0.80, 0.90, 1.05) * lit;

        // Headlights ahead, tail lights behind.
        float ahead = p.x - 2.3;
        float beam = 0.0;
        for (int i = -1; i <= 1; i += 2) {
          float side = (p.y - float(i) * 0.7) / (0.55 + max(ahead, 0.0) * 0.20);
          beam += exp(-side * side) * smoothstep(0.0, 3.5, ahead) * exp(-max(ahead, 0.0) * 0.045);
        }
        light += vec3(1.0, 0.97, 0.90) * beam * 2.6;
        float back = -p.x - 2.35;
        light += vec3(1.0, 0.05, 0.03) * smoothstep(-0.15, 0.5, back) * exp(-max(back, 0.0) * 0.75 - p.y * p.y * 0.7) * (1.6 + braking * 5.0);

        float shadow = mix(0.04, 1.0, smoothstep(-0.30, 0.55, roundedBox(p, vec2(2.32, 0.90), 0.35)));
        vec3 c = ground * light * shadow;

        // A dry road still shines a little when you look along it.
        float shine = 0.012 + 0.30 * pow(1.0 - clamp(view.y, 0.0, 1.0), 5.0);
        vec3 ray = reflect(-view, normalize(vec3(grain * 0.05, 1.0, grain * 0.05)));
        c += vec3(0.82, 0.91, 1.05) * lightBars(vWorld, ray, 0.14) * shine * road * shadow * 2.4;

        c = mix(horizon, c, exp(-far * 0.0065));
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(1400, 700), material);
  road.rotation.x = -Math.PI / 2;
  return road;
}

function makeSky() {
  return new THREE.Mesh(new THREE.SphereGeometry(700, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { horizon: { value: HORIZON } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position,1.0); }',
    fragmentShader: /* glsl */`
      uniform vec3 horizon; varying vec3 vDir;
      float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      void main() {
        vec3 d = normalize(vDir);
        float a = atan(d.z, d.x);
        float hills = 0.030 + 0.016 * sin(a * 3.0 + 1.0) + 0.010 * sin(a * 7.0) + 0.004 * sin(a * 23.0 + 2.0);
        vec3 c = mix(horizon * 1.9 + vec3(0.012, 0.010, 0.008), vec3(0.0025, 0.0035, 0.008), smoothstep(0.0, 0.42, d.y));
        vec2 g = vec2(a * 60.0, d.y * 70.0), cell = floor(g);
        vec2 at = vec2(hash(cell), hash(cell + 7.0)) * 0.7 + 0.15;
        float star = smoothstep(0.085, 0.0, length(fract(g) - at)) * step(0.90, hash(cell + 3.0));
        c += vec3(0.75, 0.85, 1.0) * star * smoothstep(0.08, 0.35, d.y) * hash(cell + 11.0) * 0.6;
        c = mix(horizon * 0.55, c, smoothstep(hills - 0.0015, hills + 0.0015, d.y));
        c = mix(horizon, c, smoothstep(-0.004, 0.012, d.y));
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
}

// Arches over the road, each with a light bar underneath.
function makeGates() {
  const count = 44, first = -11;
  const group = new THREE.Group();
  const dark = new THREE.MeshStandardMaterial({ color: 0x15191f, metalness: 0.6, roughness: 0.55 });
  const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xdfeaff).multiplyScalar(4.5) });
  const place = (geometry, material, x, y, z) => {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    const m = new THREE.Matrix4();
    for (let i = 0; i < count; i++) mesh.setMatrixAt(i, m.makeTranslation((first + i) * GATE.gap + GATE.gap / 2 + x, y, z));
    mesh.frustumCulled = false;
    group.add(mesh);
  };
  const post = new THREE.BoxGeometry(0.16, GATE.height + 0.2, 0.16);
  place(post, dark, 0, GATE.height / 2, GATE.post);
  place(post, dark, 0, GATE.height / 2, -GATE.post);
  place(new THREE.BoxGeometry(0.22, 0.2, GATE.post * 2 + 0.16), dark, 0, GATE.height + 0.18, 0);
  place(new THREE.BoxGeometry(0.14, 0.05, GATE.half * 2), glow, 0, GATE.height, 0);
  // Low barrier with a small reflector at every post.
  const barrier = new THREE.BoxGeometry(GATE.gap, 0.34, 0.08);
  place(barrier, dark, 0, 0.62, GATE.post - 0.2);
  place(barrier, dark, 0, 0.62, -GATE.post + 0.2);
  const stud = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff9a2e).multiplyScalar(1.6) });
  for (const x of [-6, 0, 6]) for (const side of [-1, 1]) place(new THREE.BoxGeometry(0.12, 0.09, 0.03), stud, x, 0.66, side * (GATE.post - 0.26));
  return group;
}

// Boards beside the road that count the metres.
function makeBoards() {
  const boards = [];
  const add = (metres, text) => {
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 256;
    const g = canvas.getContext('2d');
    g.fillStyle = '#0d1116'; g.fillRect(0, 0, 512, 256);
    g.fillStyle = '#ffffff';
    g.font = '600 170px "Barlow Condensed", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 256, 138, 470);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    const board = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.2), new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide }));
    board.rotation.y = -Math.PI / 2;
    board.userData.at = metres + NOSE;
    boards.push(board);
  };
  for (const m of [100, 200, 300]) add(m, `${m} m`);
  add(402.336, '¼ mile');
  return boards;
}

export function createTrack(scene) {
  const road = makeRoad(), gates = makeGates(), boards = makeBoards();
  scene.add(makeSky(), road, gates, ...boards);
  return {
    // travel: metres driven. blur: metres covered while one picture is taken.
    update(travel, blur, braking) {
      motion.travel.value = travel;
      motion.blur.value = blur;
      road.material.uniforms.braking.value = braking;
      gates.position.x = -(travel % GATE.gap);
      for (const board of boards) {
        board.position.set(board.userData.at - travel, 1.75, -GATE.post - 0.9);
        board.visible = Math.abs(board.position.x) < 260;
      }
    },
  };
}
