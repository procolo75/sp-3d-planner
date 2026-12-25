// Costruisce la casa 3D per la card di Home Assistant partendo dal progetto del planner.
// Pensata per tablet lenti (es. Fire HD 10): tutto ciò che non si muove viene unito in poche mesh, una o due
// per stanza, con i colori nei vertici. Le luci illuminano solo la loro stanza (vedi material.ts).
import * as THREE from 'three';
import { CATALOG_BY_ID, itemParts, shade, type Part } from '../catalog/catalog';
import { derive, isOutdoor, type Derived } from '../model/derived';
import { add, dist, mul, norm, perp, pointInPolygon, polygonArea, sub, type Room, type V } from '../model/geom';
import { degree } from '../model/ops';
import { closeAllDoors, pocketOpenings } from '../model/pocketDoors';
import type { Item, Light, Opening, Project } from '../model/types';
import { buildFloorGeometry, buildWallGeometry, S } from '../three/wallGeometry';
import { floorSurface, partSurface } from '../three/textures';
import { lookOf, SURFACE, type CardStyle } from './looks';
import { houseMaterial, lampUniforms, type LampUniforms } from './material';

/** altezza dei muri tagliati (cm), come «Muri bassi» del planner */
export const LOW_WALL = 110;

/** chiave dell'esterno e di tutto ciò che non sta in una stanza */
export const OUTSIDE = '';

const WALL = '#f4f1ec';
const IDENTITY = new THREE.Matrix4();

const edgeCache = new WeakMap<THREE.BufferGeometry, THREE.EdgesGeometry>();

/** accumula geometrie colorate in un'unica mesh */
export class Batch {
  private pos: number[] = [];
  private nrm: number[] = [];
  private col: number[] = [];
  private idx: number[] = [];
  private static v = new THREE.Vector3();
  private static nm = new THREE.Matrix3();
  /** contorni: coppie di punti (solo per gli stili che li disegnano) */
  readonly lines: number[] = [];
  private edges: boolean;

  constructor(edges = false) {
    this.edges = edges;
  }

  get empty() {
    return !this.idx.length;
  }
  get triangles() {
    return this.idx.length / 3;
  }

  add(g: THREE.BufferGeometry, m: THREE.Matrix4, color: string, alpha = 1, range?: { start: number; count: number }) {
    const P = g.getAttribute('position');
    const N = g.getAttribute('normal');
    const I = g.getIndex();
    const base = this.pos.length / 3;
    const c = rgb(color);
    const v = Batch.v;
    const nm = Batch.nm.getNormalMatrix(m);
    const from = range && !I ? range.start : 0;
    const to = range && !I ? range.start + range.count : P.count;
    for (let i = from; i < to; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m);
      this.pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
      this.nrm.push(v.x, v.y, v.z);
      this.col.push(c[0], c[1], c[2], alpha);
    }
    if (!range) this.outline(g, m);
    if (I) for (let i = 0; i < I.count; i++) this.idx.push(base + I.getX(i));
    else for (let i = 0; i < to - from; i++) this.idx.push(base + i);
  }

  /** aggiunge i contorni di una geometria */
  outline(g: THREE.BufferGeometry, m: THREE.Matrix4) {
    if (!this.edges) return;
    let e = edgeCache.get(g);
    if (!e) edgeCache.set(g, (e = new THREE.EdgesGeometry(g, 40)));
    const P = e.getAttribute('position');
    for (let i = 0; i < P.count; i++) {
      Batch.v.fromBufferAttribute(P, i).applyMatrix4(m);
      this.lines.push(Batch.v.x, Batch.v.y, Batch.v.z);
    }
  }

  /** quadrilatero orizzontale sfumato (ombre di contatto): un'opacità per vertice */
  shadowQuad(pts: V[], alphas: number[], y: number) {
    const base = this.pos.length / 3;
    pts.forEach((q, i) => {
      this.pos.push(q.x * S, y, q.y * S);
      this.nrm.push(0, 1, 0);
      this.col.push(0, 0, 0, alphas[i]);
    });
    this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  /** copia tutto in un altro accumulatore */
  appendTo(b: Batch) {
    const base = b.pos.length / 3;
    for (const x of this.pos) b.pos.push(x);
    for (const x of this.nrm) b.nrm.push(x);
    for (const x of this.col) b.col.push(x);
    for (const i of this.idx) b.idx.push(base + i);
    for (const x of this.lines) b.lines.push(x);
  }

  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(this.nrm.map((x) => Math.round(x * 127))), 3, true));
    g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(this.col.map((x) => Math.round(Math.max(0, Math.min(1, x)) * 255))), 4, true));
    const n = this.pos.length / 3;
    g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(this.idx) : new Uint16Array(this.idx), 1));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

