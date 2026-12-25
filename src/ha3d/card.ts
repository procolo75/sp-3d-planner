// Card per Home Assistant: <sp-3d-card>. Carica il progetto salvato dal planner (.sp3d.json) e mostra la casa in 3D.
import { collectEntities, type HaEntities } from '../ha/entities';
import { resolveTap } from '../ha/tap';
import { derive } from '../model/derived';
import { pointInPolygon } from '../model/geom';
import type { Project, TapAction } from '../model/types';
import { CARD_VERSION, clampElevation, DEFAULTS, type CardConfig } from './config';
import type { HouseRoom } from './house';
import { isCardStyle, LOOKS, lookOf } from './looks';
import { lampState, openAmount, runTap, sensorText, type Hass, type HassEntity } from './states';
import { HouseView, type Marker } from './view';

const ICONS = {
  light: 'M12,2A7,7 0 0,0 5,9C5,11.38 6.19,13.47 8,14.74V17A1,1 0 0,0 9,18H15A1,1 0 0,0 16,17V14.74C17.81,13.47 19,11.38 19,9A7,7 0 0,0 12,2M9,21A1,1 0 0,0 10,22H14A1,1 0 0,0 15,21V20H9V21Z',
  camera: 'M17,10.5V7A1,1 0 0,0 16,6H4A1,1 0 0,0 3,7V17A1,1 0 0,0 4,18H16A1,1 0 0,0 17,17V13.5L21,17.5V6.5L17,10.5Z',
  home: 'M10,20V14H14V20H19V12H22L12,3L2,12H5V20H10Z',
  walls: 'M3,4H21V8H3V4M3,10H21V14H3V10M3,16H21V20H3V16Z',
};
const svg = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;

const CSS = `
:host{display:block;position:relative}
.root{position:relative;width:100%;height:100%;overflow:hidden;border-radius:var(--ha-card-border-radius,12px);background:var(--sp3d-bg,var(--ha-card-background,var(--card-background-color,#1c1f24)));font-family:var(--ha-font-family-body,Roboto,system-ui,sans-serif)}
button{font:inherit;border:0;cursor:pointer;color:inherit;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
.m{pointer-events:auto;display:flex;align-items:center;justify-content:center;background:none;padding:6px;min-width:44px;min-height:44px}
.lamp i{display:flex;width:30px;height:30px;border-radius:50%;align-items:center;justify-content:center;background:rgba(25,28,34,.72);color:#c9ced6}
.lamp svg,.cam svg{width:19px;height:19px;fill:currentColor}
.lamp.on i{background:var(--c,#ffc94d);color:#3b2a00;box-shadow:0 0 14px 3px var(--c,#ffc94d)}
.lamp.off2 i,.cam.off2 i{opacity:.45}
.cam i{display:flex;width:30px;height:30px;border-radius:50%;align-items:center;justify-content:center;background:rgba(33,74,122,.88);color:#fff}
.sens span{display:block;padding:4px 9px;border-radius:12px;background:rgba(25,28,34,.8);color:#fff;font-size:14px;font-weight:500;line-height:1.25;white-space:nowrap}
.sens.ok span{background:rgba(26,122,110,.94)}
.sens.warn span{background:rgba(233,162,59,.96);color:#2b1a00}
.sens.bad span{background:rgba(205,38,52,.95)}
.sens.off span{opacity:.6}
.name{pointer-events:none;font-size:13px;font-weight:600;color:#1d2229;background:rgba(255,255,255,.66);padding:2px 7px;border-radius:7px;white-space:nowrap}
.bar{position:absolute;left:10px;top:10px;display:flex;gap:8px;pointer-events:none}
.bar button{pointer-events:auto;display:flex;align-items:center;gap:8px;min-height:44px;min-width:44px;justify-content:center;padding:0 12px;border-radius:12px;background:rgba(25,28,34,.78);color:#fff;font-size:15px;font-weight:500}
.bar svg{width:22px;height:22px;fill:currentColor}
.bar [hidden]{display:none}
.bar.r{left:auto;right:10px}
.fps{position:absolute;left:10px;bottom:10px;padding:4px 8px;border-radius:8px;background:rgba(0,0,0,.7);color:#7dff9b;font:13px/1.3 monospace;pointer-events:none}
.msg{position:absolute;top:0;left:0;right:0;bottom:0;display:flex;align-items:center;justify-content:center;padding:24px;text-align:center;color:var(--primary-text-color,#e6e8eb);font-size:16px;line-height:1.45;white-space:pre-line}
.msg:empty{display:none}
`;

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export function readProject(raw: unknown): Project {
  const p = raw as Project;
  if (!p || p.version !== 1 || !p.nodes || !p.walls) throw new Error('il file non è un progetto di SP 3D Planner (.sp3d.json)');
  return { ...p, openings: p.openings ?? {}, items: p.items ?? {}, labels: p.labels ?? {}, cameras: p.cameras ?? {}, lights: p.lights ?? {}, sensors: p.sensors ?? {}, background: undefined };
}

