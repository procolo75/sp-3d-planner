// Vista 3D della card: camera, tocchi, animazioni e simboli. Non sa niente di Home Assistant.
// Disegna solo quando serve (dito sullo schermo, animazione, cambio di stato): da fermo il tablet non lavora.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { pointInPolygon } from '../model/geom';
import type { Light, Project } from '../model/types';
import { S } from '../three/wallGeometry';
import { bakeLight, freeBaked, applyBaked, type Baked } from './bake';
import { lookOf, type CardStyle } from './looks';
import { buildHouse, LOW_WALL, type Contact, type House, type HouseRoom, type Shell } from './house';
import { MAX_LAMPS, sceneUniforms, setSceneUniforms, type LampUniforms } from './material';

export interface LampState {
  on: boolean;
  /** 0…1 */
  brightness: number;
  /** #rrggbb o componenti 0…255 */
  color?: [number, number, number];
}

export interface ViewOptions {
  lowWalls: boolean;
  items: boolean;
  style: CardStyle;
  /** ombre e angoli ombreggiati, negli stili che li hanno */
  shadows: boolean;
  /** da che lato si guarda (gradi, come nell'export del planner) */
  azimuth: number;
  elevation: number;
  /** secondi senza tocchi dopo i quali torna alla vista iniziale (0 = mai) */
  returnAfter: number;
  /** risoluzione massima (pixel fisici per pixel CSS) */
  maxRatio: number;
}

export interface ViewEvents {
  onRoomTap?(room: HouseRoom): void;
  onRoomHold?(room: HouseRoom): void;
  onContactTap?(entity: string): void;
  onFocusChange?(room: HouseRoom | null): void;
  /** nessun tocco da `returnAfter` secondi; true = ci pensa chi ascolta, altrimenti si torna alla vista iniziale */
  onIdle?(): boolean;
}

export interface Marker {
  el: HTMLElement;
  /** cm, z = altezza */
  x: number;
  y: number;
  z: number;
  /** stanza in cui sta: gli altri simboli spariscono quando si entra in una stanza */
  room?: string;
  /** scritta larga: vicino al bordo si sposta quanto basta per leggerla intera */
  wide?: boolean;
}

/** da dove si sta guardando: serve a non perdere la vista quando la casa si ricostruisce */
export interface Pose {
  position: THREE.Vector3;
  target: THREE.Vector3;
  room?: string;
  moved: boolean;
}

const TAP_PX = 10;
const HOLD_MS = 550;
const FOV = 38;

const ease = (k: number) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);

/** valore che va dolcemente verso un obiettivo */
class Tween {
  value: number;
  private from: number;
  private to: number;
  private t0 = 0;
  private ms: number;
  private set: (v: number) => void;
  constructor(v: number, ms: number, set: (v: number) => void) {
    this.ms = ms;
    this.set = set;
    this.value = this.from = this.to = v;
  }
  go(to: number, instant = false) {
    if (to === this.to) return false;
    this.from = this.value;
    this.to = to;
    this.t0 = instant ? -1e9 : performance.now();
    return true;
  }
  /** true se si sta ancora muovendo */
  step(now: number) {
    if (this.value === this.to) return false;
    const k = Math.min(1, (now - this.t0) / this.ms);
    this.value = k >= 1 ? this.to : this.from + (this.to - this.from) * ease(Math.max(0, k));
    this.set(this.value);
    return this.value !== this.to;
  }
}