const rgbCache = new Map<string, [number, number, number]>();
/** #rrggbb → componenti 0…1 (sRGB: la conversione la fa lo shader) */
function rgb(hex: string): [number, number, number] {
  let c = rgbCache.get(hex);
  if (!c) {
    const x = new THREE.Color().setStyle(hex, THREE.LinearSRGBColorSpace);
    rgbCache.set(hex, (c = [x.r, x.g, x.b]));
  }
  return c;
}

// --- parti dei mobili: versioni leggere (niente spigoli smussati, facce sotto o lati superflui) ---
const partGeo = new Map<string, THREE.BufferGeometry>();
function lightGeometry(pt: Part): THREE.BufferGeometry {
  // geometria unitaria, scalata dalla matrice: ne bastano tre per tutti i mobili
  let g = partGeo.get(pt.t);
  if (!g) {
    if (pt.t === 'box') {
      g = new THREE.BoxGeometry(1, 1, 1);
      // senza la faccia di sotto: non si vede mai
      const I = g.getIndex()!;
      const keep: number[] = [];
      for (let i = 0; i < I.count; i++) if (i < 18 || i >= 24) keep.push(I.getX(i));
      g.setIndex(keep);
    } else if (pt.t === 'cyl') g = new THREE.CylinderGeometry(1, 1, 1, 14);
    else g = new THREE.SphereGeometry(1, 10, 7);
    partGeo.set(pt.t, g);
  }
  return g;
}
function partMatrix(pt: Part): THREE.Matrix4 {
  const s = pt.t === 'box' ? pt.s : pt.t === 'cyl' ? [pt.r, pt.h, pt.r] : [pt.r, pt.r, pt.r];
  return new THREE.Matrix4().compose(new THREE.Vector3(pt.p[0] * S, pt.p[1] * S, pt.p[2] * S), new THREE.Quaternion(), new THREE.Vector3(s[0] * S, s[1] * S, s[2] * S));
}

/** scatola (cm) centrata in p */
function addBox(b: Batch, m: THREE.Matrix4, p: [number, number, number], s: [number, number, number], c: string, alpha = 1) {
  const pt: Part = { t: 'box', p, s, c };
  b.add(lightGeometry(pt), new THREE.Matrix4().multiplyMatrices(m, partMatrix(pt)), c, alpha);
}

/** opaco e vetro di uno stesso oggetto */
interface Pair {
  solid: Batch;
  glass: Batch;
}
const pair = (edges: boolean): Pair => ({ solid: new Batch(edges), glass: new Batch(edges) });

export interface HouseRoom {
  key: string;
  name: string;
  poly: V[];
  center: V;
  outdoor: boolean;
  lights: Light[];
  lamps: LampUniforms;
}

/** porta, portone o finestra collegata a un sensore: si muove e si colora */
export interface Contact {
  opening: Opening;
  /** 0 = chiusa … 1 = aperta */
  apply(open: number): void;
  setAlarm(k: number): void;
  /** pezzi che si muovono */
  objs: THREE.Object3D[];
  /** ingombro in coordinate del mondo (per il tocco) */
  box: THREE.Box3;
}

export interface Shell {
  group: THREE.Group;
  contacts: Map<string, Contact>;
}

export interface House {
  root: THREE.Group;
  project: Project;
  derived: Derived;
  rooms: HouseRoom[];
  /** luci fuori da ogni stanza */
  outside: LampUniforms;
  bounds: THREE.Box3;
  /** muri e aperture: bassi o alti (creati al primo uso) */
  shell(low: boolean): Shell;
  dispose(): void;
}