/** collega clic e pressione lunga (= info e storico) a un simbolo */
function press(el: HTMLElement, tap: () => void, hold: () => void) {
  let timer = 0;
  let held = false;
  const stop = () => clearTimeout(timer);
  el.addEventListener('pointerdown', () => {
    held = false;
    stop();
    timer = window.setTimeout(() => {
      held = true;
      hold();
    }, 550);
  });
  for (const e of ['pointerup', 'pointerleave', 'pointercancel']) el.addEventListener(e, stop);
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  el.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!held) tap();
    held = false;
  });
}

export class Sp3dCard extends HTMLElement {
  private config: CardConfig = {};
  private _hass?: Hass;
  private project?: Project;
  private ents?: HaEntities;
  private view?: HouseView;
  private rootEl: HTMLDivElement;
  private msg: HTMLDivElement;
  private back: HTMLButtonElement;
  private fps: HTMLDivElement;
  /** ultimi stati visti: si aggiorna solo ciò che è cambiato */
  private seen = new Map<string, HassEntity | undefined>();
  private updaters = new Map<string, ((e: HassEntity | undefined) => void)[]>();
  private loadId = 0;
  private loadedFile?: string;
  private first = true;
  /** Home Assistant lo imposta nella vista Pannello */
  isPanel?: boolean;
  layout?: string;
  /** prova senza Home Assistant: riceve le azioni che aprirebbero un'altra pagina, al posto di aprirla */
  onLeave?: (t: TapAction) => void;

  constructor() {
    super();
    const sh = this.attachShadow({ mode: 'open' });
    sh.innerHTML = `<style>${CSS}</style><div class="root"><div class="view"></div><div class="msg"></div>
<div class="bar"><button class="back" hidden></button></div>
<div class="bar r"><button class="walls" aria-label="Muri bassi o alti">${svg(ICONS.walls)}</button></div>
<div class="fps" hidden></div></div>`;
    this.rootEl = sh.querySelector('.root')!;
    this.msg = sh.querySelector('.msg')!;
    this.back = sh.querySelector('.back')!;
    this.fps = sh.querySelector('.fps')!;
    this.back.addEventListener('click', () => this.view?.goTo(null));
    sh.querySelector('.walls')!.addEventListener('click', () => this.view?.setLowWalls(!this.view.lowWalls));
  }

  // --- interfaccia di Home Assistant ---

  setConfig(c: CardConfig) {
    if (!c) throw new Error('Configurazione mancante');
    const old = this.config;
    this.config = { ...c };
    const bg = c.sfondo ?? lookOf(c.stile).bg;
    this.rootEl.style.setProperty('--sp3d-bg', bg ?? '');
    if (!bg) this.rootEl.style.removeProperty('--sp3d-bg');
    this.fps.hidden = !c.fps;
    if (this.isConnected) {
      this.fit();
      if (c.file !== this.loadedFile) void this.load();
      else if (JSON.stringify(old) !== JSON.stringify(this.config)) this.build();
    }
  }

