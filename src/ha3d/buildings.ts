// Edifici staccati della stessa mappa (casa, garage…): riconoscimento, nomi e progetto ridotto a uno solo. Funzioni pure.
import type { Derived } from '../model/derived';
import { labelPoint, pointInPolygon, polygonArea, projectOnSegment, type V } from '../model/geom';
import type { HaBuilding, ID, Project } from '../model/types';

export interface Building {
  key: string;
  name: string;
  /** quello che la card mostra all'apertura */
  main: boolean;
  /** contorno esterno */
  poly: V[];
  /** punto interno, a cui si aggancia il nome scelto */
  at: V;
  /** nome e scelta salvati nel progetto */
  saved?: HaBuilding;
}

/** 0 se il punto è dentro, altrimenti la distanza dal bordo */
function distanceTo(q: V, poly: V[]) {
  if (pointInPolygon(q, poly)) return 0;
  return Math.min(...poly.map((a, i) => projectOnSegment(q, a, poly[(i + 1) % poly.length]).dist));
}
const nearest = (q: V, list: Building[]) => list.reduce((a, b) => (distanceTo(q, b.poly) < distanceTo(q, a.poly) ? b : a));
const inside = (a: V[], b: V[]) => a !== b && a.every((q) => pointInPolygon(q, b));

/** contorni degli edifici. Un recinto (contiene edifici e attorno c'è solo spazio esterno) non conta: contano quelli dentro */
function buildingOutlines(p: Project, der: Derived): V[][] {
  const labels = Object.values(p.labels);
  const open = (list: V[][]): V[][] =>
    list
      .filter((o) => !list.some((x) => inside(o, x)))
      .flatMap((o) => {
        const within = list.filter((x) => inside(x, o));
        if (!within.length) return [o];
        const free = (q: V) => !within.some((x) => pointInPolygon(q, x));
        const rooms = der.rooms.filter((r) => r.poly.every((q) => free(q) && (o.some((k) => k.x === q.x && k.y === q.y) || pointInPolygon(q, o))));
        // le etichette dentro gli edifici non dicono niente del cortile
        const yard = rooms.every((r) => {
          const own = labels.filter((l) => pointInPolygon(l, r.poly) && free(l));
          return own.every((l) => l.outdoor);
        });
        return yard ? open(within) : [o];
      });
  return open(der.outlines);
}

/** edifici staccati, dal più grande. Con un solo edificio non c'è niente da scegliere */
export function buildingsOf(p: Project, der: Derived): Building[] {
  const list = buildingOutlines(p, der).sort((a, b) => Math.abs(polygonArea(b)) - Math.abs(polygonArea(a)));
  const saved = list.map((poly) => (p.haBuildings ?? []).find((b) => pointInPolygon(b, poly)));
  const main = Math.max(0, saved.findIndex((s) => s?.main));
  return list.map((poly, i) => {
    const at = labelPoint(poly);
    const rooms = der.rooms.filter((r) => pointInPolygon(der.roomLabelPos.get(r.key)!, poly));
    const only = rooms.length === 1 ? der.roomLabel.get(rooms[0].key)?.name : undefined;
    return { key: `${Math.round(at.x)},${Math.round(at.y)}`, name: saved[i]?.name || only || (i ? `Edificio ${i + 1}` : 'Casa'), main: i === main, poly, at, saved: saved[i] };
  });
}

/** elenco da salvare dopo aver cambiato nome o scelto il principale */
export function withBuilding(list: Building[], key: string, patch: { name?: string; main?: true }, newId: () => ID): HaBuilding[] {
  return list.flatMap((b) => {
    const mine = b.key === key;
    const name = mine && 'name' in patch ? patch.name : b.saved?.name;
    // il principale è uno solo; se nessuno è stato scelto resta il più grande
    const main = patch.main ? mine : !!b.saved?.main;
    if (!name && !main) return [];
    return [{ id: b.saved?.id ?? newId(), x: b.saved?.x ?? b.at.x, y: b.saved?.y ?? b.at.y, ...(name ? { name } : {}), ...(main ? { main } : {}) }];
  });
}

const keep = <T>(t: Record<ID, T> | undefined, f: (x: T) => boolean) => Object.fromEntries(Object.entries(t ?? {}).filter(([, x]) => f(x)));

/** il progetto con un solo edificio. Quello che sta fuori dai muri va con l'edificio più vicino */
export function onlyBuilding(p: Project, list: Building[], key: string, der: Derived): Project {
  const b = list.find((x) => x.key === key)!;
  // gruppi di muri collegati
  const group = new Map<ID, ID>();
  const root = (n: ID): ID => {
    const up = group.get(n) ?? n;
    return up === n ? n : root(up);
  };
  for (const w of Object.values(p.walls)) group.set(root(w.a), root(w.b));
  const at = (poly: V[], n: V) => poly.some((q) => q.x === n.x && q.y === n.y);
  const owner = new Map<ID, Building | null>();
  const fences = der.outlines.filter((o) => list.some((x) => inside(x.poly, o)));
  for (const n of Object.values(p.nodes)) {
    const x = list.find((k) => at(k.poly, n));
    if (x) owner.set(root(n.id), x);
    else if (fences.some((o) => at(o, n))) owner.set(root(n.id), null);
  }
  // muri che non chiudono niente (o chiusi dentro l'edificio)
  for (const n of Object.values(p.nodes)) if (!owner.has(root(n.id))) owner.set(root(n.id), nearest(n, list));

  const near = (q: V) => nearest(q, list) === b;
  const walls = keep(p.walls, (w) => owner.get(root(w.a)) === b);
  return {
    ...p,
    walls,
    nodes: keep(p.nodes, (n) => owner.get(root(n.id)) === b),
    openings: keep(p.openings, (o) => o.wallId in walls),
    items: keep(p.items, near),
    labels: keep(p.labels, (l) => pointInPolygon(l, b.poly)),
    lights: keep(p.lights, near),
    sensors: keep(p.sensors, near),
    cameras: keep(p.cameras, near),
  };
}
