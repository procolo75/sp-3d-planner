import type { Part } from './catalog';

export const box = (x: number, y: number, z: number, w: number, h: number, d: number, c: string, o?: number): Part => ({
  t: 'box',
  p: [x, y + h / 2, z],
  s: [w, h, d],
  c,
  o,
});
export const cyl = (x: number, y: number, z: number, r: number, h: number, c: string, o?: number): Part => ({
  t: 'cyl',
  p: [x, y + h / 2, z],
  r,
  h,
  c,
  o,
});
export const sph = (x: number, y: number, z: number, r: number, c: string): Part => ({ t: 'sph', p: [x, y, z], r, c });

export const WOOD = '#b98b5e';
export const WOOD_D = '#7a5235';
export const WHITE = '#f2f0eb';
export const GREY = '#8a8f96';
export const DARK = '#3b3f45';
export const FABRIC = '#6f7f99';
export const FABRIC2 = '#c9b79c';
export const STEEL = '#c0c4c8';
export const CERAMIC = '#fbfbfa';
export const GLASS = '#a9d6e5';
export const BLACK = '#202124';

// --- generatori -------------------------------------------------------------

export function sofa(w: number, d: number, seats: number, c: string): Part[] {
  const arm = 16;
  const parts: Part[] = [
    box(0, 8, 0, w, 34, d, c), // base
    box(0, 8, -d / 2 + 10, w, 75, 20, c), // schienale
    box(-w / 2 + arm / 2, 8, 0, arm, 58, d, c),
    box(w / 2 - arm / 2, 8, 0, arm, 58, d, c),
  ];
  const sw = (w - 2 * arm) / seats;
  for (let i = 0; i < seats; i++) parts.push(box(-w / 2 + arm + sw * (i + 0.5), 42, 8, sw - 2, 12, d - 24, shade(c, 0.08)));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(box((sx * (w - 10)) / 2, 0, (sz * (d - 10)) / 2, 5, 8, 5, BLACK));
  return parts;
}

export function cornerSofa(w: number, d: number, c: string): Part[] {
  const depth = 95;
  return [
    ...sofa(w, depth, 3, c).map((p) => shiftPart(p, 0, 0, -(d - depth) / 2)),
    box(w / 2 - 45, 8, (depth - d) / 2 + depth / 2 + (d - depth) / 2, 90, 34, d - depth, c),
    box(w / 2 - 45, 42, (depth - d) / 2 + depth / 2 + (d - depth) / 2, 88, 12, d - depth - 4, shade(c, 0.08)),
  ];
}

export function armchair(c: string): Part[] {
  return sofa(85, 85, 1, c);
}

export function bed(w: number, d: number, c: string): Part[] {
  return [
    box(0, 0, 0, w, 30, d, WOOD), // telaio
    box(0, 30, 3, w - 6, 22, d - 8, WHITE), // materasso
    box(0, 0, -d / 2 + 4, w, 105, 8, c), // testiera
    box(0, 52, 30, w - 4, 4, d - 70, c), // coperta
    ...(w > 120
      ? [box(-w / 4, 52, -d / 2 + 30, w / 2 - 20, 12, 40, WHITE), box(w / 4, 52, -d / 2 + 30, w / 2 - 20, 12, 40, WHITE)]
      : [box(0, 52, -d / 2 + 30, w - 30, 12, 40, WHITE)]),
  ];
}

export function table(w: number, d: number, h: number, top: string, leg: string, round = false): Part[] {
  if (round) return [cyl(0, h - 4, 0, w / 2, 4, top), cyl(0, 0, 0, 5, h - 4, leg), cyl(0, 0, 0, 25, 3, leg)];
  const parts: Part[] = [box(0, h - 4, 0, w, 4, d, top)];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(box((sx * (w - 10)) / 2, 0, (sz * (d - 10)) / 2, 5, h - 4, 5, leg));
  return parts;
}

export function chair(c: string, seat = WOOD): Part[] {
  const parts: Part[] = [box(0, 44, 0, 44, 4, 44, seat), box(0, 48, -20, 44, 42, 4, c)];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(box(sx * 19, 0, sz * 19, 4, 44, 4, c));
  return parts;
}

