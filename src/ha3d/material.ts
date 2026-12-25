// Materiale unico della casa: colori nei vertici, luce diffusa e poche lampade per stanza.
// È uno shader scritto a mano perché sui tablet economici i materiali standard di three.js costano troppo,
// e perché ogni mesh deve ricevere solo le lampade della sua stanza (così la luce non attraversa i muri, senza ombre).
import * as THREE from 'three';
import { LOOKS, SURFACE, type Look } from './looks';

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
export const sceneUniforms = () => ({
  uDay: { value: 1 },
  // ombre e angoli già calcolati (bake.ts), usati solo dagli stili con `soft`
  uAo: { value: null as THREE.Texture | null },
  uAoBox: { value: new THREE.Vector4(0, 0, 1, 1) },
  uAoY: { value: new THREE.Vector4(0, 1, 2, 3) },
  uSunMap: { value: null as THREE.Texture | null },
  uSunMat: { value: new THREE.Matrix4() },
});
export type SceneUniforms = ReturnType<typeof sceneUniforms>;
export type SoftUniforms = Omit<SceneUniforms, 'uDay'>;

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

#ifdef SOFT
uniform sampler2D uAo;
uniform vec4 uAoBox;
uniform vec4 uAoY;
uniform sampler2DShadow uSunMap;
uniform mat4 uSunMat;
#define sat(x) clamp(x, 0.0, 1.0)
/** quanto cielo si vede da qui: 0 angolo chiuso … 1 aperto */
float openSky(vec3 n) {
  // un passo fuori dalla superficie; i piani dei mobili guardano la quota sopra, perché quella sotto è dentro il mobile
  vec2 q = vP.xz + n.xz * 0.07;
  float y = vP.y + (n.y > 0.5 && vP.y > 0.1 ? uAoY.w - uAoY.z : 0.0);
  vec4 a = texture2D(uAo, (q - uAoBox.xy) * uAoBox.zw);
  float v = mix(a.x, a.y, sat((y - uAoY.x) / (uAoY.y - uAoY.x)));
  v = mix(v, a.z, sat((y - uAoY.y) / (uAoY.z - uAoY.y)));
  v = mix(v, a.w, sat((y - uAoY.z) / (uAoY.w - uAoY.z)));
  v = mix(v, 1.0, sat((y - uAoY.w) / 0.3));
  // una parete vede al massimo mezzo cielo: la si riporta alla pari con i pavimenti
  return sat(v * mix(1.75, 1.1, abs(n.y)));
}
float sunlight(vec3 n) {
  vec3 s = (uSunMat * vec4(vP + n * 0.035, 1.0)).xyz - vec3(0.0, 0.0, 0.001);
  const float r = 0.0012;
  return 0.25 * (texture(uSunMap, s + vec3(r, r * 0.4, 0.0)) + texture(uSunMap, s + vec3(-r * 0.4, r, 0.0)) + texture(uSunMap, s + vec3(-r, -r * 0.4, 0.0)) + texture(uSunMap, s + vec3(r * 0.4, -r, 0.0)));
}
#endif

#if defined(REALISTICO) && defined(SOLID)
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
/** fuga larga w alla distanza d (m): da lontano si sfuma invece di sfarfallare */
float seam(float d, float w, float px) { return (1.0 - smoothstep(w, w + px, d)) * min(1.0, 2.0 * w / px); }
float edgeDist(float x, float size) { return (0.5 - abs(fract(x / size) - 0.5)) * size; }
float squares(vec2 p, float size, float w, float px, float vary) {
  float t = 1.0 - vary * hash(floor(p / size));
  return t * (1.0 - 0.3 * seam(min(edgeDist(p.x, size), edgeDist(p.y, size)), w, px));
}
/** venature lungo x, che spariscono quando diventano più fini dei pixel */
float grain(vec2 p, float seed, float px) {
  return 1.0 + 0.07 * sin(p.y * 150.0 + seed * 40.0 + 5.0 * noise(vec2(p.x * 1.6 + seed * 9.0, p.y * 14.0))) * (1.0 - smoothstep(0.006, 0.02, px));
}
float surface(int s, vec3 n) {
  if (s == ${SURFACE.none}) return 1.0;
  vec3 a = abs(n);
  vec2 p = a.y > 0.6 ? vP.xz : a.x > a.z ? vP.yz : vP.yx;
  float px = max(fwidth(p.x), fwidth(p.y));
  if (s == ${SURFACE.parquet}) {
    float row = floor(p.y / 0.14);
    float x = p.x + hash(vec2(row, 3.0)) * 1.3;
    float id = hash(vec2(row, floor(x / 1.3)));
    float d = min(edgeDist(p.y, 0.14), edgeDist(x, 1.3));
    return (0.88 + 0.18 * id) * grain(p, id, px) * (1.0 - 0.38 * seam(d, 0.0018, px));
  }
  if (s == ${SURFACE.tiles}) return squares(p, 0.45, 0.0025, px, 0.05);
  if (s == ${SURFACE.stone}) return squares(p, 0.4, 0.004, px, 0.14) * (0.92 + 0.1 * noise(p * 22.0));
  if (s == ${SURFACE.concrete}) return 0.88 + 0.1 * noise(p * 2.5) + 0.06 * noise(p * 11.0);
  return grain(p, 0.3, px) * (0.95 + 0.08 * noise(vec2(p.x * 2.0, p.y * 9.0)));
}
#endif