const angleOf = (dir: V) => -Math.atan2(dir.y, dir.x);

/** ombra di contatto attorno a un rettangolo orientato (mobile): scura sotto, sfuma verso fuori */
function itemShadow(b: Batch, it: Item) {
  const ux = { x: Math.cos(it.rotation), y: Math.sin(it.rotation) };
  const uy = perp(ux);
  const R = 14;
  const K = 0.26;
  const at = (x: number, y: number) => add({ x: it.x, y: it.y }, add(mul(ux, x), mul(uy, y)));
  const w = it.w / 2;
  const d = it.d / 2;
  const xs = [-w - R, -w, w, w + R];
  const ys = [-d - R, -d, d, d + R];
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++) {
      if (i === 1 && j === 1) continue; // sotto il mobile non si vede
      const a = (x: number, y: number) => (Math.abs(x) <= w && Math.abs(y) <= d ? K : 0);
      const q: [number, number][] = [
        [xs[i], ys[j]],
        [xs[i + 1], ys[j]],
        [xs[i + 1], ys[j + 1]],
        [xs[i], ys[j + 1]],
      ];
      b.shadowQuad(q.map(([x, y]) => at(x, y)), q.map(([x, y]) => a(x, y)), 0.013);
    }
}

/** ombreggiatura del pavimento lungo i muri */
function wallShadow(b: Batch, inner: V[]) {
  if (inner.length < 3) return;
  const R = 26;
  const s = polygonArea(inner) > 0 ? 1 : -1;
  const n = inner.length;
  const inward = inner.map((q, i) => {
    const a = inner[(i + n - 1) % n];
    const c = inner[(i + 1) % n];
    const n1 = mul(perp(norm(sub(q, a))), s);
    const n2 = mul(perp(norm(sub(c, q))), s);
    const k = 1 + n1.x * n2.x + n1.y * n2.y;
    return add(q, mul(add(n1, n2), R / Math.max(0.5, k)));
  });
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    if (dist(inner[i], inner[j]) < 8) continue;
    b.shadowQuad([inner[i], inner[j], inward[j], inward[i]], [0.2, 0.2, 0, 0], 0.011);
  }
}