export function cabinet(w: number, d: number, h: number, c: string, doors: number, handle = DARK): Part[] {
  const parts: Part[] = [box(0, 0, 0, w, h, d, c)];
  const dw = w / doors;
  for (let i = 0; i < doors; i++) {
    const x = -w / 2 + dw * (i + 0.5);
    parts.push(box(x, 2, d / 2 + 0.5, dw - 1, h - 4, 1, shade(c, -0.04)));
    parts.push(box(x + (i % 2 ? -1 : 1) * (dw / 2 - 6), h / 2, d / 2 + 2, 2, Math.min(30, h / 4), 2, handle));
  }
  return parts;
}

export function drawers(w: number, d: number, h: number, c: string, rows: number): Part[] {
  const parts: Part[] = [box(0, 0, 0, w, h, d, c)];
  const rh = (h - 6) / rows;
  for (let i = 0; i < rows; i++) {
    parts.push(box(0, 3 + rh * i + 1, d / 2 + 0.5, w - 4, rh - 2, 1, shade(c, -0.05)));
    parts.push(box(0, 3 + rh * i + rh / 2, d / 2 + 2, Math.min(30, w / 3), 2, 2, DARK));
  }
  return parts;
}

export function shelf(w: number, d: number, h: number, c: string, n: number): Part[] {
  const parts: Part[] = [box(-w / 2 + 1, 0, 0, 2, h, d, c), box(w / 2 - 1, 0, 0, 2, h, d, c), box(0, 0, -d / 2 + 0.5, w, h, 1, c)];
  for (let i = 0; i <= n; i++) parts.push(box(0, (i * (h - 2)) / n, 0, w, 2, d, c));
  // qualche libro
  const cols = ['#a23b3b', '#3b6aa2', '#d9b44a', '#4a8a5c', '#7b4aa2'];
  for (let i = 0; i < n; i++)
    for (let k = 0; k < Math.floor(w / 20); k++)
      if ((i * 7 + k * 3) % 5 < 3) parts.push(box(-w / 2 + 10 + k * 18, (i * (h - 2)) / n + 2, 0, 6, (h / n) * 0.7, d * 0.7, cols[(i + k) % cols.length]));
  return parts;
}

export function kitchenBase(w: number, c: string, kind: 'plain' | 'sink' | 'hob' | 'oven' | 'dw' = 'plain'): Part[] {
  const d = 60;
  const parts: Part[] = [box(0, 0, 0, w, 10, d - 6, BLACK), ...cabinet(w, d, 76, c, w > 50 ? 2 : 1).map((p) => shiftPart(p, 0, 10, 0)), box(0, 86, 0, w, 4, d + 2, '#d8d4cc')];
  if (kind === 'sink') parts.push(box(0, 86.5, 2, w * 0.6, 4, 40, STEEL), cyl(0, 90, -22, 1.5, 25, STEEL));
  if (kind === 'hob') {
    parts.push(box(0, 90, 0, w * 0.85, 1, 50, BLACK));
    for (const [x, z] of [[-15, -12], [15, -12], [-15, 12], [15, 12]]) parts.push(cyl(x, 91, z, 8, 0.5, '#555'));
  }
  if (kind === 'oven') parts.push(box(0, 30, d / 2 + 1.5, w - 6, 50, 1, BLACK), box(0, 70, d / 2 + 3, w - 16, 2, 2, STEEL));
  if (kind === 'dw') parts.push(box(0, 12, d / 2 + 1.5, w - 2, 72, 1, STEEL));
  return parts;
}

export function wallCabinet(w: number, c: string): Part[] {
  return cabinet(w, 35, 70, c, w > 50 ? 2 : 1);
}

export function plant(h: number): Part[] {
  return [cyl(0, 0, 0, 16, 30, '#9c6b4a'), sph(0, 30 + h * 0.35, 0, h * 0.3, '#4f8a3f'), sph(8, 30 + h * 0.55, 4, h * 0.22, '#5d9a48'), sph(-8, 30 + h * 0.5, -4, h * 0.2, '#467c37')];
}