void main() {
  vec3 n = normalize(vN);
  // facce viste da dietro: la normale si gira verso chi guarda
  if (!gl_FrontFacing) n = -n;
  vec3 albedo = vColor.rgb * vColor.rgb;
  float alpha = vColor.a;
#ifdef SOLID
  alpha = 1.0;
#endif
#if defined(REALISTICO) && defined(SOLID)
  albedo *= surface(int(vColor.a * 255.0 + 0.5), n);
#endif
#ifdef PLASTICO
  // tutto avorio, ma con la luminosità dell'originale: porte e mobili scuri si distinguono dai muri
  albedo = vec3(0.89, 0.863, 0.815) * pow(0.42 + 0.58 * dot(vColor.rgb, vec3(0.2126, 0.7152, 0.0722)), 2.0);
#endif
#ifdef BLUEPRINT
  albedo = vec3(0.0104, 0.0775, 0.268) * (0.9 + 0.35 * abs(n.y));
#endif
  albedo = mix(albedo, vec3(0.85, 0.04, 0.05), uAlarm * 0.8);
  float sky = 0.5 + 0.5 * n.y;
  float key = max(0.0, dot(n, vec3(0.465, 0.813, 0.349)));
  float fill = max(0.0, dot(n, vec3(-0.424, 0.566, -0.707)));
  vec3 day = mix(vec3(0.40, 0.37, 0.33), vec3(0.55), sky) + vec3(0.42) * key + vec3(0.12) * fill;
  vec3 night = mix(vec3(0.045, 0.045, 0.06), vec3(0.075, 0.09, 0.135), sky) + vec3(0.05, 0.06, 0.09) * key;
#ifdef SOFT
  float open = openSky(n);
  day = mix(GROUND, SKY, sky) * mix(0.42, 1.0, open);
  float s = max(0.0, dot(n, SUN));
  if (s > 0.0) day += SUN_COLOR * s * sunlight(n);
  night *= mix(0.55, 1.0, open);
#endif
#ifdef DISEGNO
  // luce a gradini, come un fumetto
  day = vec3(0.7 + 0.16 * step(0.2, key) + 0.16 * step(0.7, key));
#endif
#ifdef BLUEPRINT
  day = vec3(1.0);
  night = vec3(0.6);
#endif
  vec3 light = mix(night, day, uDay);
  // di giorno le lampade si notano ma non «bruciano» i colori chiari
  float lampK = mix(1.0, 0.42, uDay);
  vec3 lamps = vec3(0.0);
  for (int i = 0; i < ${MAX_LAMPS}; i++) {
    if (i >= uLampN) break;
    vec3 d = uLampPos[i] - vP;
    float r2 = dot(d, d);
    // luce «avvolgente»: niente zone nere dietro ai mobili, visto che non ci sono ombre
    float k = 0.45 + 0.55 * max(0.0, dot(n, d * inversesqrt(r2 + 0.0001)));
    lamps += uLampCol[i] * lampK * k / (1.0 + 0.22 * r2);
  }
#ifdef SOFT
  lamps *= mix(0.6, 1.0, open);
#endif
#ifdef DISEGNO
  // gradini sull'intensità, non sui singoli colori: altrimenti la luce calda fa chiazze arcobaleno
  float strong = max(max(lamps.r, lamps.g), max(lamps.b, 0.001));
  lamps *= floor(strong * 4.0 + 0.5) / 4.0 / strong;
#endif
  light += lamps;
  light += vec3(0.5) * uAlarm;
  vec3 c = albedo * light * uDim;
#ifdef BLUEPRINT
  c += lamps * 0.12 * uDim;
#endif
  // comprime solo le alte luci, poi passa a sRGB
  c = c / (1.0 + max(vec3(0.0), c - 0.7) * 0.7);
  gl_FragColor = vec4(sqrt(c), alpha);
}`;

let scene: SceneUniforms = sceneUniforms();
/** uniform generali usati dai prossimi materiali (uno per vista) */
export function setSceneUniforms(u: SceneUniforms) {
  scene = u;
}

const vec = (v: THREE.Vector3) => `vec3(${v.toArray().map((x) => x.toFixed(4)).join(', ')})`;

/** `soft`: usa le ombre già calcolate (solo per gli stili che le prevedono) */
export function houseMaterial(lamps: LampUniforms, transparent: boolean, look: Look = LOOKS.normale, soft = false): THREE.ShaderMaterial {
  const defines: Record<string, string> = { [look.shade.toUpperCase()]: '' };
  if (!transparent) defines.SOLID = '';
  if (soft && look.soft) {
    const v = (x: [number, number, number]) => vec(new THREE.Vector3(...x));
    Object.assign(defines, { SOFT: '', SUN: vec(new THREE.Vector3(...look.soft.sun).normalize()), SUN_COLOR: v(look.soft.sunColor), SKY: v(look.soft.sky), GROUND: v(look.soft.ground) });
  }
  const m = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, defines, side: THREE.DoubleSide, transparent, depthWrite: !transparent });
  // i contorni stanno sulle stesse superfici: queste arretrano di un soffio per non coprirli
  if (look.edge) Object.assign(m, { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  // riferimenti condivisi, non copie: basta cambiare un valore per aggiornare tutte le mesh della stanza
  m.uniforms = { ...lamps, ...scene, uAlarm: { value: 0 } } as unknown as Record<string, THREE.IUniform>;
  return m;
}