  set hass(h: Hass) {
    this._hass = h;
    this.sync();
  }

  getCardSize() {
    return 8;
  }
  getGridOptions() {
    return { columns: 'full', rows: 8, min_columns: 6, min_rows: 4 };
  }
  static getStubConfig(): CardConfig {
    return { file: '/local/sp-3d-card/casa.sp3d.json' };
  }
  static getConfigForm() {
    const select = (options: [string, string][]) => ({ select: { mode: 'dropdown', options: options.map(([value, label]) => ({ value, label })) } });
    const labels: Record<string, string> = {
      file: 'File del progetto',
      stile: 'Stile',
      ombre: 'Ombre (realistico, tramonto, plastico)',
      muri: 'Muri',
      aspetto: 'Aspetto',
      angolo: 'Rotazione iniziale (gradi)',
      inclinazione: 'Inclinazione iniziale (gradi)',
      mobili: 'Mobili',
      nomi: 'Nomi delle stanze',
      ritorno: 'Torna alla vista iniziale dopo (secondi, 0 = mai)',
      altezza: 'Altezza (es. 600px)',
      risoluzione: 'Risoluzione massima (1 veloce, 2 nitida)',
      fps: 'Mostra i fotogrammi al secondo',
    };
    return {
      schema: [
        { name: 'file', required: true, selector: { text: {} } },
        { name: 'stile', selector: select(Object.entries(LOOKS).map(([k, l]) => [k, l.name])) },
        { name: 'ombre', selector: { boolean: {} } },
        { name: 'muri', selector: select([['bassi', 'Bassi'], ['alti', 'Alti']]) },
        { name: 'aspetto', selector: select([['chiara', 'Sempre chiara'], ['giorno_notte', 'Giorno/notte']]) },
        { name: 'angolo', selector: { number: { min: -180, max: 180, step: 5 } } },
        { name: 'inclinazione', selector: { number: { min: 15, max: 88, step: 1 } } },
        { name: 'ritorno', selector: { number: { min: 0, max: 600, step: 10 } } },
        { name: 'risoluzione', selector: { number: { min: 0.5, max: 2, step: 0.25 } } },
        { name: 'altezza', selector: { text: {} } },
        { name: 'mobili', selector: { boolean: {} } },
        { name: 'nomi', selector: { boolean: {} } },
        { name: 'fps', selector: { boolean: {} } },
      ],
      computeLabel: (s: { name: string }) => labels[s.name],
    };
  }

  connectedCallback() {
    window.addEventListener('resize', this.fit);
    this.fit();
    requestAnimationFrame(this.fit);
    if (this.project) this.build();
    else if (this.config.file) void this.load();
  }

  disconnectedCallback() {
    window.removeEventListener('resize', this.fit);
    // libera la scheda grafica quando si cambia pagina della dashboard
    this.view?.dispose();
    this.view = undefined;
  }

  // --- caricamento ---

  /** apre un progetto già letto (pagina di prova) */
  setProject(raw: unknown) {
    this.project = readProject(raw);
    if (this.isConnected) this.build();
  }

  /** rotazione e inclinazione attuali, da usare come `angolo` e `inclinazione` (undefined = casa non ancora mostrata) */
  angles(): { angolo: number; inclinazione: number } | undefined {
    const a = this.view?.angles();
    return a && { angolo: a.azimuth, inclinazione: clampElevation(a.elevation) };
  }

  private fit = () => {
    const a = this.config.altezza;
    let h: string;
    if (a) h = typeof a === 'number' ? a + 'px' : a;
    else if (this.isPanel || this.layout === 'panel') h = Math.max(240, window.innerHeight - Math.max(0, this.getBoundingClientRect().top + window.scrollY)) + 'px';
    else if (this.layout === 'grid') h = '100%';
    else h = '480px';
    this.style.height = h;
  };