export function lamp(h: number): Part[] {
  return [cyl(0, 0, 0, 15, 3, DARK), cyl(0, 3, 0, 1.5, h - 35, DARK), cyl(0, h - 35, 0, 20, 30, '#f5e6c8', 0.9)];
}

export function shiftPart(p: Part, dx: number, dy: number, dz: number): Part {
  return { ...p, p: [p.p[0] + dx, p.p[1] + dy, p.p[2] + dz] } as Part;
}

export function shade(hex: string, k: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(c + (k > 0 ? (255 - c) * k : c * k))));
  const r = f((n >> 16) & 255);
  const g = f((n >> 8) & 255);
  const b = f(n & 255);
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}


/** scaffale a cubi (es. KALLAX): telaio spesso e griglia di vani */
export function cubeShelf(w: number, d: number, h: number, cols: number, rows: number, c: string): Part[] {
  const t = 4;
  const parts: Part[] = [box(0, 0, 0, w, t, d, c), box(0, h - t, 0, w, t, d, c), box(-w / 2 + t / 2, 0, 0, t, h, d, c), box(w / 2 - t / 2, 0, 0, t, h, d, c)];
  for (let i = 1; i < cols; i++) parts.push(box(-w / 2 + (w * i) / cols, t, 0, 1.6, h - 2 * t, d, c));
  for (let j = 1; j < rows; j++) parts.push(box(0, (h * j) / rows, 0, w, 1.6, d, c));
  return parts;
}

/** mobile basso con ante e piano (madia, mobile TV) */
export function lowCabinet(w: number, d: number, h: number, c: string, doors: number, legs = 0): Part[] {
  const parts = cabinet(w, d, h - legs, c, doors).map((p) => shiftPart(p, 0, legs, 0));
  if (legs) for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(box((sx * (w - 8)) / 2, 0, (sz * (d - 8)) / 2, 3, legs, 3, DARK));
  return parts;
}

/** mobile lavabo con lavabo integrato */
export function vanity(w: number, d: number, h: number, c: string, rows = 2): Part[] {
  return [...drawers(w, d, h - 4, c, rows), box(0, h - 4, 0, w, 4, d, CERAMIC), box(0, h - 3.5, 2, w * 0.7, 3.6, d * 0.65, '#e9eef0'), cyl(0, h, -d / 2 + 6, 1.5, 14, STEEL)];
}

/** letto a castello / soppalco semplificato */
export function bunk(w: number, d: number, h: number, c: string): Part[] {
  const parts: Part[] = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(box((sx * (w - 6)) / 2, 0, (sz * (d - 6)) / 2, 5, h, 5, c));
  for (const y of [25, h - 55]) parts.push(box(0, y, 0, w - 4, 8, d - 4, c), box(0, y + 8, 0, w - 10, 14, d - 10, WHITE));
  return parts;
}

/** piatto doccia (filo pavimento/ribassato) con piletta */
export function showerTray(w: number, d: number): Part[] {
  return [box(0, 0, 0, w, 3, d, CERAMIC), box(0, 2.6, 0, w - 6, 0.6, d - 6, '#eef2f3'), cyl(w / 2 - 12, 3, 0, 5, 0.4, STEEL)];
}

/** box doccia: piatto + cristallo sul fronte (e sul lato destro se `corner`) + soffione */
export function showerBox(w: number, d: number, corner: boolean): Part[] {
  const parts = showerTray(w, d);
  parts.push(box(0, 3, d / 2 - 0.5, w, 197, 1, GLASS, 0.3), box(w / 2 - 1, 3, d / 2 - 0.5, 2, 197, 2, STEEL));
  if (corner) parts.push(box(w / 2 - 0.5, 3, 0, 1, 197, d, GLASS, 0.3));
  parts.push(cyl(-w / 2 + 15, 180, -d / 2 + 15, 10, 2, STEEL), box(-w / 2 + 3, 100, -d / 2 + 15, 2, 90, 2, STEEL));
  return parts;
}

/** vasca rettangolare */
export function bathtub(w: number, d: number): Part[] {
  return [box(0, 0, 0, w, 56, d, CERAMIC), box(0, 18, 0, w - 16, 39, d - 16, '#dfeff5'), cyl(-w / 2 + 10, 56, 0, 1.6, 14, STEEL)];
}

