// Card per Home Assistant: <sp-3d-card>. Carica il progetto salvato dal planner (.sp3d.json) e mostra la casa in 3D.
import { collectEntities, type HaEntities } from '../ha/entities';
import { resolveTap } from '../ha/tap';
import { derive } from '../model/derived';
import { pointInPolygon } from '../model/geom';
import type { Project, TapAction } from '../model/types';
import { houseShown, leaveHouse, restoreBack } from './back';
import { buildingsOf, onlyBuilding, type Building } from './buildings';
import { CARD_VERSION, clampElevation, DEFAULTS, fileOptions, isHex, tint, type CardConfig } from './config';
import type { HouseRoom } from './house';
import { isCardStyle, LOOKS, lookOf, rememberedLook, type CardStyle, type LiveLook } from './looks';
import { isHaIcon, panelOf } from './panel';
import { lampState, openAmount, runTap, sensorText, type Hass, type HassEntity } from './states';
import { HouseView, type Marker } from './view';

const ICONS = {
  light: 'M12,2A7,7 0 0,0 5,9C5,11.38 6.19,13.47 8,14.74V17A1,1 0 0,0 9,18H15A1,1 0 0,0 16,17V14.74C17.81,13.47 19,11.38 19,9A7,7 0 0,0 12,2M9,21A1,1 0 0,0 10,22H14A1,1 0 0,0 15,21V20H9V21Z',
  camera: 'M17,10.5V7A1,1 0 0,0 16,6H4A1,1 0 0,0 3,7V17A1,1 0 0,0 4,18H16A1,1 0 0,0 17,17V13.5L21,17.5V6.5L17,10.5Z',
  home: 'M10,20V14H14V20H19V12H22L12,3L2,12H5V20H10Z',
  sun: 'M12,7A5,5 0 0,1 17,12A5,5 0 0,1 12,17A5,5 0 0,1 7,12A5,5 0 0,1 12,7M11,1H13V5H11V1M11,19H13V23H11V19M1,11H5V13H1V11M19,11H23V13H19V11Z',
  style: 'M17.5,12A1.5,1.5 0 0,1 16,10.5A1.5,1.5 0 0,1 17.5,9A1.5,1.5 0 0,1 19,10.5A1.5,1.5 0 0,1 17.5,12M14.5,8A1.5,1.5 0 0,1 13,6.5A1.5,1.5 0 0,1 14.5,5A1.5,1.5 0 0,1 16,6.5A1.5,1.5 0 0,1 14.5,8M9.5,8A1.5,1.5 0 0,1 8,6.5A1.5,1.5 0 0,1 9.5,5A1.5,1.5 0 0,1 11,6.5A1.5,1.5 0 0,1 9.5,8M6.5,12A1.5,1.5 0 0,1 5,10.5A1.5,1.5 0 0,1 6.5,9A1.5,1.5 0 0,1 8,10.5A1.5,1.5 0 0,1 6.5,12M12,3A9,9 0 0,0 3,12A9,9 0 0,0 12,21A1.5,1.5 0 0,0 13.5,19.5C13.5,19.11 13.35,18.76 13.11,18.5C12.88,18.23 12.73,17.88 12.73,17.5A1.5,1.5 0 0,1 14.23,16H16A5,5 0 0,0 21,11C21,6.58 16.97,3 12,3Z',
  names: 'M5,4V7H10.5V19H13.5V7H19V4H5Z',
  walls: 'M3,4H21V8H3V4M3,10H21V14H3V10M3,16H21V20H3V16Z',
  panel: 'M20,4H4A2,2 0 0,0 2,6V18A2,2 0 0,0 4,20H20A2,2 0 0,0 22,18V6A2,2 0 0,0 20,4M15,18H4V6H15V18Z',
  /** al posto delle icone mdi: dove Home Assistant non c'è */
  button: 'M3,3H11V11H3V3M13,3H21V11H13V3M3,13H11V21H3V13M13,13H21V21H13V13Z',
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
.sens small{display:block;max-width:170px;overflow:hidden;text-overflow:ellipsis;font-size:12px;font-weight:400;opacity:.85}
.sens b{display:block;font-weight:500}
.sens.ok span{background:rgba(26,122,110,.94)}
.sens.warn span{background:rgba(233,162,59,.96);color:#2b1a00}
.sens.bad span{background:rgba(205,38,52,.95)}
.sens.off span{opacity:.6}
.name{pointer-events:none;font-size:13px;font-weight:600;color:#1d2229;background:rgba(255,255,255,.66);padding:2px 7px;border-radius:7px;white-space:nowrap}
.nonames .name{display:none}
.bar{position:absolute;left:10px;top:10px;display:flex;gap:8px;pointer-events:none}
.bar button{pointer-events:auto;display:flex;align-items:center;gap:8px;min-height:44px;min-width:44px;justify-content:center;padding:0 12px;border-radius:12px;background:var(--box,rgba(25,28,34,.78));color:var(--boxc,#fff);font-size:15px;font-weight:500}
.bar svg{width:22px;height:22px;fill:currentColor}
.bar [hidden]{display:none}
.bar.l{max-width:calc(100% - 290px)}
.bar.l button{min-width:0}
.bar.l svg{flex:none}
.bar.l span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bar.r{left:auto;right:10px}
.bar .on{background:var(--btn,#2563b8);color:var(--btnc,#fff)}
.styles{position:absolute;right:10px;top:62px;display:flex;flex-direction:column;gap:4px;padding:6px;border-radius:12px;background:rgba(25,28,34,.92);max-height:calc(100% - 72px);overflow:auto;box-sizing:border-box}
.styles[hidden]{display:none}
.styles button{min-height:44px;padding:0 16px;border-radius:9px;background:none;color:#fff;font-size:15px;text-align:left;flex:none}
.styles .on{background:var(--btn,#2563b8);color:var(--btnc,#fff)}
.styles small{white-space:pre-line;padding:4px 16px;color:#aeb6c1;font-size:12px}
.fps{position:absolute;left:10px;bottom:10px;padding:4px 8px;border-radius:8px;background:rgba(0,0,0,.7);color:#7dff9b;font:13px/1.3 monospace;pointer-events:none}
.view{position:absolute;top:0;left:0;right:0;bottom:0}
.panel{position:absolute;top:66px;right:10px;bottom:10px;width:150px;display:flex;flex-direction:column;gap:6px;overflow:auto;pointer-events:none;-webkit-overflow-scrolling:touch}
.panel[hidden],.blds[hidden]{display:none}
.panel button{flex:none;box-sizing:border-box;pointer-events:auto;min-height:44px;padding:5px 10px;border-radius:12px;background:var(--box,rgba(25,28,34,.62));color:var(--boxc,#fff);text-align:left}
/* bordo: su uno sfondo scuro i riquadri si confonderebbero */
.panel button,.blds div{box-shadow:inset 0 0 0 1px rgba(255,255,255,.12)}
.panel small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px;opacity:.9}
.panel b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:18px;font-weight:500;line-height:1.2}
.panel .ok{background:rgba(26,122,110,.8);color:#fff}
.panel .warn{background:rgba(233,162,59,.85);color:#2b1a00}
.panel .bad{background:rgba(205,38,52,.85);color:#fff}
.panel .off b{opacity:.6}
.panel .go{display:flex;align-items:center;gap:8px;background:var(--btn,rgba(33,74,122,.8));color:var(--btnc,#fff);font-size:15px;font-weight:500}
.panel .go.on{background:#ffc94d;color:#3b2a00}
.panel .go i{flex:none;display:flex;justify-content:center;min-width:24px;font-style:normal;font-size:20px;line-height:1.2}
.panel .go svg{width:24px;height:24px;fill:currentColor}
.panel .go span{overflow:hidden;text-overflow:ellipsis}
.blds{position:absolute;left:0;right:0;bottom:10px;display:flex;overflow:auto;pointer-events:none}
.blds div{display:flex;gap:4px;margin:0 auto;padding:4px;border-radius:14px;background:var(--box,rgba(25,28,34,.78));pointer-events:auto}
.blds button{flex:none;min-height:44px;padding:0 16px;border-radius:10px;background:none;color:var(--boxc,#fff);font-size:15px;font-weight:500;white-space:nowrap}
.blds .on{background:var(--btn,#2563b8);color:var(--btnc,#fff)}
.hasblds .fps{bottom:72px}
.narrow.haspanel .view{bottom:72px}
.narrow.haspanel .blds{bottom:82px}
.narrow.haspanel .fps{bottom:82px}
.narrow.haspanel.hasblds .fps{bottom:144px}
.narrow .panel{top:auto;left:0;right:0;bottom:0;width:auto;height:72px;box-sizing:border-box;padding:8px 10px;flex-direction:row}
.narrow .panel button{max-width:170px;min-width:90px}
.narrow .panel{overflow:auto hidden}
.panel,.blds{scrollbar-width:none}
.panel::-webkit-scrollbar,.blds::-webkit-scrollbar{display:none}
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
  private shadowBtn: HTMLButtonElement;
  private namesBtn: HTMLButtonElement;
  private menu: HTMLDivElement;
  private info: HTMLElement;
  private panel: HTMLDivElement;
  private side: HTMLButtonElement;
  /** nel progetto c'è qualcosa da mostrare nel pannello */
  private hasPanel = false;
  /** pannello nascosto o aperto con il pulsante, su questo dispositivo (undefined = come scelto nel planner) */
  private closed?: boolean;
  private blds: HTMLDivElement;
  private buildings: Building[] = [];
  /** edificio scelto con i pulsanti: undefined = il principale, 'all' = tutti */
  private building?: string;
  private ro?: ResizeObserver;
  /** opzioni lette dal file della casa */
  private fromFile: CardConfig = {};
  /** stile, ombre e nomi scelti dai pulsanti, al posto di quelli della configurazione */
  private live?: LiveLook;
  /** configurazione con cui è stata costruita la casa che si vede */
  private built = '';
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
<div class="blds" role="group" aria-label="Edifici" hidden></div>
<div class="panel" hidden></div>
<div class="bar l"><button class="back" hidden></button></div>
<div class="bar r"><button class="side" aria-label="Sensori e pulsanti" title="Sensori e pulsanti" hidden>${svg(ICONS.panel)}</button><button class="style" aria-label="Stile" title="Stile" aria-haspopup="true">${svg(ICONS.style)}</button><button class="shadow" aria-label="Ombre" title="Ombre">${svg(ICONS.sun)}</button><button class="names" aria-label="Nomi delle stanze" title="Nomi delle stanze">${svg(ICONS.names)}</button><button class="walls" title="Muri bassi o alti" aria-label="Muri bassi o alti">${svg(ICONS.walls)}</button></div>
<div class="styles" hidden></div>
<div class="fps" hidden></div></div>`;
    this.rootEl = sh.querySelector('.root')!;
    this.msg = sh.querySelector('.msg')!;
    this.back = sh.querySelector('.back')!;
    this.fps = sh.querySelector('.fps')!;
    this.panel = sh.querySelector('.panel')!;
    this.blds = sh.querySelector('.blds')!;
    this.side = sh.querySelector('.side')!;
    this.side.addEventListener('click', () => {
      this.closed = !this.isClosed();
      const pannello = this.closed ? 'chiuso' : 'aperto';
      if (this.config.file)
        try {
          localStorage.setItem('sp3d-card:pannello:' + this.config.file, JSON.stringify({ pannello, base: this.conf.pannello ?? DEFAULTS.pannello }));
        } catch {
          /* memoria non disponibile: vale fino alla prossima apertura */
        }
      this.showPanel();
      // nell'anteprima del planner diventa l'opzione scelta
      this.dispatchEvent(new CustomEvent('sp3d-look', { detail: { ...this.look(), pannello } }));
    });
    // anche simboli e pannello contano come tocchi: finché si usa la card non torna da sola alla vista iniziale
    this.rootEl.addEventListener('pointerdown', () => this.view?.touch(), true);
    this.back.addEventListener('click', () => this.view?.goTo(null));
    this.shadowBtn = sh.querySelector('.shadow')!;
    this.shadowBtn.addEventListener('click', () => this.setLook({ ...this.look(), ombre: !this.look().ombre }));
    this.namesBtn = sh.querySelector('.names')!;
    this.namesBtn.addEventListener('click', () => {
      // i nomi sono solo scritte sopra la casa: non serve ricostruirla
      this.keepLook({ ...this.look(), nomi: !this.look().nomi });
      this.built = this.signature();
      this.showNames();
    });
    this.menu = sh.querySelector('.styles')!;
    for (const [k, l] of Object.entries(LOOKS)) {
      const b = document.createElement('button');
      b.textContent = l.name;
      b.dataset.k = k;
      b.addEventListener('click', () => {
        this.menu.hidden = true;
        this.setLook({ ...this.look(), stile: k as CardStyle });
      });
      this.menu.append(b);
    }
    // la versione che sta girando su questo dispositivo: può essere più vecchia del file copiato, per colpa della cache
    this.info = document.createElement('small');
    this.menu.append(this.info);
    sh.querySelector('.style')!.addEventListener('click', () => (this.menu.hidden = !this.menu.hidden));
    // toccando la casa l'elenco si chiude
    sh.querySelector('.view')!.addEventListener('pointerdown', () => (this.menu.hidden = true), true);
    sh.querySelector('.walls')!.addEventListener('click', () => this.view?.setLowWalls(!this.view.lowWalls));
  }

  // --- interfaccia di Home Assistant ---

  setConfig(c: CardConfig) {
    if (!c) throw new Error('Configurazione mancante');
    const old = this.config;
    this.config = { ...c };
    const same = (...k: (keyof CardConfig)[]) => k.every((x) => old[x] === c[x]);
    // cambiando la configurazione vince quella; altrimenti si riprende la scelta fatta su questo dispositivo
    if (!same('stile', 'ombre', 'nomi', 'file') || !this.live) this.live = this.remembered();
    if (!same('pannello', 'file')) this.closed = undefined;
    this.fps.hidden = !c.fps;
    if (this.isConnected) {
      this.fit();
      if (c.file !== this.loadedFile) void this.load();
      else if (this.signature() !== this.built) this.build(same('angolo', 'inclinazione'), same('muri'));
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
      pannello: 'Sensori e pulsanti all\'apertura',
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
        { name: 'pannello', selector: select([['aperto', 'Visibili'], ['chiuso', 'Nascosti']]) },
        { name: 'angolo', selector: { number: { min: -180, max: 180, step: 5 } } },
        { name: 'inclinazione', selector: { number: { min: 15, max: 90, step: 1 } } },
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
    this.ro = new ResizeObserver(this.narrow);
    this.ro.observe(this.rootEl);
    this.narrow();
    this.building = undefined;
    houseShown();
    if (this.project) this.build();
    else if (this.config.file) void this.load();
  }

  disconnectedCallback() {
    window.removeEventListener('resize', this.fit);
    this.ro?.disconnect();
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

  /** card stretta (telefono in verticale): il pannello va in basso */
  private narrow = () => {
    this.rootEl.classList.toggle('narrow', this.rootEl.clientWidth < 600);
  };

  private async load() {
    const file = this.config.file;
    this.building = undefined;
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
      this.fromFile = fileOptions(p);
      // ora si conoscono stile e ombre di partenza: si può decidere se vale ancora la scelta fatta su questo dispositivo
      this.live = this.remembered();
      if (this.isConnected) this.build();
    } catch (e) {
      if (id === this.loadId) this.say('Non riesco a caricare la casa.\n' + (e as Error).message);
    }
  }

  private say(t: string) {
    this.msg.textContent = t;
  }

  // --- stile, ombre e nomi dai pulsanti ---

  /** opzioni in uso: quelle scritte nella dashboard vincono su quelle del file della casa */
  private get conf(): CardConfig {
    return { ...this.fromFile, ...this.config };
  }
  private base(): LiveLook {
    const c = this.conf;
    return { stile: isCardStyle(c.stile) ? c.stile : DEFAULTS.stile, ombre: c.ombre !== false, nomi: c.nomi !== false };
  }
  /** stile, ombre e nomi che si vedono */
  look(): LiveLook {
    return this.live ?? this.base();
  }
  private signature() {
    return JSON.stringify({ ...this.conf, ...this.look() });
  }
  private remembered() {
    // solo in Home Assistant (con un file): nelle prove decide sempre la configurazione
    if (!this.config.file) return undefined;
    try {
      return rememberedLook(localStorage.getItem('sp3d-card:' + this.config.file), this.base());
    } catch {
      return undefined;
    }
  }
  /** ricorda la scelta su questo dispositivo e la dice al planner */
  private keepLook(l: LiveLook) {
    this.live = l;
    if (this.config.file)
      try {
        localStorage.setItem('sp3d-card:' + this.config.file, JSON.stringify({ ...l, base: this.base() }));
      } catch {
        /* memoria non disponibile: vale fino alla prossima apertura */
      }
    this.dispatchEvent(new CustomEvent<LiveLook>('sp3d-look', { detail: l }));
  }
  private setLook(l: LiveLook) {
    this.keepLook(l);
    this.build(true, true);
  }
  private showNames() {
    const { nomi } = this.look();
    this.rootEl.classList.toggle('nonames', !nomi);
    this.namesBtn.classList.toggle('on', nomi);
    this.namesBtn.setAttribute('aria-pressed', String(nomi));
  }

  /** `keepView`: resta da dove si sta guardando; `keepWalls`: tiene i muri scelti con il pulsante */
  private build(keepView = false, keepWalls = false) {
    const pose = keepView ? this.view?.pose() : undefined;
    const low = keepWalls ? this.view?.lowWalls : undefined;
    this.view?.dispose();
    this.view = undefined;
    if (!this.project) return;
    const p = this.shown(this.project);
    const c = this.conf;
    const look = this.look();
    this.built = this.signature();
    const bg = c.sfondo ?? lookOf(look.stile).bg;
    if (bg) this.rootEl.style.setProperty('--sp3d-bg', bg);
    else this.rootEl.style.removeProperty('--sp3d-bg');
    for (const [name, hex, alpha] of [['--btn', c.colore_pulsanti, 0.9], ['--box', c.colore_riquadri, 0.75]] as const) {
      const t = isHex(hex) ? tint(hex, alpha) : undefined;
      this.rootEl.style.setProperty(name, t?.bg ?? '');
      this.rootEl.style.setProperty(name + 'c', t?.fg ?? '');
    }
    // il pulsante delle ombre c'è solo negli stili che le hanno
    this.shadowBtn.hidden = !lookOf(look.stile).soft;
    this.shadowBtn.classList.toggle('on', look.ombre);
    this.shadowBtn.setAttribute('aria-pressed', String(look.ombre));
    this.showNames();
    for (const b of this.menu.children) b.classList.toggle('on', (b as HTMLElement).dataset.k === look.stile);
    // righe della dashboard che coprono una scelta diversa del planner: senza dirlo sembrerebbe che l'aggiornamento non funzioni
    const over = (Object.keys(this.fromFile) as (keyof CardConfig)[]).filter((k) => this.config[k] !== undefined && this.config[k] !== this.fromFile[k]);
    this.info.textContent = `card ${CARD_VERSION}` + (over.length ? `\nfissate nella dashboard:\n${over.join(', ')}` : '');
    try {
      this.view = new HouseView(
        this.shadowRoot!.querySelector<HTMLElement>('.view')!,
        p,
        {
          lowWalls: low ?? c.muri !== 'alti',
          items: c.mobili !== false,
          style: look.stile,
          shadows: look.ombre,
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
            if (r) this.back.innerHTML = `${svg(ICONS.home)}<span>${esc(r.name)}</span>`;
          },
          onIdle: () => {
            if (this.building === undefined) return false;
            this.show(undefined);
            return true;
          },
        },
      );
    } catch (e) {
      console.error('sp-3d-card', e);
      return this.say('Questo dispositivo non riesce a mostrare il 3D.\n' + (e as Error).message);
    }
    this.say(Object.keys(this.project.walls).length ? '' : 'Il progetto non ha ancora muri.');
    this.back.hidden = true;
    if (pose) this.view.setPose(pose);
    if (c.fps) this.view.onStats = (s) => (this.fps.textContent = `${s.fps.toFixed(0)} fps · ris. ${s.ratio.toFixed(2)} · ${(s.triangles / 1000).toFixed(1)}k triangoli · ${s.meshes} mesh`);
    if (c.fps) {
      const s = this.view.stats();
      this.fps.textContent = `Gira la casa per misurare · ${(s.triangles / 1000).toFixed(1)}k triangoli · ${s.meshes} mesh`;
    }
    this.wire(p);
  }

  /** la parte di casa da mostrare: l'edificio scelto, senza i sensori che stanno nel pannello */
  private shown(p: Project): Project {
    const der = derive(p);
    this.buildings = buildingsOf(p, der);
    const many = this.buildings.length > 1;
    const b = many && this.building !== 'all' ? (this.buildings.find((x) => x.key === this.building) ?? this.buildings.find((x) => x.main)!) : undefined;
    // il principale è la vista di partenza: da lì non c'è dove tornare
    if (!many || b?.main) this.building = undefined;
    const row = document.createElement('div');
    if (many)
      for (const [key, name] of [...this.buildings.map((x) => [x.key, x.name]), ['all', 'Tutto']]) {
        const el = document.createElement('button');
        const on = key === (b?.key ?? 'all');
        el.textContent = name;
        el.classList.toggle('on', on);
        el.setAttribute('aria-pressed', String(on));
        el.addEventListener('click', () => this.show(key));
        row.append(el);
      }
    this.blds.replaceChildren(row);
    this.blds.hidden = !many;
    this.rootEl.classList.toggle('hasblds', many);

    // prima della vista 3D: sugli schermi stretti il pannello le toglie spazio
    const panel = panelOf(p, collectEntities(p));
    this.hasPanel = !!(panel.sensors.length || panel.buttons.length);
    this.showPanel();

    const out = b ? onlyBuilding(p, this.buildings, b.key, der) : p;
    return { ...out, sensors: Object.fromEntries(Object.entries(out.sensors ?? {}).filter(([id]) => !panel.sensors.some((s) => s.id === id))) };
  }

  /** la scelta fatta su questo dispositivo vale finché nel planner non si cambia quella opzione */
  private isClosed(): boolean {
    if (this.closed !== undefined) return this.closed;
    const base = this.conf.pannello ?? DEFAULTS.pannello;
    if (this.config.file)
      try {
        const s = JSON.parse(localStorage.getItem('sp3d-card:pannello:' + this.config.file) ?? 'null') as { pannello?: string; base?: string } | null;
        if (s?.base === base) return s.pannello === 'chiuso';
      } catch {
        /* memoria non disponibile o rovinata */
      }
    return base === 'chiuso';
  }

  private showPanel() {
    const open = this.hasPanel && !this.isClosed();
    this.side.hidden = !this.hasPanel;
    this.side.classList.toggle('on', open);
    this.side.setAttribute('aria-pressed', String(open));
    this.panel.hidden = !open;
    this.rootEl.classList.toggle('haspanel', open);
  }

  /** passa a un altro edificio (undefined = il principale, 'all' = tutti); toccando quello che si vede lo reinquadra */
  private show(key: string | undefined) {
    const now = this.building ?? this.buildings.find((x) => x.main)?.key;
    if (key !== undefined && key === now) return this.view?.goTo(null);
    this.building = key;
    this.build(false, true);
  }

  /** sensori e pulsanti del pannello fisso */
  private fillPanel(p: Project, on: (id: string, f: (e: HassEntity | undefined) => void) => void) {
    const { sensors, buttons } = panelOf(p, collectEntities(p));
    const { scrollTop, scrollLeft } = this.panel;
    const els = sensors.map((s) => {
      const el = document.createElement('button');
      el.innerHTML = `<small>${esc(s.label || s.entityId)}</small><b>—</b>`;
      const tap = resolveTap(s.tap, 'more-info');
      press(
        el,
        () => this.tap(tap, s.entityId),
        () => this.tap({ action: 'more-info' }, s.entityId),
      );
      on(s.entityId, (e) => {
        const t = sensorText(s.kind, e, this._hass?.locale?.language || 'it');
        el.className = t.tone;
        el.querySelector('b')!.textContent = t.text;
      });
      return el;
    });
    for (const b of buttons) {
      const el = document.createElement('button');
      el.className = 'go';
      // le icone mdi: le disegna Home Assistant; nelle prove se ne vede una generica
      const icon = !b.icon ? '' : !isHaIcon(b.icon) ? esc(b.icon) : this.onLeave ? svg(ICONS.button) : `<ha-icon icon="${esc(b.icon)}"></ha-icon>`;
      el.innerHTML = (icon && `<i>${icon}</i>`) + `<span>${esc(b.label)}</span>`;
      if (!b.label) el.setAttribute('aria-label', b.icon!);
      const target = b.tap.entity;
      if (target)
        press(
          el,
          () => this.tap(b.tap, ''),
          () => this.tap({ action: 'more-info' }, target),
        );
      else el.addEventListener('click', () => this.tap(b.tap, ''));
      if (target && b.tap.action === 'toggle') on(target, (e) => el.classList.toggle('on', !!openAmount(e)));
      els.push(el);
    }
    this.panel.replaceChildren(...els);
    Object.assign(this.panel, { scrollTop, scrollLeft });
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

    this.fillPanel(this.project!, on);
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
      const el = marker('sens', `<span>${s.showLabel && s.label ? `<small>${esc(s.label)}</small>` : ''}<b>—</b></span>`, s.label || s.entityId, s.entityId, resolveTap(s.tap, 'more-info'), { x: s.x, y: s.y, z: 60 });
      if (s.showLabel) markers[markers.length - 1].wide = true;
      on(s.entityId, (e) => {
        const t = sensorText(s.kind, e, this._hass?.locale?.language || 'it');
        el.className = 'm sens ' + t.tone;
        el.querySelector('b')!.textContent = t.text;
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
    if (this.conf.aspetto === 'giorno_notte') on('sun.sun', (e) => view.setDay(e?.state !== 'below_horizon', this.first));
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
    const h = this._hass;
    if (!h) return;
    if (t.action === 'navigate') leaveHouse(this.getBoundingClientRect().left, () => runTap(t, id, h, this), this.conf.colore_pulsanti);
    else runTap(t, id, h, this);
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
  restoreBack();
  const w = window as unknown as { customCards?: unknown[] };
  (w.customCards ??= []).push({ type: 'sp-3d-card', name: 'SP 3D Card', description: 'La casa di SP 3D Planner in 3D: si gira, si zooma e si tocca', documentationURL: 'https://github.com/procolo75/sp-3d-planner' });
  console.info(`SP 3D Card ${CARD_VERSION}`);
}
