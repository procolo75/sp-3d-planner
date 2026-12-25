// Ombre del sole e ombreggiatura degli angoli per gli stili «belli» della card. Si calcolano una volta sola, quando
// cambiano i muri: mentre si gira la casa lo shader legge solo due texture, così anche un tablet lento ce la fa.
import * as THREE from 'three';
import type { SoftUniforms } from './material';

const SUN = 1024;
const AO = 384;
/** direzioni di cielo: 51 × 5/255 = 1 esatto, così le somme a 8 bit non perdono niente */
const DIRS = 51;
/** quote (m) a cui si misura quanto cielo si vede, una per canale */
const LEVELS = { low: [0.05, 0.4, 0.8, 1.25], high: [0.05, 0.7, 1.5, 2.6] };

export interface Baked {
  ao: THREE.WebGLRenderTarget;
  sun: THREE.WebGLRenderTarget;
  sunMat: THREE.Matrix4;
  /** angolo e 1/dimensioni della zona coperta (x, z) */
  box: THREE.Vector4;
  levels: THREE.Vector4;
}

const BIAS = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);

/** direzioni verso il cielo, più fitte in alto */
export function skyDirections(n = DIRS): THREE.Vector3[] {
  return Array.from({ length: n }, (_, i) => {
    const y = Math.max(0.27, Math.sqrt(1 - (i + 0.5) / n));
    const r = Math.sqrt(1 - y * y);
    const a = i * Math.PI * (3 - Math.sqrt(5));
    return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
  });
}

function depthTarget(size: number, compare: boolean) {
  const t = new THREE.DepthTexture(size, size, THREE.UnsignedIntType);
  if (compare) {
    // confronto fatto dalla scheda grafica: bordi già sfumati con una lettura
    t.compareFunction = THREE.LessEqualCompare;
    t.minFilter = t.magFilter = THREE.LinearFilter;
  }
  return new THREE.WebGLRenderTarget(size, size, { depthTexture: t, generateMipmaps: false });
}

/** `scene`: contano solo le mesh con userData.solid, tranne quelle dentro un gruppo userData.moving (porte che si aprono) */
export function bakeLight(gl: THREE.WebGLRenderer, scene: THREE.Scene, bounds: THREE.Box3, sunDir: THREE.Vector3, low: boolean): Baked {
  const c = bounds.getCenter(new THREE.Vector3());
  const R = bounds.getSize(new THREE.Vector3()).length() / 2 + 0.5;
  const cam = new THREE.OrthographicCamera(-R, R, R, -R, 0.1, 2 * R + 0.2);
  const matrix = new THREE.Matrix4();
  const lookFrom = (dir: THREE.Vector3) => {
    cam.position.copy(c).addScaledVector(dir, R + 0.1);
    cam.lookAt(c);
    cam.updateMatrixWorld();
    return matrix.multiplyMatrices(BIAS, cam.projectionMatrix).multiply(cam.matrixWorldInverse);
  };

  const hidden: THREE.Object3D[] = [];
  scene.traverseVisible((o) => {
    if (o.userData.moving || ((o as THREE.Mesh).isMesh && !o.userData.solid) || (o as THREE.LineSegments).isLineSegments) hidden.push(o);
  });
  hidden.forEach((o) => (o.visible = false));
  const depthOnly = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false });
  scene.overrideMaterial = depthOnly;

  const sun = depthTarget(SUN, true);
  const sunMat = lookFrom(sunDir).clone();
  gl.setRenderTarget(sun);
  gl.clear();
  gl.render(scene, cam);

  const m = 1;
  const box = new THREE.Vector4(bounds.min.x - m, bounds.min.z - m, 1 / (bounds.max.x - bounds.min.x + 2 * m), 1 / (bounds.max.z - bounds.min.z + 2 * m));
  const levels = new THREE.Vector4().fromArray(LEVELS[low ? 'low' : 'high']);
  const ao = new THREE.WebGLRenderTarget(AO, AO, { depthBuffer: false, generateMipmaps: false });
  const depth = depthTarget(512, false);
  const sum = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    uniforms: { uDepth: { value: depth.depthTexture }, uMat: { value: matrix }, uBox: { value: box }, uY: { value: levels } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: /* glsl */ `
uniform sampler2D uDepth;
uniform mat4 uMat;
uniform vec4 uBox;
uniform vec4 uY;
varying vec2 vUv;
float seen(float y) {
  vec3 q = (uMat * vec4(uBox.x + vUv.x / uBox.z, y, uBox.y + vUv.y / uBox.w, 1.0)).xyz;
  return step(q.z - 0.001, texture2D(uDepth, q.xy).r);
}
void main() { gl_FragColor = vec4(seen(uY.x), seen(uY.y), seen(uY.z), seen(uY.w)) * ${(5 / 255).toFixed(8)}; }`,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), sum);
  quad.frustumCulled = false;
  const flat = new THREE.Scene();
  flat.add(quad);
  const autoClear = gl.autoClear;
  gl.autoClear = false;
  gl.setRenderTarget(ao);
  gl.clear();
  for (const d of skyDirections()) {
    lookFrom(d);
    gl.setRenderTarget(depth);
    gl.clear();
    gl.render(scene, cam);
    gl.setRenderTarget(ao);
    gl.render(flat, cam);
  }
  gl.autoClear = autoClear;
  gl.setRenderTarget(null);

  scene.overrideMaterial = null;
  hidden.forEach((o) => (o.visible = true));
  freeTarget(depth);
  depthOnly.dispose();
  sum.dispose();
  quad.geometry.dispose();
  return { ao, sun, sunMat, box, levels };
}

function freeTarget(t: THREE.WebGLRenderTarget) {
  t.depthTexture?.dispose();
  t.dispose();
}
export function freeBaked(b: Baked) {
  freeTarget(b.ao);
  freeTarget(b.sun);
}

export function applyBaked(u: SoftUniforms, b: Baked) {
  u.uAo.value = b.ao.texture;
  u.uAoBox.value.copy(b.box);
  u.uAoY.value.copy(b.levels);
  u.uSunMap.value = b.sun.depthTexture;
  u.uSunMat.value.copy(b.sunMat);
}