  private async load() {
    const file = this.config.file;
    const id = ++this.loadId;
    this.loadedFile = file;
    if (!file) return this.say('Scrivi nella card il file del progetto, per esempio\nfile: /local/sp-3d-card/casa.sp3d.json');
    this.say('Carico la casa…');
    try {
      // no-cache: chiede sempre al server se il file è cambiato, così un nuovo salvataggio si vede subito
      const r = await fetch(file, { cache: 'no-cache' });
      if (!r.ok) throw new Error(r.status === 404 ? `file non trovato: ${file}` : `errore ${r.status} leggendo ${file}`);
      const p = readProject(await r.json());
      if (id !== this.loadId) return;
      this.project = p;
      if (this.isConnected) this.build();
    } catch (e) {
      if (id === this.loadId) this.say('Non riesco a caricare la casa.\n' + (e as Error).message);
    }
  }

  private say(t: string) {
    this.msg.textContent = t;
  }

  private build() {
    this.view?.dispose();
    this.view = undefined;
    const p = this.project;
    if (!p) return;
    const c = this.config;
    try {
      this.view = new HouseView(
        this.shadowRoot!.querySelector<HTMLElement>('.view')!,
        p,
        {
          lowWalls: c.muri !== 'alti',
          items: c.mobili !== false,
          style: isCardStyle(c.stile) ? c.stile : DEFAULTS.stile,
          shadows: c.ombre !== false,
          azimuth: Number(c.angolo ?? DEFAULTS.angolo),
          elevation: clampElevation(Number(c.inclinazione ?? DEFAULTS.inclinazione)),
          returnAfter: Number(c.ritorno ?? DEFAULTS.ritorno),
          maxRatio: Math.max(0.5, Math.min(3, Number(c.risoluzione ?? DEFAULTS.risoluzione))),
        },
        {
          onRoomTap: (r) => (this.view!.focus?.key === r.key ? this.toggleRoom(r) : this.view!.goTo(r)),
          onRoomHold: (r) => this.toggleRoom(r),
          onContactTap: (id) => {
            const o = this.ents!.contacts.find((x) => x.haEntity === id)!;
            this.tap(resolveTap(o.tap, 'more-info'), id);
          },
          onFocusChange: (r) => {
            this.back.hidden = !r;
            if (r) this.back.innerHTML = svg(ICONS.home) + esc(r.name);
          },
        },
      );
    } catch (e) {
      console.error('sp-3d-card', e);
      return this.say('Questo dispositivo non riesce a mostrare il 3D.\n' + (e as Error).message);
    }
    this.say(Object.keys(p.walls).length ? '' : 'Il progetto non ha ancora muri.');
    this.back.hidden = true;
    if (c.fps) this.view.onStats = (s) => (this.fps.textContent = `${s.fps.toFixed(0)} fps · ris. ${s.ratio.toFixed(2)} · ${(s.triangles / 1000).toFixed(1)}k triangoli · ${s.meshes} mesh`);
    if (c.fps) {
      const s = this.view.stats();
      this.fps.textContent = `Gira la casa per misurare · ${(s.triangles / 1000).toFixed(1)}k triangoli · ${s.meshes} mesh`;
    }
    this.wire(p);
  }

