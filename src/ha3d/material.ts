// Materiale unico della casa: colori nei vertici, luce diffusa e poche lampade per stanza.
// È uno shader scritto a mano perché sui tablet economici i materiali standard di three.js costano troppo,
// e perché ogni mesh deve ricevere solo le lampade della sua stanza (così la luce non attraversa i muri, senza ombre).
import * as THREE from 'three';

/** lampade accese per stanza che lo shader calcola davvero; le altre si sommano all'ultima */
export const MAX_LAMPS = 4;

export interface LampUniforms {
  uLampN: { value: number };
  /** posizione (m) */
  uLampPos: { value: THREE.Vector3[] };
  /** colore lineare × intensità */
  uLampCol: { value: THREE.Vector3[] };
  /** 1 = normale, meno = stanza in secondo piano */
  uDim: { value: number };
}

export const lampUniforms = (): LampUniforms => ({
  uLampN: { value: 0 },
  uLampPos: { value: Array.from({ length: MAX_LAMPS }, () => new THREE.Vector3()) },
  uLampCol: { value: Array.from({ length: MAX_LAMPS }, () => new THREE.Vector3()) },
  uDim: { value: 1 },
});

/** luce generale, condivisa da tutta la casa: 1 = giorno, 0 = notte */
export const sceneUniforms = () => ({ uDay: { value: 1 } });
export type SceneUniforms = ReturnType<typeof sceneUniforms>;

const vert = /* glsl */ `
attribute vec4 color;
varying vec4 vColor;
varying vec3 vN;
varying vec3 vP;
void main() {
  vColor = color;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vP = w.xyz;
  vN = mat3(modelMatrix) * normal;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const frag = /* glsl */ `
uniform float uDay;
uniform float uDim;
uniform float uAlarm;
uniform int uLampN;
uniform vec3 uLampPos[${MAX_LAMPS}];
uniform vec3 uLampCol[${MAX_LAMPS}];
varying vec4 vColor;
varying vec3 vN;
varying vec3 vP;
void main() {
  vec3 n = normalize(vN);
  // facce viste da dietro: la normale si gira verso chi guarda
  if (!gl_FrontFacing) n = -n;
  vec3 albedo = vColor.rgb * vColor.rgb;
  albedo = mix(albedo, vec3(0.85, 0.04, 0.05), uAlarm * 0.8);
  float sky = 0.5 + 0.5 * n.y;
  float key = max(0.0, dot(n, vec3(0.465, 0.813, 0.349)));
  float fill = max(0.0, dot(n, vec3(-0.424, 0.566, -0.707)));
  vec3 day = mix(vec3(0.40, 0.37, 0.33), vec3(0.55), sky) + vec3(0.42) * key + vec3(0.12) * fill;
  vec3 night = mix(vec3(0.045, 0.045, 0.06), vec3(0.075, 0.09, 0.135), sky) + vec3(0.05, 0.06, 0.09) * key;
  vec3 light = mix(night, day, uDay);
  // di giorno le lampade si notano ma non «bruciano» i colori chiari
  float lampK = mix(1.0, 0.42, uDay);
  for (int i = 0; i < ${MAX_LAMPS}; i++) {
    if (i >= uLampN) break;
    vec3 d = uLampPos[i] - vP;
    float r2 = dot(d, d);
    // luce «avvolgente»: niente zone nere dietro ai mobili, visto che non ci sono ombre
    float k = 0.45 + 0.55 * max(0.0, dot(n, d * inversesqrt(r2 + 0.0001)));
    light += uLampCol[i] * lampK * k / (1.0 + 0.22 * r2);
  }
  light += vec3(0.5) * uAlarm;
  vec3 c = albedo * light * uDim;
  // comprime solo le alte luci, poi passa a sRGB
  c = c / (1.0 + max(vec3(0.0), c - 0.7) * 0.7);
  gl_FragColor = vec4(sqrt(c), vColor.a);
}`;

let scene: SceneUniforms = sceneUniforms();
/** uniform generali usati dai prossimi materiali (uno per vista) */
export function setSceneUniforms(u: SceneUniforms) {
  scene = u;
}

export function houseMaterial(lamps: LampUniforms, transparent: boolean): THREE.ShaderMaterial {
  const m = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, side: THREE.DoubleSide, transparent, depthWrite: !transparent });
  // riferimenti condivisi, non copie: basta cambiare un valore per aggiornare tutte le mesh della stanza
  m.uniforms = { ...lamps, uDay: scene.uDay, uAlarm: { value: 0 } } as unknown as Record<string, THREE.IUniform>;
  return m;
}