/** vasca angolare (forma a quarto di cerchio approssimata) */
export function cornerTub(s: number): Part[] {
  return [
    box(-s / 4, 0, -s / 4, s / 2, 56, s / 2, CERAMIC),
    box(s / 4 - 0.01, 0, -s / 4, s / 2, 56, s / 2, CERAMIC),
    box(-s / 4, 0, s / 4 - 0.01, s / 2, 56, s / 2, CERAMIC),
    cyl(-s / 2 + s * 0.55, 18.1, -s / 2 + s * 0.55, s * 0.36, 38.5, '#dfeff5'),
    cyl(-s / 2 + 12, 56, -s / 2 + 12, 1.6, 14, STEEL),
  ];
}

/** vasca da bagno freestanding (ovale) */
export function freeTub(w: number, d: number): Part[] {
  return [box(0, 0, 0, w - d, 58, d, CERAMIC), cyl(-(w - d) / 2, 0, 0, d / 2, 58, CERAMIC), cyl((w - d) / 2, 0, 0, d / 2, 58, CERAMIC), box(0, 20, 0, w - d, 38.5, d - 14, '#dfeff5'), cyl(-(w - d) / 2, 20, 0, d / 2 - 7, 38.6, '#dfeff5'), cyl((w - d) / 2, 20, 0, d / 2 - 7, 38.6, '#dfeff5')];
}

/** armadio con ante scorrevoli: corpo, binario e ante sovrapposte */
export function slidingWardrobe(w: number, d: number, h: number, c: string): Part[] {
  const n = w > 220 ? 3 : 2;
  const dw = w / n + 2;
  const parts: Part[] = [box(0, 0, -3, w, h, d - 6, c), box(0, h - 6, d / 2 - 3, w, 6, 6, STEEL)];
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (w / n) * (i + 0.5);
    const z = d / 2 - (i % 2 ? 5 : 2);
    parts.push(box(x, 1, z, dw, h - 8, 1.5, shade(c, i % 2 ? -0.06 : -0.02)));
    parts.push(box(x + (i % 2 ? dw / 2 - 4 : -dw / 2 + 4), h * 0.4, z + 1, 2, h * 0.25, 1, STEEL));
  }
  return parts;
}

/**
 * Porta scorrevole doppia a scomparsa (controtelaio tipo Scrigno): l'ingombro è tutto il
 * controtelaio dentro al muro (2 × luce + 10), alto luce + 7 (coprifilo). Le due ante scorrono
 * nelle tasche: `open` 0 = chiusa (si toccano al centro), 1 = tutta dentro al muro.
 * Fuori dalla luce il muro le nasconde.
 */
export function pocketDoubleDoor(L: number, leaf: string, glass = false, trim = leaf, open = 0.5, H = 210, D = 12): Part[] {
  const W = 2 * L + 10;
  const pocket = (W - L) / 2;
  const lw = L / 2 + 4;
  const parts: Part[] = [];
  for (const sx of [-1, 1]) {
    // controtelaio: lamiere sulle due facce della tasca
    for (const sz of [-1, 1]) parts.push(box(sx * (L / 2 + pocket / 2), 0, sz * (D / 2 - 1), pocket, H + 2, 1, '#c9ccd1'));
    // anta: da chiusa (bordo al centro) a tutta nella tasca (bordo a filo dello stipite)
    const x = sx * (lw / 2 + Math.max(0, Math.min(1, open)) * (L / 2));
    if (glass) {
      parts.push(box(x, 1, 0, lw - 6, H - 8, 1, GLASS, 0.35));
      parts.push(box(x - (lw / 2 - 1.5), 0.5, 0, 3, H - 2.5, 3, trim), box(x + (lw / 2 - 1.5), 0.5, 0, 3, H - 2.5, 3, trim));
      parts.push(box(x, 0.5, 0, lw, 4, 3, trim), box(x, H - 6, 0, lw, 4, 3, trim));
    } else parts.push(box(x, 0.5, 0, lw, H - 2.5, 4, leaf));
    // maniglia a incasso vicino al bordo d'attacco, sulle due facce
    for (const sz of [-1, 1]) parts.push(box(x - sx * (lw / 2 - 3), Math.min(95, H * 0.45), sz * 2.3, 2.5, 16, 0.6, STEEL));
    // coprifili verticali sulle due facce del muro
    for (const sz of [-1, 1]) parts.push(box(sx * (L / 2 + 3.5), 0, sz * (D / 2 + 0.5), 7, H + 7, 1, trim));
  }
  // coprifilo orizzontale e cielino del vano
  for (const sz of [-1, 1]) parts.push(box(0, H, sz * (D / 2 + 0.5), L + 14, 7, 1, trim));
  parts.push(box(0, H - 1.5, 0, L, 1.5, D, trim));
  return parts;
}

