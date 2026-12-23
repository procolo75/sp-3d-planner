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