  /** simboli e collegamento di ogni entità */
  private wire(p: Project) {
    const view = this.view!;
    const der = derive(p);
    this.ents = collectEntities(p, der);
    this.updaters.clear();
    this.seen.clear();
    this.first = true;
    const markers: Marker[] = [];
    const roomKey = (q: { x: number; y: number }) => der.rooms.filter((r) => pointInPolygon(q, r.poly)).sort((a, b) => a.area - b.area)[0]?.key;
    const on = (id: string, f: (e: HassEntity | undefined) => void) => this.updaters.set(id, [...(this.updaters.get(id) ?? []), f]);
    const marker = (cls: string, html: string, title: string, id: string, tap: TapAction, at: { x: number; y: number; z: number }) => {
      const el = document.createElement('button');
      el.className = 'm ' + cls;
      el.innerHTML = html;
      el.title = title;
      el.setAttribute('aria-label', title);
      press(
        el,
        () => this.tap(tap, id),
        () => this.tap({ action: 'more-info' }, id),
      );
      markers.push({ el, x: at.x, y: at.y, z: at.z, room: roomKey(at) });
      return el;
    };

    if (this.config.nomi !== false)
      for (const r of view.house.rooms) {
        const l = der.roomLabel.get(r.key);
        if (!l?.name) continue;
        const el = document.createElement('div');
        el.className = 'name';
        el.textContent = l.name;
        // il nome serve per orientarsi nella vista d'insieme: dentro la stanza c'è già in alto a sinistra
        markers.push({ el, x: r.center.x, y: r.center.y + 45, z: 0, room: '-' });
      }
    for (const s of this.ents.sensors) {
      const el = marker('sens', '<span>—</span>', s.label || s.entityId, s.entityId, resolveTap(s.tap, 'more-info'), { x: s.x, y: s.y, z: 60 });
      on(s.entityId, (e) => {
        const t = sensorText(s.kind, e, this._hass?.locale?.language || 'it');
        el.className = 'm sens ' + t.tone;
        el.firstElementChild!.textContent = t.text;
      });
    }
    for (const c of this.ents.cameras) {
      const el = marker('cam', `<i>${svg(ICONS.camera)}</i>`, c.label || c.haEntity!, c.haEntity!, resolveTap(c.tap, 'more-info'), c);
      on(c.haEntity!, (e) => el.classList.toggle('off2', !e || e.state === 'unavailable'));
    }
    for (const l of this.ents.lights) {
      const el = marker('lamp', `<i>${svg(ICONS.light)}</i>`, l.label || l.entityId, l.entityId, resolveTap(l.tap, 'toggle'), l);
      on(l.entityId, (e) => {
        const s = lampState(e);
        el.classList.toggle('on', s.on);
        el.classList.toggle('off2', !e || e.state === 'unavailable');
        el.style.setProperty('--c', s.color ? `rgb(${s.color.join(',')})` : l.color || '#ffc94d');
        view.setLamp(l.entityId, s, this.first);
      });
    }
    for (const o of this.ents.contacts)
      on(o.haEntity!, (e) => {
        const a = openAmount(e);
        if (a !== undefined) view.setContact(o.haEntity!, a, this.first);
      });
    if (this.config.aspetto === 'giorno_notte') on('sun.sun', (e) => view.setDay(e?.state !== 'below_horizon', this.first));
    view.setMarkers(markers);
    this.sync();
  }

  /** aggiorna solo le entità cambiate: Home Assistant chiama `hass` a ogni evento di tutta la casa */
  private sync() {
    const h = this._hass;
    if (!h || !this.view) return;
    for (const [id, fs] of this.updaters) {
      const e = h.states[id];
      if (!this.first && this.seen.get(id) === e) continue;
      this.seen.set(id, e);
      fs.forEach((f) => f(e));
    }
    this.first = false;
  }

  private tap(t: TapAction, id: string) {
    if (this.onLeave && (t.action === 'navigate' || t.action === 'url')) return this.onLeave(t);
    if (this._hass) runTap(t, id, this._hass, this);
  }

  /** accende o spegne tutte le luci della stanza (se ce n'è una accesa le spegne) */
  private toggleRoom(r: HouseRoom) {
    const h = this._hass;
    const ids = this.ents!.lights.filter((l) => r.lights.some((x) => x.id === l.id)).map((l) => l.entityId);
    if (!h || !ids.length) return;
    const any = ids.some((id) => h.states[id]?.state === 'on');
    h.callService('homeassistant', any ? 'turn_off' : 'turn_on', { entity_id: ids });
  }
}

if (!customElements.get('sp-3d-card')) {
  customElements.define('sp-3d-card', Sp3dCard);
  const w = window as unknown as { customCards?: unknown[] };
  (w.customCards ??= []).push({ type: 'sp-3d-card', name: 'SP 3D Card', description: 'La casa di SP 3D Planner in 3D: si gira, si zooma e si tocca', documentationURL: 'https://github.com/procolo75/sp-3d-planner' });
  console.info(`SP 3D Card ${CARD_VERSION}`);
}