// --- riscaldamento ------------------------------------------------------------

/** termosifone a elementi (alluminio o ghisa): elementi verticali, collettori in alto e in basso, valvola */
export function radiator(w: number, d: number, h: number, c: string, kind: 'alu' | 'ghisa' = 'alu'): Part[] {
  const pitch = kind === 'ghisa' ? 6 : 8;
  const n = Math.max(2, Math.round(w / pitch));
  const ew = w / n;
  const parts: Part[] = [];
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + ew * (i + 0.5);
    if (kind === 'ghisa') {
      // colonne tonde con piedini
      parts.push(box(x, 6, 0, ew - 1, h - 12, d * 0.45, c), cyl(x, 0, -d / 4, 1.6, h, c), cyl(x, 0, d / 4, 1.6, h, c));
    } else {
      // elemento piatto con alette sul fronte
      parts.push(box(x, 4, 0, ew - 1.2, h - 8, d * 0.5, c), box(x, 6, d / 2 - 1, ew - 1.6, h - 12, 2, shade(c, -0.03)));
    }
  }
  parts.push(box(0, 0, 0, w, 4, d * 0.6, c), box(0, h - 4, 0, w, 4, d * 0.6, c));
  // valvola termostatica a lato
  parts.push(cyl(w / 2 + 2, h - 10, 0, 2, 7, '#e8e8e8'), cyl(w / 2 + 2, h - 3, 0, 2.6, 6, '#f4f4f4'));
  return parts;
}

/** scaldasalviette da bagno: due montanti e tubi orizzontali a gruppi */
export function towelWarmer(w: number, h: number, c: string): Part[] {
  const parts: Part[] = [box(-w / 2 + 1.5, 0, 0, 3, h, 3, c), box(w / 2 - 1.5, 0, 0, 3, h, 3, c)];
  const groups = Math.max(2, Math.round(h / 45));
  const gh = h / groups;
  for (let g = 0; g < groups; g++) for (let k = 0; k < 4; k++) parts.push(box(0, g * gh + 4 + k * ((gh - 14) / 3), 0, w - 3, 2.2, 2.2, c));
  return parts;
}

/** split del condizionatore a parete */
export function splitAc(w: number, d: number, h: number): Part[] {
  return [box(0, 0, 0, w, h, d, '#f6f6f4'), box(0, 2, d / 2 - 0.5, w - 6, 3, 1, '#d6d8da'), box(w / 2 - 10, h - 6, d / 2, 6, 1.2, 0.6, '#5aa0e6')];
}

/** stufa a pellet: corpo, vetro fiamma e top */
export function pelletStove(w: number, d: number, h: number, c: string): Part[] {
  return [
    box(0, 0, 0, w, h - 4, d, c),
    box(0, h - 4, 0, w + 2, 4, d + 2, shade(c, -0.25)),
    box(0, h * 0.35, d / 2, w * 0.6, h * 0.35, 1, '#1a1a1a'),
    box(0, h * 0.4, d / 2 + 0.3, w * 0.4, h * 0.12, 0.6, '#ff8a2b'),
    cyl(0, h, -d / 4, 4, 15, '#3b3f45'),
  ];
}

// --- cucina -----------------------------------------------------------------------

export const WORKTOP = '#d8d4cc';
const BASE_TOP = 90; // piano di lavoro a 90 cm
const WALL_H = 70; // pensili alti 70
const WALL_D = 35;

export interface KitchenOpts {
  /** lavello a destra e piano cottura a sinistra (composizione specchiata) */
  flip?: boolean;
  /** senza pensili (resta la cappa sopra il piano cottura) */
  noUpper?: boolean;
}