export function buildHouse(source: Project, opts: { items?: boolean; style?: CardStyle; shadows?: boolean } = {}): House {
  const look = lookOf(opts.style);
  const soft = !!look.soft && opts.shadows !== false;
  const edges = !!look.edge;
  /** superficie da disegnare (solo «realistico»), scritta nell'opacità dei solidi */
  const surf = (s: string | null) => (look.shade === 'realistico' && s && s in SURFACE ? SURFACE[s as keyof typeof SURFACE] / 255 : look.shade === 'realistico' ? 0 : 1);
  // tutte chiuse: quelle con un sensore le muove Home Assistant
  const p = closeAllDoors(source);
  const der = derive(p);
  const root = new THREE.Group();
  const disposables: { dispose(): void }[] = [];

  const lights = Object.values(p.lights ?? {});
  const rooms: HouseRoom[] = der.rooms.map((r: Room, i) => ({
    key: r.key,
    name: der.roomLabel.get(r.key)?.name || `Stanza ${i + 1}`,
    poly: r.poly,
    center: der.roomLabelPos.get(r.key)!,
    outdoor: isOutdoor(der, r.key),
    lights: [],
    lamps: lampUniforms(),
  }));
  const outside = lampUniforms();
  /** stanza più piccola che contiene il punto (una casa può stare dentro un recinto) */
  const sorted = der.rooms.map((r, i) => ({ r, room: rooms[i] })).sort((a, b) => a.r.area - b.r.area);
  const roomAt = (q: V) => sorted.find((x) => pointInPolygon(q, x.r.poly))?.room;
  for (const l of lights) roomAt(l)?.lights.push(l);
  const lampsOf = (key: string) => rooms.find((r) => r.key === key)?.lamps ?? outside;

  const material = (lamps: LampUniforms, transparent: boolean) => houseMaterial(lamps, transparent, look, soft);
  const edgeMat = new THREE.LineBasicMaterial({ color: new THREE.Color().setStyle(look.edge ?? '#000000', THREE.LinearSRGBColorSpace) });
  disposables.push(edgeMat);
  const addLines = (group: THREE.Object3D, batches: Iterable<Batch>) => {
    const pos: number[] = [];
    for (const b of batches) for (const x of b.lines) pos.push(x);
    if (!pos.length) return;
    const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    group.add(new THREE.LineSegments(geo, edgeMat));
    disposables.push(geo);
  };

  const makeMeshes = (group: THREE.Group, solids: Map<string, Batch>, glass: Batch) => {
    for (const [key, b] of solids) {
      if (b.empty) continue;
      const geo = b.geometry();
      const mat = material(lampsOf(key), false);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.userData.solid = true;
      mesh.userData.room = key;
      group.add(mesh);
      disposables.push(geo, mat);
    }
    if (!glass.empty) {
      const geo = glass.geometry();
      const mat = material(outside, true);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.renderOrder = 2;
      group.add(mesh);
      disposables.push(geo, mat);
    }
    addLines(group, [...solids.values(), glass]);
  };
  const bucket = (m: Map<string, Batch>, key: string) => {
    let b = m.get(key);
    if (!b) m.set(key, (b = new Batch(edges)));
    return b;
  };

  // --- pavimenti, ombre di contatto e mobili ---
  {
    const solids = new Map<string, Batch>();
    const glass = new Batch(edges);
    const shadows = new Batch();
    // ombre di contatto finte: non servono con quelle vere e stonano nei disegni
    const fake = !soft && look.shade !== 'disegno' && look.shade !== 'blueprint';
    const outdoor = rooms.filter((r) => r.outdoor);
    for (const o of der.outlines) {
      if (outdoor.some((r) => pointInPolygon(r.center, o))) continue;
      bucket(solids, OUTSIDE).add(buildFloorGeometry(o, -0.03), IDENTITY, '#cdbb9d', surf('concrete'));
    }
    der.rooms.forEach((r, i) => {
      if (rooms[i].outdoor) return;
      const inside = der.outlines.filter((o) => o !== r.poly && o.every((q) => pointInPolygon(q, r.poly)));
      bucket(solids, r.key).add(buildFloorGeometry(r.poly, 0.004, inside), IDENTITY, der.roomLabel.get(r.key)?.floorColor ?? '#d9c2a0', surf(floorSurface(der.roomLabel.get(r.key)?.name)));
      if (fake) wallShadow(shadows, r.inner);
    });
    if (opts.items !== false)
      for (const it of Object.values(p.items)) {
        const cat = CATALOG_BY_ID[it.catalogId];
        if (!cat || cat.structure) continue;
        const m = new THREE.Matrix4().makeRotationY(-it.rotation).setPosition(it.x * S, it.z * S, it.y * S);
        const solid = bucket(solids, roomAt(it)?.key ?? OUTSIDE);
        for (const pt of itemParts(cat, it)) {
          const glassy = pt.o !== undefined && pt.o < 1;
          (glassy ? glass : solid).add(lightGeometry(pt), new THREE.Matrix4().multiplyMatrices(m, partMatrix(pt)), pt.c, glassy ? pt.o : surf(partSurface(pt.c, false, false)));
        }
        if (fake && !cat.pocket && it.z < 5 && it.h > 6) itemShadow(shadows, it);
      }
    const g = new THREE.Group();
    makeMeshes(g, solids, glass);
    if (!shadows.empty) {
      const geo = shadows.geometry();
      const mat = houseMaterial(outside, true);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.renderOrder = 1;
      g.add(mesh);
      disposables.push(geo, mat);
    }
    root.add(g);
  }

  // --- muri e aperture ---
  const buildShell = (low: boolean): Shell => {
    const group = new THREE.Group();
    const contacts = new Map<string, Contact>();
    const solids = new Map<string, Batch>();
    const glass = new Batch(edges);
    const cut = (h: number) => (low ? Math.min(h, LOW_WALL) : h);

    const byWall = new Map<string, Opening[]>();
    for (const o of [...Object.values(p.openings), ...pocketOpenings(p)]) {
      if (!byWall.has(o.wallId)) byWall.set(o.wallId, []);
      byWall.get(o.wallId)!.push(o);
    }
    for (const w of Object.values(p.walls)) {
      const c = der.corners.get(w.id);
      if (!c) continue;
      const A = p.nodes[w.a];
      const B = p.nodes[w.b];
      const mid = mul(add(A, B), 0.5);
      const n = perp(norm(sub(B, A)));
      const geo = buildWallGeometry(p, { ...w, height: cut(w.height) }, c, byWall.get(w.id) ?? [], degree(p, w.a) === 1, degree(p, w.b) === 1);
      const base = w.color ?? WALL;
      const off = w.thickness / 2 + 6;
      // ogni faccia prende la luce della stanza che ha davanti
      const face = [roomAt(add(mid, mul(n, off))), roomAt(add(mid, mul(n, -off)))];
      geo.groups.forEach((g, i) => {
        const color = i === 0 ? (w.paintL?.hex ?? base) : i === 1 ? (w.paintR?.hex ?? base) : low ? shade(base, -0.16) : base;
        bucket(solids, i < 2 ? (face[i]?.key ?? OUTSIDE) : OUTSIDE).add(geo, IDENTITY, color, surf(null), g);
      });
      bucket(solids, OUTSIDE).outline(geo, IDENTITY);
      geo.dispose();
    }
    // pilastri: si abbassano con i muri
    if (opts.items !== false)
      for (const it of Object.values(p.items)) {
        const cat = CATALOG_BY_ID[it.catalogId];
        if (!cat?.structure) continue;
        const m = new THREE.Matrix4().makeRotationY(-it.rotation).setPosition(it.x * S, it.z * S, it.y * S);
        for (const pt of itemParts(cat, { ...it, h: cut(it.h) })) bucket(solids, roomAt(it)?.key ?? OUTSIDE).add(lightGeometry(pt), new THREE.Matrix4().multiplyMatrices(m, partMatrix(pt)), pt.c, surf(null));
      }

    for (const o of Object.values(p.openings)) {
      // appena sopra il taglio dei muri: si riconoscono anche dall'alto e non sfarfallano con il bordo
      const parts = openingParts(p, o, (h) => (low ? Math.min(h, LOW_WALL + 1.5) : h), { edges, surf });
      if (!parts) continue;
      const w = p.walls[o.wallId];
      const A = p.nodes[w.a];
      const dir = norm(sub(p.nodes[w.b], A));
      const n = perp(dir);
      const c = add(A, mul(dir, o.offset));
      const at = (s: number) => roomAt(add(c, mul(n, s * (w.thickness / 2 + 6))));
      const side = o.flipSide ? -1 : 1;
      const room = at(side) ?? at(-side);
      const key = room?.key ?? OUTSIDE;
      const M = new THREE.Matrix4().makeRotationY(angleOf(dir)).setPosition(c.x * S, 0, c.y * S);
      if (!o.haEntity) {
        for (const x of parts(M)) mergeInto(x.pair, bucket(solids, key), glass);
        continue;
      }
      contacts.set(o.haEntity, makeContact(o, parts(IDENTITY), M, group, room?.lamps ?? outside, { disposables, material, addLines }, at(1) ? 1 : -1));
    }
    makeMeshes(group, solids, glass);
    group.updateMatrixWorld(true);
    return { group, contacts };
  };
  /** unisce una coppia già in coordinate del mondo alle mesh fisse */
  const mergeInto = (x: Pair, solid: Batch, glass: Batch) => {
    x.solid.appendTo(solid);
    x.glass.appendTo(glass);
  };

  const shells: (Shell | undefined)[] = [];
  const bounds = new THREE.Box3();
  const H = Math.max(100, ...Object.values(p.walls).map((w) => w.height));
  for (const n of Object.values(p.nodes)) for (const y of [0, H]) bounds.expandByPoint(new THREE.Vector3(n.x * S, y * S, n.y * S));

  return {
    root,
    project: p,
    derived: der,
    rooms,
    outside,
    bounds,
    shell: (low) => (shells[+low] ??= buildShell(low)),
    dispose() {
      disposables.forEach((d) => d.dispose());
    },
  };
}

