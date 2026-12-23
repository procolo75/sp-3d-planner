import { describe, expect, it } from 'vitest';
import raw from '../colors/sikkens5051.json';
import { loadDeck, searchDeck } from '../colors/decks';
import { mapToProject } from '../import/mapJson';
import { buildWallGeometry, splitWallFaces } from '../three/wallGeometry';
import { derive } from './derived';
import { add, mul, pointInPolygon } from './geom';
import { draft, mergeCollinearAt, normalize, splitWall } from './ops';
import { paintFaces, paintOf, roomFaces, viewPoint } from './paint';
import type { Paint, Project } from './types';

const RED: Paint = { deck: 'sikkens-5051', code: 'R', hex: '#aa0000' };
const BLUE: Paint = { deck: 'sikkens-5051', code: 'B', hex: '#0000aa' };

/** due stanze affiancate con il muro x=400 in comune, più un muretto dentro quella di sinistra */
const house = (extra: { da: [number, number]; a: [number, number] }[] = []) =>
  mapToProject({
    muri: [
      { da: [0, 0], a: [1000, 0] },
      { da: [1000, 0], a: [1000, 300] },
      { da: [1000, 300], a: [0, 300] },
      { da: [0, 300], a: [0, 0] },
      { da: [400, 300], a: [400, 0] },
      ...extra,
    ],
    porte: [{ pos: [400, 150] }],
  }).project;
const roomAt = (p: Project, x: number, y: number) => {
  const { rooms } = derive(p);
  const r = rooms.find((q) => pointInPolygon({ x, y }, q.poly))!;
  return { r, faces: roomFaces(p, r, rooms) };
};
const shared = (p: Project, x: number) => roomAt(p, x, 150).faces.find((f) => f.openings.length)!;

describe('tinte delle pareti', () => {
  it('quattro pareti per stanza, rivolte verso l’interno', () => {
    const p = house();
    for (const x of [100, 700]) {
      const { r, faces } = roomAt(p, x, 150);
      expect(faces).toHaveLength(4);
      for (const f of faces) expect(pointInPolygon(add(mul(add(f.a, f.b), 0.5), mul(f.normal, 5)), r.poly)).toBe(true);
    }
  });

  it('il muro in comune ha due facce indipendenti', () => {
    const p0 = house();
    const l = shared(p0, 100);
    const r = shared(p0, 700);
    expect(l.refs[0].wallId).toBe(r.refs[0].wallId);
    expect(l.refs[0].side).not.toBe(r.refs[0].side);
    const p = paintFaces(paintFaces(p0, l.refs, RED), r.refs, BLUE);
    const w = p.walls[l.refs[0].wallId];
    expect(paintOf(w, l.refs[0].side)).toEqual(RED);
    expect(paintOf(w, r.refs[0].side)).toEqual(BLUE);
    expect(p0.walls[w.id].paintL).toBeUndefined();
    const back = paintFaces(p, l.refs, undefined).walls[w.id];
    expect(paintOf(back, l.refs[0].side)).toBeUndefined();
  });

  it('la faccia L sta dal lato perp(a→b), come nella geometria 3D', () => {
    const p = house();
    const f = shared(p, 100);
    const w = p.walls[f.refs[0].wallId];
    const goesDown = p.nodes[w.b].y > p.nodes[w.a].y;
    // perp di (0,1) è (-1,0): verso sinistra
    expect(f.refs[0].side).toBe(goesDown ? 'L' : 'R');
  });

  it('le facce 3D sono sui due lati del muro e insieme fanno tutto il muro', () => {
    const p = house();
    const f = shared(p, 100);
    const w = p.walls[f.refs[0].wallId];
    const g = buildWallGeometry(p, w, derive(p).corners.get(w.id)!, Object.values(p.openings), false, false);
    const parts = splitWallFaces(g);
    expect(parts.reduce((n, x) => n + x.getAttribute('position').count, 0)).toBe(g.getAttribute('position').count);
    const xs = (i: number) => [...parts[i].getAttribute('position').array].filter((_, k) => k % 3 === 0);
    const left = f.refs[0].side === 'L' ? 0 : 1;
    expect(xs(left).every((x) => x < 4)).toBe(true);
    expect(xs(1 - left).every((x) => x > 4)).toBe(true);
  });

  it('dal punto di vista dall’alto si vedono tutte le pareti, anche in una stanza a L', () => {
    const front = (q: { x: number; y: number }, fs: ReturnType<typeof roomFaces>) => Math.min(...fs.map((f) => (q.x - f.a.x) * f.normal.x + (q.y - f.a.y) * f.normal.y));
    const rect = roomAt(house(), 100, 150);
    expect(viewPoint(rect.r.poly, rect.faces)).toEqual({ x: 200, y: 150 });
    const pts: [number, number][] = [[0, 0], [600, 0], [600, 250], [300, 250], [300, 450], [0, 450]];
    const elle = roomAt(mapToProject({ muri: pts.map((q, i) => ({ da: q, a: pts[(i + 1) % 6] })) }).project, 100, 100);
    expect(elle.faces).toHaveLength(6);
    expect(front(viewPoint(elle.r.poly, elle.faces), elle.faces)).toBeGreaterThan(80);
  });

  it('un muretto dentro la stanza si dipinge su entrambi i lati', () => {
    const faces = roomAt(house([{ da: [200, 0], a: [200, 120] }]), 100, 200).faces;
    expect(faces.filter((f) => f.inner)).toHaveLength(2);
    expect(faces.filter((f) => !f.inner)).toHaveLength(4);
  });

  it('dividendo e riunendo un muro le tinte restano sulla faccia giusta, anche con versi opposti', () => {
    const p0 = house();
    const f = shared(p0, 100);
    const p = draft(paintFaces(p0, f.refs, RED));
    const nid = splitWall(p, f.refs[0].wallId, { x: 400, y: 60 });
    const one = Object.values(p.walls).find((w) => w.a === nid)!;
    p.walls[one.id] = { ...one, a: one.b, b: one.a, paintL: one.paintR, paintR: one.paintL };
    for (const o of Object.values(p.openings)) delete p.openings[o.id];
    expect(roomAt(p, 100, 150).faces.flatMap((x) => x.refs).filter((r) => paintOf(p.walls[r.wallId], r.side)?.code === 'R')).toHaveLength(2);
    mergeCollinearAt(p, nid);
    normalize(p);
    expect(p.nodes[nid]).toBeUndefined();
    const left = roomAt(p, 100, 150).faces.flatMap((x) => x.refs).filter((r) => paintOf(p.walls[r.wallId], r.side));
    const right = roomAt(p, 700, 150).faces.flatMap((x) => x.refs).filter((r) => paintOf(p.walls[r.wallId], r.side));
    expect([left.length, right.length]).toEqual([1, 0]);
  });
});

describe('mazzetta Sikkens 5051', () => {
  it('codici unici e colori validi', () => {
    const all = raw.families.flatMap((f) => f.colors);
    expect(all.length).toBeGreaterThan(1500);
    expect(new Set(all.map((c) => c[0])).size).toBe(all.length);
    for (const [code, hex] of all) {
      expect(code).toMatch(/^[A-Z][0-9N]\.\d\d\.\d\d$/);
      expect(hex).toMatch(/^[0-9A-F]{6}$/);
    }
  });
  it('si cerca anche senza punti e in minuscolo', async () => {
    const d = await loadDeck('sikkens-5051');
    const c = d.families[0].colors[0];
    expect(searchDeck(d, c.code.replaceAll('.', '').toLowerCase()).map((x) => x.code)).toEqual([c.code]);
  });
});