type ModKind = 'doors' | 'drawers' | 'sink' | 'dw' | 'hob';

/**
 * Moduli della cucina lineare, da sinistra a destra: lavello, lavastoviglie, piano di lavoro
 * (cassetti e ante), piano cottura con forno sotto, ancora cassetti. I moduli "di riempimento"
 * si dividono lo spazio che avanza in parti uguali da al massimo 60 cm.
 */
export function kitchenModules(W: number): { kind: ModKind; w: number }[] {
  let sink = W >= 240 ? 90 : W >= 170 ? 80 : 60;
  const hob = 60;
  const dw = W >= 240 ? 60 : 0;
  let rest = W - sink - hob - dw;
  if (rest < 0) {
    // cucina cortissima: lavello e fuochi si dividono quello che c'è
    const h = Math.max(20, W / 2);
    return [{ kind: 'sink', w: h }, { kind: 'hob', w: W - h }];
  }
  if (rest > 0 && rest < 30) {
    sink += rest;
    rest = 0;
  }
  const k = rest > 0 ? Math.ceil(rest / 60 - 1e-6) : 0;
  const fw = k ? rest / k : 0;
  const left = k >= 4 ? 1 : 0;
  const right = k >= 2 ? 1 : 0;
  const mid = k - left - right;
  const mods: { kind: ModKind; w: number }[] = [];
  for (let i = 0; i < left; i++) mods.push({ kind: 'doors', w: fw });
  mods.push({ kind: 'sink', w: sink });
  if (dw) mods.push({ kind: 'dw', w: dw });
  for (let i = 0; i < mid; i++) mods.push({ kind: i === 0 ? 'drawers' : 'doors', w: fw });
  mods.push({ kind: 'hob', w: hob });
  for (let i = 0; i < right; i++) mods.push({ kind: 'drawers', w: fw });
  return mods;
}

/** frontale (anta o cassetto) con maniglia a barra orizzontale */
function front(x: number, y: number, z: number, w: number, h: number, c: string, handleY: number | null = y + h - 6): Part[] {
  const parts: Part[] = [box(x, y, z, w - 0.6, h - 0.6, 1.8, shade(c, -0.04))];
  if (handleY !== null) parts.push(box(x, handleY, z + 1.6, Math.min(32, w * 0.55), 1.2, 1.4, STEEL));
  return parts;
}

/**
 * Cucina lineare completa alle misure reali: zoccolo, basi da 90 col piano di lavoro, schienale,
 * pensili (in alto fino all'altezza H) e cappa a camino sopra i fuochi.
 * x = lunghezza, origine al centro, z+ = fronte. Ricostruita a ogni cambio di misura (non scala).
 */