/** pezzo mobile di un'apertura: `move` dice come spostarlo da chiuso (0) ad aperto (1) */
interface MovingPart {
  pair: Pair;
  pivot: THREE.Vector3;
  move?: (g: THREE.Object3D, t: number, inside: number) => void;
}

const WHITE = '#ffffff';

/** pezzi di un'apertura in coordinate locali (x lungo il muro, z verso la faccia L, y in alto) */
function openingParts(p: Project, o: Opening, cut: (h: number) => number, k: { edges: boolean; surf: (s: string | null) => number }): ((m: THREE.Matrix4) => MovingPart[]) | null {
  const w = p.walls[o.wallId];
  if (!w || o.type === 'arch') return null;
  const T = (m: THREE.Matrix4, x: number, y: number, z: number) => new THREE.Matrix4().multiplyMatrices(m, new THREE.Matrix4().makeTranslation(x * S, y * S, z * S));
  const baked = (m: THREE.Matrix4) => m !== IDENTITY;
  /** pezzo con il suo perno: se la mesh è fissa il perno finisce nella matrice */
  const piece = (m: THREE.Matrix4, x: number, y: number, z: number, fill: (pr: Pair, m: THREE.Matrix4) => void, move?: MovingPart['move']): MovingPart => {
    const pr = pair(k.edges);
    fill(pr, baked(m) ? T(m, x, y, z) : IDENTITY);
    return { pair: pr, pivot: new THREE.Vector3(x * S, y * S, z * S), move };
  };

  if (o.type === 'window') {
    const top = cut(o.sill + o.height);
    const h = top - o.sill;
    if (h <= 4) return null;
    const W = o.width;
    // perno sul lato sinistro: aprendosi gira verso l'interno
    return (m) => [
      piece(
        m,
        -W / 2,
        o.sill,
        0,
        (pr, mm) => {
          addBox(pr.glass, mm, [W / 2, h / 2, 0], [W, h, 2], '#bfe3f2', 0.38);
          for (const x of [2.5, W - 2.5]) addBox(pr.solid, mm, [x, h / 2, 0], [5, h, 7], WHITE);
          for (const y of [2.5, h - 2.5]) addBox(pr.solid, mm, [W / 2, y, 0], [W, 5, 7], WHITE);
          addBox(pr.solid, mm, [W / 2, h / 2, 0], [4, h, 5], WHITE);
        },
        (g, t, inside) => (g.rotation.y = -inside * t * 0.6),
      ),
    ];
  }
  if (o.type === 'door') {
    const a = o.flipHinge ? -1 : 1;
    const side = o.flipSide ? -1 : 1;
    const h = cut(o.height);
    const W = o.width;
    return (m) => [
      piece(
        m,
        (-a * W) / 2,
        0,
        side * Math.max(0, w.thickness / 2 - 2),
        (pr, mm) => {
          addBox(pr.solid, mm, [(a * W) / 2, h / 2, 0], [W, h, 4], '#c8a27a', k.surf('wood'));
          if (h > 100) addBox(pr.solid, mm, [a * (W - 7), 100, 0], [12, 2, 10], '#c0c4c8');
        },
        (g, t) => (g.rotation.y = (-a * side * t * Math.PI) / 2),
      ),
    ];
  }
  if (o.type === 'sliding') {
    const h = cut(o.height);
    const nP = o.width > 220 ? 3 : 2;
    const pw = o.width / nP + 4;
    const fin = o.finish ?? 'glass';
    const [color, alpha] = { glass: ['#cfe8f0', 0.26], frosted: ['#eef3f5', 0.75], white: ['#f1efe9', 1], mirror: ['#cfd8dd', 1] }[fin] as [string, number];
    return (m) =>
      Array.from({ length: nP }, (_, i) =>
        piece(
          m,
          -o.width / 2 + (o.width / nP) * (i + 0.5),
          0,
          (i % 2 ? -1 : 1) * Math.min(3, w.thickness / 4),
          (pr, mm) => {
            addBox(alpha < 1 ? pr.glass : pr.solid, mm, [0, h / 2, 0], [pw, h - 4, 1.2], color, alpha);
            for (const k of [-1, 1]) addBox(pr.solid, mm, [k * (pw / 2 - 1), h / 2, 0], [2, h - 4, 2.5], '#b8bcc0');
          },
          // le ante dispari si aprono sovrapponendosi alla precedente
          i % 2 ? (g, t) => (g.position.x = (-o.width / 2 + (o.width / nP) * (i + 0.5 - 0.92 * t)) * S) : undefined,
        ),
      );
  }
  // portone sezionale: i pannelli salgono e rientrano sotto il soffitto (stesso percorso della vista 3D del planner)
  const side = o.flipSide ? -1 : 1;
  const H = o.height;
  const nP = Math.max(3, Math.round(H / 52));
  const ph = H / nP;
  const face = side * Math.max(0, w.thickness / 2 - 1.5);
  const col = o.color ?? '#e9eaec';
  const low = cut(9999) < 9999;
  return (m) => {
    const out: MovingPart[] = [];
    for (let i = 0; i < nP; i++) {
      const y0 = (i + 0.5) * ph;
      if (low && y0 - ph / 2 >= LOW_WALL) continue;
      const hh = low ? Math.min(ph, LOW_WALL - (y0 - ph / 2)) : ph;
      out.push(
        piece(
          m,
          0,
          y0,
          face,
          (pr, mm) => {
            const dy = (hh - ph) / 2;
            addBox(pr.solid, mm, [0, dy, 0], [o.width - 2, hh - 0.6, 3.5], col);
            for (const k of [-0.25, 0.25]) if (!low || y0 + k * ph < LOW_WALL) addBox(pr.solid, mm, [0, k * ph, 0], [o.width - 6, 1.2, 4.2], shade(col, -0.12));
          },
          (g, t) => {
            const s = (nP - 1 - i + 0.5) * ph - t * H;
            g.visible = true;
            if (s >= 0) {
              g.position.set(0, (H - s) * S, face * S);
              g.rotation.x = 0;
              // muri bassi: la parte salita sopra il taglio non si vede
              if (low && H - s - ph / 2 > LOW_WALL) g.visible = false;
            } else {
              g.position.set(0, (H + 2) * S, (face + side * -s) * S);
              g.rotation.x = Math.PI / 2;
              if (low) g.visible = false;
            }
          },
        ),
      );
    }
    return out;
  };
}

