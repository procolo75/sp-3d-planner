// Tinte delle pareti, stanza per stanza: ogni muro ha due facce e ognuna può avere la sua tinta.
import { add, mul, norm, perp, pointInPolygon, polygonArea, roomSides, sub, type Room, type V } from './geom';
import { roomWalls } from './derived';
import type { ID, OpeningType, Paint, Project, Wall } from './types';

/** faccia di un muro: L = a + perp(dir), R = a − perp(dir) (come in WallCorners) */
export type WallSide = 'L' | 'R';
export interface FaceRef {
  wallId: ID;
  side: WallSide;
}

/** una parete vista da dentro la stanza (anche formata da più muri allineati) */
export interface RoomFace {
  key: string;
  name: string;
  refs: FaceRef[];
  a: V;
  b: V;
  len: number;
  /** direzione verso l'interno della stanza */
  normal: V;
  /** muretto o tramezzo dentro la stanza: se ne vedono entrambe le facce */
  inner: boolean;
  openings: OpeningType[];
}

export const paintOf = (w: Wall | undefined, side: WallSide): Paint | undefined => (side === 'L' ? w?.paintL : w?.paintR);

function withPaint(w: Wall, side: WallSide, paint: Paint | undefined): Wall {
  const out = { ...w };
  const k = side === 'L' ? 'paintL' : 'paintR';
  if (paint) out[k] = paint;
  else delete out[k];
  return out;
}

/** copia del progetto con la tinta data (undefined = senza tinta) sulle facce indicate */
export function paintFaces(p: Project, refs: FaceRef[], paint: Paint | undefined): Project {
  const walls = { ...p.walls };
  for (const r of refs) if (walls[r.wallId]) walls[r.wallId] = withPaint(walls[r.wallId], r.side, paint);
  return { ...p, walls };
}

/**
 * Punto (in pianta) sopra cui mettersi per vedere tutte le pareti dall'alto: il centro della stanza se sta
 * davanti a tutte, altrimenti (stanze a L…) il punto più vicino al centro che ci riesce, o ci va più vicino.
 */
export function viewPoint(poly: V[], faces: RoomFace[]): V {
  const xs = poly.map((q) => q.x);
  const ys = poly.map((q) => q.y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const c = { x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
  const walls = faces.filter((f) => !f.inner);
  /** distanza dalla parete più sfavorevole (negativa = la si vede da dietro); oltre 1 m non conta più */
  const front = (q: V) => Math.min(100, ...walls.map((f) => (q.x - f.a.x) * f.normal.x + (q.y - f.a.y) * f.normal.y));
  const score = (q: V) => front(q) - Math.hypot(q.x - c.x, q.y - c.y) / 100;
  let best = c;
  const N = 24;
  for (let i = 1; i < N; i++)
    for (let j = 1; j < N; j++) {
      const q = { x: x0 + ((x1 - x0) * i) / N, y: y0 + ((y1 - y0) * j) / N };
      if (score(q) > score(best)) best = q;
    }
  return best;
}

/** pareti della stanza, nell'ordine in cui si incontrano, più le facce dei muretti che ci stanno dentro */
export function roomFaces(p: Project, room: Room, rooms: Room[]): RoomFace[] {
  const opsOf = (ids: ID[]) => Object.values(p.openings).filter((o) => ids.includes(o.wallId)).map((o) => o.type);
  const between = new Map<string, Wall>();
  for (const w of Object.values(p.walls)) {
    between.set(w.a + '>' + w.b, w);
    between.set(w.b + '>' + w.a, w);
  }
  const sign = polygonArea(room.poly) > 0 ? 1 : -1;
  const faces: RoomFace[] = roomSides(room).map((s, i) => {
    const refs: FaceRef[] = [];
    for (const [u, v] of s.edges) {
      const w = between.get(u + '>' + v);
      if (w) refs.push({ wallId: w.id, side: (w.a === u) === (sign > 0) ? 'L' : 'R' });
    }
    return { key: refs.map((r) => r.wallId + r.side).join(), name: `Parete ${i + 1}`, refs, a: s.a, b: s.b, len: s.len, normal: mul(perp(norm(sub(s.b, s.a))), sign), inner: false, openings: opsOf(refs.map((r) => r.wallId)) };
  });
  const border = roomWalls(p, room);
  let n = 0;
  for (const w of Object.values(p.walls)) {
    const a = p.nodes[w.a];
    const b = p.nodes[w.b];
    const mid = mul(add(a, b), 0.5);
    if (border.has(w.id) || !pointInPolygon(mid, room.poly)) continue;
    const nrm = perp(norm(sub(b, a)));
    const sides = (['L', 'R'] as const).filter((side) => {
      const q = add(mid, mul(nrm, side === 'L' ? 1 : -1));
      // la faccia che guarda in una stanza più piccola (es. casa dentro un recinto) è di quella stanza
      return !rooms.some((r) => r.key !== room.key && r.area < room.area && pointInPolygon(q, r.poly));
    });
    if (!sides.length) continue;
    n++;
    for (const side of sides)
      faces.push({ key: w.id + side, name: `Muretto ${n}` + (sides.length > 1 ? (side === 'L' ? ' · lato A' : ' · lato B') : ''), refs: [{ wallId: w.id, side }], a, b, len: Math.hypot(b.x - a.x, b.y - a.y), normal: side === 'L' ? nrm : mul(nrm, -1), inner: true, openings: opsOf([w.id]) });
  }
  return faces;
}