export function linearKitchen(W: number, D: number, H: number, c: string, opts: KitchenOpts = {}): Part[] {
  const zf = D / 2 + 0.9; // fronti a filo del corpo
  const parts: Part[] = [
    box(0, 0, -3, W, 10, D - 6, BLACK), // zoccolo arretrato
    box(0, 10, -1, W, 76, D - 2, c), // corpi
    box(0, 86, 1, W, 4, D + 2, WORKTOP), // piano di lavoro (sporge 2 cm)
  ];
  const wallBottom = H - WALL_H;
  const upper = H - BASE_TOP >= WALL_H + 40;
  const zb = -D / 2 + WALL_D / 2; // pensili contro il muro
  if (upper) parts.push(box(0, BASE_TOP, -D / 2 + 0.5, W, wallBottom - BASE_TOP, 1, shade(WORKTOP, 0.08))); // schienale
  const flip = opts.flip ? -1 : 1;
  let x0 = -W / 2;
  for (const m of kitchenModules(W)) {
    const cx = flip * (x0 + m.w / 2);
    const w = m.w;
    x0 += m.w;
    if (m.kind === 'drawers') {
      for (const [y, h] of [[10.5, 30], [40.5, 25], [65.5, 20.5]]) parts.push(...front(cx, y, zf, w, h, c));
    } else if (m.kind === 'dw') {
      parts.push(...front(cx, 10.5, zf, w, 75.5, c)); // lavastoviglie a scomparsa: un'anta sola
    } else if (m.kind === 'hob') {
      // forno da incasso sotto i fuochi, cassetto in basso
      parts.push(...front(cx, 10.5, zf, w, 16, c));
      parts.push(box(cx, 27, zf, w - 1, 58.5, 1.8, BLACK), box(cx, 36, zf + 1, w - 8, 36, 0.4, '#3a3d42'), box(cx, 77, zf + 1.6, w - 14, 1.6, 2, STEEL));
      parts.push(box(cx, 90, 2, w * 0.9, 0.8, 50, BLACK));
      for (const [dx, dz] of [[-0.25, -12], [0.25, -12], [-0.25, 12], [0.25, 12]]) parts.push(cyl(cx + dx * w, 90.8, 2 + dz, dz < 0 ? 9 : 7, 0.4, '#4a4d52'));
    } else {
      const n = w > 50 ? 2 : 1;
      for (let i = 0; i < n; i++) parts.push(...front(cx - w / 2 + (w / n) * (i + 0.5), 10.5, zf, w / n, 75.5, c));
      if (m.kind === 'sink') {
        parts.push(box(cx, 86.4, 4, Math.min(w - 12, 80), 3.8, 42, STEEL), box(cx, 86.6, 4, Math.min(w - 16, 76), 3.8, 38, '#9ea3a8'));
        parts.push(cyl(cx, 90, -D / 2 + 9, 1.6, 26, STEEL), box(cx, 113, -D / 2 + 15, 2.4, 2.4, 14, STEEL));
      }
    }
    // in alto: cappa sopra i fuochi, pensili sul resto
    if (m.kind === 'hob') {
      const hb = upper ? wallBottom : Math.min(H - 30, 155);
      parts.push(box(cx, hb, -D / 2 + 25, Math.max(w, 60), 6, 50, STEEL), box(cx, hb + 6, -D / 2 + 14, 28, H - hb - 6, 26, STEEL));
    } else if (upper && !opts.noUpper) {
      parts.push(box(cx, wallBottom, zb, w, WALL_H, WALL_D, c));
      const n = w > 50 ? 2 : 1;
      for (let i = 0; i < n; i++) parts.push(...front(cx - w / 2 + (w / n) * (i + 0.5), wallBottom, WALL_D / 2 + zb + 0.9, w / n, WALL_H, c, wallBottom + 5));
    }
  }
  return parts;
}

/** colonna forno: cassetti in basso, forno e microonde a colonna, anta sopra */
export function ovenColumn(w: number, d: number, h: number, c: string): Part[] {
  const zf = d / 2 + 0.9;
  const parts: Part[] = [box(0, 0, -3, w, 10, d - 6, BLACK), box(0, 10, -1, w, h - 10, d - 2, c)];
  parts.push(...front(0, 10.5, zf, w, 34, c), ...front(0, 44.5, zf, w, 30, c));
  // forno 60 × 60
  parts.push(box(0, 75, zf, w - 1, 59, 1.8, BLACK), box(0, 84, zf + 1, w - 8, 36, 0.4, '#3a3d42'), box(0, 126, zf + 1.6, w - 14, 1.6, 2, STEEL), box(0, 129.5, zf + 1, w - 20, 2.5, 0.4, '#6fb3d9'));
  // microonde / combinato 45
  parts.push(box(0, 134, zf, w - 1, 45, 1.8, BLACK), box(-4, 139, zf + 1, w - 20, 32, 0.4, '#3a3d42'), box(w / 2 - 7, 140, zf + 1, 6, 32, 0.4, '#55595e'));
  // anta in alto
  if (h - 179 > 15) parts.push(...front(0, 179, zf, w, h - 179, c, 183));
  return parts;
}