export class HouseView {
  readonly house: House;
  readonly el: HTMLDivElement;
  readonly overlay: HTMLDivElement;
  private gl: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 200);
  private controls: OrbitControls;
  private uniforms = sceneUniforms();
  /** direzione del sole, se lo stile ha le ombre */
  private sun?: THREE.Vector3;
  /** ombre già calcolate con i muri alti [0] e bassi [1] */
  private baked: (Baked | undefined)[] = [];
  private shell!: Shell;
  private low = true;
  private raf = 0;
  private size = { w: 0, h: 0 };
  private markers: Marker[] = [];
  private lampStates = new Map<string, LampState>();
  private lampFade = new Map<string, Tween>();
  private contactTween = new Map<string, Tween>();
  private contactOpen = new Map<string, number>();
  private dayTween: Tween;
  private dimTweens = new Map<string, Tween>();
  private fly: { t0: number; ms: number; p0: THREE.Vector3; p1: THREE.Vector3; c0: THREE.Vector3; c1: THREE.Vector3 } | null = null;
  focus: HouseRoom | null = null;
  private userMoved = false;
  private idle = 0;
  private ro: ResizeObserver;
  private disposed = false;

  // risoluzione che si adatta: piena da fermo, più bassa in movimento se il tablet non ce la fa
  private fullRatio = 1;
  private moveRatio = 1;
  private ratio = 0;
  private lastFrame = 0;
  private slow = 0;
  private samples: number[] = [];
  onStats?: (s: { fps: number; ratio: number; triangles: number; meshes: number }) => void;

  private opts: ViewOptions;
  private ev: ViewEvents;

  constructor(host: HTMLElement, project: Project, opts: ViewOptions, ev: ViewEvents) {
    this.opts = opts;
    this.ev = ev;
    this.el = document.createElement('div');
    this.el.style.cssText = 'position:absolute;top:0;left:0;right:0;bottom:0;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none';
    this.gl = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    // i colori escono già pronti dallo shader
    this.gl.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.gl.setClearColor(0, 0);
    const canvas = this.gl.domElement;
    canvas.style.cssText = 'position:absolute;top:0;left:0;right:0;bottom:0;width:100%;height:100%;display:block;outline:none';
    this.overlay = document.createElement('div');
    this.overlay.style.cssText = 'position:absolute;top:0;left:0;right:0;bottom:0;overflow:hidden;pointer-events:none';
    this.el.append(canvas, this.overlay);
    host.append(this.el);

    setSceneUniforms(this.uniforms);
    const soft = opts.shadows ? lookOf(opts.style).soft : undefined;
    if (soft) this.sun = new THREE.Vector3(...soft.sun).normalize();
    this.house = buildHouse(project, { items: opts.items, style: opts.style, shadows: opts.shadows });
    this.scene.add(this.house.root);
    this.dayTween = new Tween(1, 900, (v) => (this.uniforms.uDay.value = v));
    for (const r of this.house.rooms) this.dimTweens.set(r.key, new Tween(1, 450, (v) => (r.lamps.uDim.value = v)));
    this.dimTweens.set('', new Tween(1, 450, (v) => (this.house.outside.uDim.value = v)));
    this.setLowWalls(opts.lowWalls);

    this.controls = new OrbitControls(this.camera, canvas);
    Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.12, maxPolarAngle: Math.PI / 2 - 0.06, zoomSpeed: 1.1, rotateSpeed: 0.8, screenSpacePanning: false });
    this.controls.addEventListener('change', () => this.invalidate());
    this.controls.addEventListener('start', () => {
      this.fly = null;
      this.userMoved = true;
      this.touch();
    });
    this.bindTaps(canvas);
    canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
    canvas.addEventListener('webglcontextrestored', () => {
      // le ombre stavano nella memoria della scheda grafica: si rifanno
      this.freeShadows();
      this.invalidate();
    });

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(this.el);
    this.resize();
  }

  // --- disegno ---

  /** chiede un nuovo fotogramma */
  invalidate = () => {
    if (!this.raf && !this.disposed) this.raf = requestAnimationFrame(this.frame);
  };

  private frame = (now: number) => {
    this.raf = 0;
    if (this.disposed || !this.size.w) return;
    let busy = this.stepFly(now);
    busy = this.dayTween.step(now) || busy;
    for (const t of this.dimTweens.values()) busy = t.step(now) || busy;
    for (const t of this.contactTween.values()) busy = t.step(now) || busy;
    let lamps = false;
    for (const t of this.lampFade.values()) {
      const before = t.value;
      busy = t.step(now) || busy;
      lamps ||= t.value !== before;
    }
    if (lamps) this.updateLamps();
    if (!this.fly) busy = this.controls.update() || busy;

    this.measure(now, busy);
    this.setRatio(busy ? this.moveRatio : this.fullRatio);
    this.bakeShadows();
    this.gl.render(this.scene, this.camera);
    this.placeMarkers();
    if (busy) this.invalidate();
    else if (this.lastFrame) {
      // ultimo fotogramma: fermo e a piena risoluzione
      this.lastFrame = 0;
      this.slow = 0;
    }
  };

  /** ombre del sole e angoli: si calcolano solo la prima volta per ogni altezza dei muri */
  private bakeShadows() {
    if (!this.sun) return;
    const b = (this.baked[+this.low] ??= bakeLight(this.gl, this.scene, this.house.bounds, this.sun, this.low));
    applyBaked(this.uniforms, b);
  }
  private freeShadows() {
    this.baked.forEach((b) => b && freeBaked(b));
    this.baked = [];
  }

  /** in movimento: se i fotogrammi tardano abbassa la risoluzione */
  private measure(now: number, busy: boolean) {
    if (this.lastFrame && busy) {
      const dt = now - this.lastFrame;
      if (dt < 500) {
        this.samples.push(dt);
        if (this.samples.length > 30) this.samples.shift();
        this.slow = dt > 30 ? this.slow + 1 : Math.max(0, this.slow - 0.5);
        if (this.slow > 7 && this.moveRatio > 0.6) {
          this.moveRatio = Math.max(0.6, this.moveRatio * 0.8);
          this.slow = 0;
        }
        if (this.onStats && this.samples.length > 5) {
          const avg = this.samples.reduce((a, b) => a + b, 0) / this.samples.length;
          this.onStats({ fps: 1000 / avg, ratio: this.moveRatio, ...this.stats() });
        }
      }
    }
    this.lastFrame = now;
  }

  /** quanto pesa quello che si vede */
  stats() {
    let triangles = 0;
    let meshes = 0;
    this.scene.traverseVisible((x) => {
      const m = x as THREE.Mesh;
      if (!m.isMesh) return;
      meshes++;
      triangles += (m.geometry.getIndex()?.count ?? 0) / 3;
    });
    return { triangles, meshes };
  }

  private setRatio(r: number) {
    if (r === this.ratio) return;
    this.ratio = r;
    this.gl.setPixelRatio(r);
  }

  private resize() {
    const w = this.el.clientWidth;
    const h = this.el.clientHeight;
    if (!w || !h || (w === this.size.w && h === this.size.h)) return;
    this.size = { w, h };
    this.fullRatio = Math.min(this.opts.maxRatio, window.devicePixelRatio || 1);
    this.moveRatio = Math.min(this.moveRatio === 1 && !this.ratio ? this.fullRatio : this.moveRatio, this.fullRatio);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.gl.setSize(w, h, false);
    if (!this.userMoved) this.goTo(this.focus, true);
    if (!this.ratio) return this.invalidate();
    // cambiare misura cancella il disegno: si ridisegna subito, altrimenti la casa sparisce per un attimo
    cancelAnimationFrame(this.raf);
    this.frame(performance.now());
  }

  // --- camera ---

  private isOutside(q: { x: number; y: number }) {
    return !this.house.derived.rooms.some((r) => pointInPolygon(q, r.poly));
  }

  /** posizione da cui i punti stanno tutti nella vista */
  private frameFor(room: HouseRoom | null) {
    const H = this.low ? LOW_WALL : this.house.bounds.max.y / S;
    const pts: THREE.Vector3[] = [];
    const src = room ? room.poly : Object.values(this.house.project.nodes);
    // i nodi stanno a metà del muro: per la casa intera conta anche lo spessore, altrimenti gli spigoli escono dal bordo
    const t = room ? 0 : Math.max(0, ...Object.values(this.house.project.walls).map((w) => w.thickness)) / 2;
    const around = t ? [[-t, -t], [t, -t], [-t, t], [t, t]] : [[0, 0]];
    for (const q of src) for (const y of [0, H]) for (const [dx, dy] of around) pts.push(new THREE.Vector3((q.x + dx) * S, y * S, (q.y + dy) * S));
    // i sensori messi fuori dai muri (es. temperatura esterna) devono starci, con un po' di posto per la scritta
    if (!room)
      for (const s of Object.values(this.house.project.sensors ?? {}))
        if (s.entityId && this.isOutside(s)) for (const [dx, dy] of [[-60, 0], [60, 0], [0, -60], [0, 60]]) pts.push(new THREE.Vector3((s.x + dx) * S, 0.6, (s.y + dy) * S));
    const box = new THREE.Box3().setFromPoints(pts);
    const target = box.getCenter(new THREE.Vector3());
    target.y = Math.min(0.5, target.y);
    // a 90° esatti si perderebbe la rotazione: ci si ferma un soffio prima
    const el = (Math.min(89.99, room ? Math.max(this.opts.elevation, 52) : this.opts.elevation) * Math.PI) / 180;
    // entrando in una stanza si tiene la direzione da cui si sta guardando
    const now = this.camera.position.clone().sub(this.controls.target);
    const az = room && this.userMoved ? Math.atan2(now.x, now.z) : (this.opts.azimuth * Math.PI) / 180;
    const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    const cam = this.camera.clone();
    cam.far = 2000;
    cam.updateProjectionMatrix();
    const v = new THREE.Vector3();
    const m = room ? 0.86 : 0.97;
    const fits = (d: number) => {
      cam.position.copy(target).addScaledVector(dir, d);
      cam.lookAt(target);
      cam.updateMatrixWorld();
      return pts.every((q) => {
        v.copy(q).project(cam);
        return Math.abs(v.x) <= m && Math.abs(v.y) <= m && v.z < 1;
      });
    };
    let hi = 180;
    // la prospettiva sposta la casa verso il basso: si inquadra, si ricentra e si inquadra di nuovo
    for (let pass = 0; pass < 4; pass++) {
      let lo = 0.5;
      hi = 180;
      for (let i = 0; i < 28; i++) {
        const mid = (lo + hi) / 2;
        if (fits(mid)) hi = mid;
        else lo = mid;
      }
      fits(hi);
      const b = new THREE.Box2();
      for (const q of pts) b.expandByPoint(new THREE.Vector2().copy(v.copy(q).project(cam)));
      const k = hi * Math.tan((FOV * Math.PI) / 360);
      const up = new THREE.Vector3(-dir.x, 0, -dir.z).normalize();
      const right = new THREE.Vector3(dir.z, 0, -dir.x).normalize();
      target.addScaledVector(up, (((b.min.y + b.max.y) / 2) * k) / Math.max(0.35, Math.sin(el)));
      target.addScaledVector(right, ((b.min.x + b.max.x) / 2) * k * cam.aspect);
    }
    fits(hi);
    return { target, position: target.clone().addScaledVector(dir, hi), distance: hi };
  }

  /** vola nella stanza (null = tutta la casa) */
  goTo(room: HouseRoom | null, instant = false) {
    const changed = room !== this.focus;
    this.focus = room;
    const f = this.frameFor(room);
    const size = this.house.bounds.getSize(new THREE.Vector3()).length();
    this.controls.minDistance = 1.5;
    this.controls.maxDistance = Math.max(size * 3, f.distance * 1.6);
    this.camera.near = 0.2;
    this.camera.far = this.controls.maxDistance + size * 2;
    this.camera.updateProjectionMatrix();
    for (const [key, t] of this.dimTweens) t.go(!room || key === room.key ? 1 : key === '' ? 0.6 : 0.38, instant);
    if (instant) {
      this.fly = null;
      this.camera.position.copy(f.position);
      this.controls.target.copy(f.target);
      this.controls.update();
    } else this.fly = { t0: performance.now(), ms: 750, p0: this.camera.position.clone(), p1: f.position, c0: this.controls.target.clone(), c1: f.target };
    if (!room) this.userMoved = false;
    if (changed) this.ev.onFocusChange?.(room);
    this.touch();
    this.invalidate();
  }

  private stepFly(now: number) {
    const f = this.fly;
    if (!f) return false;
    const k = Math.min(1, Math.max(0, (now - f.t0) / f.ms));
    const e = ease(k);
    this.controls.target.lerpVectors(f.c0, f.c1, e);
    // gira attorno alla casa invece di attraversarla in linea retta
    const a = new THREE.Spherical().setFromVector3(f.p0.clone().sub(f.c0));
    const b = new THREE.Spherical().setFromVector3(f.p1.clone().sub(f.c1));
    let dth = b.theta - a.theta;
    if (dth > Math.PI) dth -= 2 * Math.PI;
    if (dth < -Math.PI) dth += 2 * Math.PI;
    const s = new THREE.Spherical(a.radius + (b.radius - a.radius) * e, a.phi + (b.phi - a.phi) * e, a.theta + dth * e);
    this.camera.position.setFromSpherical(s).add(this.controls.target);
    this.camera.lookAt(this.controls.target);
    if (k < 1) return true;
    this.fly = null;
    return false;
  }

  /** rotazione e inclinazione attuali (gradi) */
  angles() {
    const d = this.camera.position.clone().sub(this.controls.target).normalize();
    return { azimuth: Math.round((Math.atan2(d.x, d.z) * 180) / Math.PI), elevation: Math.round((Math.asin(d.y) * 180) / Math.PI) };
  }

  pose(): Pose {
    return { position: (this.fly?.p1 ?? this.camera.position).clone(), target: (this.fly?.c1 ?? this.controls.target).clone(), room: this.focus?.key, moved: this.userMoved };
  }
  setPose(p: Pose) {
    if (!p.moved && p.room === undefined) return;
    this.goTo(this.house.rooms.find((r) => r.key === p.room) ?? null, true);
    this.camera.position.copy(p.position);
    this.controls.target.copy(p.target);
    this.controls.update();
    this.userMoved = p.moved;
    this.invalidate();
  }

  /** riparte il conto alla rovescia per tornare alla vista iniziale */
  touch() {
    clearTimeout(this.idle);
    if (this.opts.returnAfter > 0) this.idle = window.setTimeout(() => {
        if (!this.ev.onIdle?.() && (this.focus || this.userMoved)) this.goTo(null);
      }, this.opts.returnAfter * 1000);
  }

  // --- tocchi ---

  private bindTaps(canvas: HTMLCanvasElement) {
    let down: { x: number; y: number; id: number } | null = null;
    let timer = 0;
    const cancel = () => {
      down = null;
      clearTimeout(timer);
    };
    canvas.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary || e.button !== 0) return cancel();
      down = { x: e.clientX, y: e.clientY, id: e.pointerId };
      const { clientX, clientY } = e;
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (!down) return;
        down = null;
        const hit = this.pick(clientX, clientY);
        if (hit?.room) this.ev.onRoomHold?.(hit.room);
      }, HOLD_MS);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (down && e.pointerId === down.id && Math.hypot(e.clientX - down.x, e.clientY - down.y) > TAP_PX) cancel();
    });
    canvas.addEventListener('pointercancel', cancel);
    canvas.addEventListener('pointerup', (e) => {
      if (!down || e.pointerId !== down.id) return;
      cancel();
      const hit = this.pick(e.clientX, e.clientY);
      if (hit?.contact) this.ev.onContactTap?.(hit.contact);
      else if (hit?.room) this.ev.onRoomTap?.(hit.room);
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  /** cosa c'è sotto il dito: una porta/finestra collegata oppure una stanza */
  pick(clientX: number, clientY: number): { contact?: string; room?: HouseRoom } | null {
    const r = this.el.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, 1 - ((clientY - r.top) / r.height) * 2), this.camera);
    const at = new THREE.Vector3();
    let best: { id: string; d: number } | null = null;
    for (const [id, c] of this.shell.contacts) {
      const hit = ray.ray.intersectBox(c.box.clone().expandByScalar(0.1), at);
      const d = hit ? at.distanceTo(ray.ray.origin) : Infinity;
      if (hit && (!best || d < best.d)) best = { id, d };
    }
    if (best) return { contact: best.id };
    if (!ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), at)) return null;
    const q = { x: at.x / S, y: at.z / S };
    const room = this.house.derived.rooms
      .map((x, i) => ({ x, room: this.house.rooms[i] }))
      .filter((k) => pointInPolygon(q, k.x.poly))
      .sort((a, b) => a.x.area - b.x.area)[0]?.room;
    return room ? { room } : null;
  }

  // --- stato della casa ---

  setLowWalls(low: boolean) {
    if (this.shell) this.scene.remove(this.shell.group);
    this.low = low;
    setSceneUniforms(this.uniforms);
    this.shell = this.house.shell(low);
    this.scene.add(this.shell.group);
    for (const [id, t] of this.contactTween) this.poseContact(this.shell.contacts.get(id), t.value);
    // se nessuno ha girato la casa, si reinquadra con la nuova altezza
    if (this.controls && !this.userMoved) this.goTo(this.focus);
    this.invalidate();
  }
  get lowWalls() {
    return this.low;
  }

  setDay(day: boolean, instant = false) {
    if (this.dayTween.go(day ? 1 : 0, instant)) this.invalidate();
  }

  setLamp(entity: string, s: LampState, instant = false) {
    this.lampStates.set(entity, s);
    let t = this.lampFade.get(entity);
    if (!t) this.lampFade.set(entity, (t = new Tween(0, 350, () => undefined)));
    const to = s.on ? 0.3 + 0.7 * s.brightness : 0;
    // cambia solo il colore: nessuna dissolvenza, ma va ridisegnata
    if (!t.go(to, instant)) this.updateLamps();
    this.invalidate();
  }

  private updateLamps() {
    const put = (u: LampUniforms, list: Light[]) => {
      let n = 0;
      for (const l of list) {
        const k = this.lampFade.get(l.entityId)?.value ?? 0;
        if (k <= 0.001) continue;
        const c = this.lampStates.get(l.entityId)?.color;
        const rgb = c ? c.map((x) => x / 255) : [1, 3, 5].map((i) => parseInt((l.color || '#ffd9a0').slice(i, i + 2), 16) / 255);
        const p = k * (0.7 + 1.5 * (l.intensity ?? 0.6));
        const v = new THREE.Vector3(rgb[0] ** 2, rgb[1] ** 2, rgb[2] ** 2).multiplyScalar(p);
        if (n < MAX_LAMPS) {
          u.uLampPos.value[n].set(l.x * S, Math.max(0.6, l.z * S), l.y * S);
          u.uLampCol.value[n].copy(v);
          n++;
        } else u.uLampCol.value[MAX_LAMPS - 1].add(v);
      }
      u.uLampN.value = n;
    };
    const inRooms = new Set<string>();
    for (const r of this.house.rooms) {
      put(r.lamps, r.lights);
      r.lights.forEach((l) => inRooms.add(l.id));
    }
    put(
      this.house.outside,
      Object.values(this.house.project.lights ?? {}).filter((l) => !inRooms.has(l.id)),
    );
  }

  /** open: 0 chiusa … 1 aperta */
  setContact(entity: string, open: number, instant = false) {
    this.contactOpen.set(entity, open);
    let t = this.contactTween.get(entity);
    if (!t) this.contactTween.set(entity, (t = new Tween(0, 900, (v) => this.poseContact(this.shell.contacts.get(entity), v))));
    if (t.go(open, instant)) this.invalidate();
  }

  private poseContact(c: Contact | undefined, v: number) {
    if (!c) return;
    c.apply(v);
    c.setAlarm(Math.min(1, v * 1.5));
  }

  // --- simboli ---

  setMarkers(list: Marker[]) {
    this.overlay.textContent = '';
    this.overlay.append(...list.map((m) => m.el));
    for (const m of list) Object.assign(m.el.style, { position: 'absolute', left: '0', top: '0', willChange: 'transform' });
    this.markers = list;
    this.invalidate();
  }

  private placeMarkers() {
    const v = new THREE.Vector3();
    const { w, h } = this.size;
    for (const m of this.markers) {
      v.set(m.x * S, Math.min(m.z, this.low ? LOW_WALL + 20 : 400) * S, m.y * S).project(this.camera);
      const show = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1 && (!this.focus || m.room === this.focus.key);
      m.el.style.visibility = show ? 'visible' : 'hidden';
      if (!show) continue;
      const half = m.wide ? Math.min(w, m.el.offsetWidth) / 2 : 0;
      const x = m.wide ? Math.max(half, Math.min(w - half, ((v.x + 1) / 2) * w)) : ((v.x + 1) / 2) * w;
      m.el.style.transform = `translate3d(${x.toFixed(1)}px,${(((1 - v.y) / 2) * h).toFixed(1)}px,0) translate(-50%,-50%)`;
    }
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    clearTimeout(this.idle);
    this.ro.disconnect();
    this.controls.dispose();
    this.house.dispose();
    this.freeShadows();
    this.gl.dispose();
    this.gl.forceContextLoss();
    this.el.remove();
  }
}
