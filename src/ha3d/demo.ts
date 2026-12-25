// Pagina di prova della card, senza Home Assistant: stati finti che si accendono e si spengono col tocco.
import './card';
import { collectEntities } from '../ha/entities';
import type { Project } from '../model/types';
import { readProject, type CardConfig, type Sp3dCard } from './card';
import { sampleProject } from './sample';
import type { Hass, HassEntity } from './states';

const card = document.querySelector('sp-3d-card') as Sp3dCard;
const cfg: CardConfig = { fps: true, altezza: '100%', ritorno: 0, aspetto: 'giorno_notte' };
const hass: Hass & { states: Record<string, HassEntity> } = { states: {}, callService: () => undefined };
const push = () => (card.hass = { ...hass });
const say = document.getElementById('info')!;
const note = (t: string) => (say.textContent = t);

const COLORS = [undefined, [255, 120, 60], [90, 140, 255], [255, 90, 200]];
function toggle(id: string, on?: boolean) {
  const e = hass.states[id];
  if (!e) return;
  const next = on ?? !['on', 'open'].includes(e.state);
  hass.states[id] = { ...e, state: next ? 'on' : 'off' };
}
hass.callService = (_d, s, data) => {
  const ids = ([] as string[]).concat((data?.entity_id as string | string[]) ?? []);
  ids.forEach((id) => toggle(id, s === 'turn_on' ? true : s === 'turn_off' ? false : undefined));
  note(`${_d}.${s} → ${ids.join(', ')}`);
  push();
};
card.addEventListener('hass-more-info', (e) => {
  const id = (e as CustomEvent<{ entityId: string }>).detail.entityId;
  // senza Home Assistant la finestra delle informazioni non c'è: le porte si aprono, così si vede l'effetto
  if (id.startsWith('binary_sensor.') || id.startsWith('cover.')) {
    toggle(id);
    push();
  }
  note(`info di ${id}`);
});

function open(p: Project) {
  const ents = collectEntities(p);
  hass.states = { 'sun.sun': { state: 'above_horizon', attributes: {} } };
  for (const l of ents.lights) hass.states[l.entityId] = { state: 'off', attributes: {} };
  for (const o of ents.contacts) hass.states[o.haEntity!] = { state: 'off', attributes: {} };
  for (const c of ents.cameras) hass.states[c.haEntity!] = { state: 'idle', attributes: {} };
  const val = { temperature: ['21.4', '°C'], humidity: ['52', '%'], co2: ['940', 'ppm'], door: ['on', ''], window: ['off', ''], generic: ['12', ''] };
  for (const s of ents.sensors) hass.states[s.entityId] = { state: val[s.kind][0], attributes: { unit_of_measurement: val[s.kind][1] } };
  card.setProject(p);
  push();
  note(`${p.name}: ${ents.lights.length} luci, ${ents.sensors.length} sensori, ${ents.contacts.length} porte/finestre, ${ents.cameras.length} telecamere`);
}

card.setConfig(cfg);
open(sampleProject());

const btn = (id: string, f: () => void) => document.getElementById(id)!.addEventListener('click', f);
btn('notte', () => {
  const s = hass.states['sun.sun'];
  hass.states['sun.sun'] = { ...s, state: s.state === 'above_horizon' ? 'below_horizon' : 'above_horizon' };
  push();
});
btn('luci', () => {
  const ids = Object.keys(hass.states).filter((x) => x.startsWith('light.') || x.startsWith('switch.'));
  const on = !ids.some((x) => hass.states[x].state === 'on');
  ids.forEach((x) => toggle(x, on));
  push();
});
let ci = 0;
btn('colori', () => {
  const c = COLORS[++ci % COLORS.length];
  for (const x of Object.keys(hass.states)) if (x.startsWith('light.')) hass.states[x] = { state: 'on', attributes: c ? { rgb_color: c, brightness: 230 } : {} };
  push();
});
btn('porte', () => {
  const ids = Object.keys(hass.states).filter((x) => x.startsWith('binary_sensor.') || x.startsWith('cover.'));
  const on = !ids.some((x) => hass.states[x].state === 'on');
  ids.forEach((x) => toggle(x, on));
  push();
});
const file = document.getElementById('file') as HTMLInputElement;
btn('apri', () => file.click());
file.addEventListener('change', async () => {
  try {
    open(readProject(JSON.parse(await file.files![0].text())));
  } catch (e) {
    note('Non riesco ad aprire il file: ' + (e as Error).message);
  }
  file.value = '';
});
(window as unknown as Record<string, unknown>).sp3dDemo = { card, hass, push };