/** colonna frigo da incasso: due ante (frigo sopra, freezer sotto) */
export function fridgeColumn(w: number, d: number, h: number, c: string): Part[] {
  const zf = d / 2 + 0.9;
  const parts: Part[] = [box(0, 0, -3, w, 10, d - 6, BLACK), box(0, 10, -1, w, h - 10, d - 2, c)];
  const split = 10 + (h - 10) * 0.36;
  parts.push(box(0, 10.5, zf, w - 0.6, split - 10.8, 1.8, shade(c, -0.04)), box(w / 2 - 5, split - 30, zf + 1.6, 1.4, 22, 1.4, STEEL));
  parts.push(box(0, split + 0.3, zf, w - 0.6, h - split - 0.6, 1.8, shade(c, -0.04)), box(w / 2 - 5, split + 8, zf + 1.6, 1.4, 30, 1.4, STEEL));
  return parts;
}

/** vetrinetta: base chiusa, vetrina con ripiani e piatti, ante a vetro col telaio */
export function displayCabinet(w: number, d: number, h: number, c: string, wall = false): Part[] {
  const t = 2;
  const parts: Part[] = [];
  const baseH = wall ? 0 : 10;
  const lowH = wall ? 0 : Math.min(80, h * 0.38);
  const y0 = baseH + lowH; // inizio vetrina
  if (!wall) {
    parts.push(box(0, 0, -2, w - 4, baseH, d - 6, shade(c, -0.25)));
    parts.push(box(0, baseH, 0, w, lowH, d, c));
    const n = w > 60 ? 2 : 1;
    for (let i = 0; i < n; i++) parts.push(...front(-w / 2 + (w / n) * (i + 0.5), baseH + 0.5, d / 2 + 0.9, w / n, lowH - 1, c, baseH + lowH - 8));
  }
  // cassa della vetrina: fianchi, cielo, fondo, schiena
  const top = h;
  parts.push(box(-w / 2 + t / 2, y0, 0, t, top - y0, d, c), box(w / 2 - t / 2, y0, 0, t, top - y0, d, c), box(0, top - t, 0, w, t, d, c), box(0, y0, 0, w, t, d, c), box(0, y0, -d / 2 + 0.5, w - 2 * t, top - y0, 1, shade(c, 0.06)));
  const rows = Math.max(2, Math.round((top - y0) / 38));
  const rh = (top - y0 - t) / rows;
  const cols = ['#f7f6f2', '#d9e4ea', '#e8dccb'];
  for (let r = 1; r <= rows; r++) {
    const y = y0 + rh * r - (r === rows ? 0 : 0.8);
    if (r < rows) parts.push(box(0, y, 0, w - 2 * t, 0.8, d - 3, GLASS, 0.5));
    // pile di piatti e bicchieri sul ripiano sotto
    const yb = y0 + rh * (r - 1) + (r === 1 ? t : 0.8);
    const k = Math.max(1, Math.floor((w - 8) / 24));
    const cw = (w - 2 * t) / k;
    for (let i = 0; i < k; i++) {
      const x = -w / 2 + t + cw * (i + 0.5);
      if ((i + r) % 2) parts.push(cyl(x - cw * 0.2, yb, -2, 3, Math.min(12, rh * 0.45), GLASS, 0.6), cyl(x + cw * 0.2, yb, 2, 3, Math.min(9, rh * 0.35), GLASS, 0.6));
      else parts.push(cyl(x, yb, -1, Math.min(11, cw / 2 - 1.5, d / 2 - 4), Math.min(6, rh * 0.25), cols[(i + r) % cols.length]));
    }
  }
  // ante a vetro col telaio
  const n = w > 60 ? 2 : 1;
  const dw = w / n;
  const zf = d / 2 + 0.9;
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + dw * (i + 0.5);
    const hh = top - y0;
    parts.push(box(x, y0 + 0.5, zf, dw - 1, hh - 1, 0.6, GLASS, 0.25));
    parts.push(box(x - dw / 2 + 2, y0 + 0.5, zf, 3, hh - 1, 1.8, c), box(x + dw / 2 - 2, y0 + 0.5, zf, 3, hh - 1, 1.8, c), box(x, y0 + 0.5, zf, dw - 1, 3, 1.8, c), box(x, top - 3.5, zf, dw - 1, 3, 1.8, c));
    parts.push(box(x + (i % 2 ? -1 : 1) * (dw / 2 - 6), y0 + (wall ? 4 : hh * 0.45), zf + 1.6, 1.4, wall ? 1.4 : 14, 1.4, STEEL));
  }
  return parts;
}