interface ContactKit {
  disposables: { dispose(): void }[];
  material(lamps: LampUniforms, transparent: boolean): THREE.ShaderMaterial;
  addLines(group: THREE.Object3D, batches: Iterable<Batch>): void;
}

function makeContact(o: Opening, parts: MovingPart[], M: THREE.Matrix4, group: THREE.Group, lamps: LampUniforms, kit: ContactKit, inside: number): Contact {
  const { disposables, material, addLines } = kit;
  const holder = new THREE.Group();
  holder.userData.moving = true;
  holder.applyMatrix4(M);
  group.add(holder);
  const mats = [material(lamps, false), material(lamps, true)];
  disposables.push(...mats);
  const objs = parts.map((pt) => {
    const g = new THREE.Group();
    g.position.copy(pt.pivot);
    [pt.pair.solid, pt.pair.glass].forEach((b, i) => {
      if (b.empty) return;
      const geo = b.geometry();
      disposables.push(geo);
      const mesh = new THREE.Mesh(geo, mats[i]);
      if (i) mesh.renderOrder = 2;
      g.add(mesh);
    });
    addLines(g, [pt.pair.solid, pt.pair.glass]);
    holder.add(g);
    return g;
  });
  holder.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(holder);
  return {
    opening: o,
    objs,
    box,
    apply: (t) => parts.forEach((pt, i) => pt.move?.(objs[i], t, inside)),
    setAlarm: (k) => mats.forEach((m) => (m.uniforms.uAlarm.value = k)),
  };
}
