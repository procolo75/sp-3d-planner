// Casa finta per provare la card senza Home Assistant: gli stati si accendono e si spengono col tocco.
// La usano la pagina di prova (demo.ts) e l'anteprima nel planner (HaCardDialog.tsx).
import { collectEntities, type HaEntities } from '../ha/entities';
import type { Project } from '../model/types';
import type { Sp3dCard } from './card';
import type { Hass, HassEntity } from './states';

const COLORS = [undefined, [255, 120, 60], [90, 140, 255], [255, 90, 200]];
const SENSORS = { temperature: ['21.4', '°C'], humidity: ['52', '%'], co2: ['940', 'ppm'], door: ['on', ''], window: ['off', ''], generic: ['12', ''] };

/** `note` riceve una riga di testo a ogni azione (es. «homeassistant.toggle → light.cucina») */
export function fakeHome(card: Sp3dCard, note: (t: string) => void) {
  const hass: Hass & { states: Record<string, HassEntity> } = { states: {}, callService: () => undefined };
  let ents: HaEntities = { lights: [], sensors: [], contacts: [], cameras: [], warnings: [] };
  let color = 0;
  const push = () => (card.hass = { ...hass });
  const isOn = (id: string) => ['on', 'open'].includes(hass.states[id]?.state);
  const toggle = (id: string, on?: boolean) => {
    const e = hass.states[id];
    if (e) hass.states[id] = { ...e, state: (on ?? !isOn(id)) ? 'on' : 'off' };
  };
  /** se ce n'è uno acceso li spegne tutti, altrimenti li accende */
  const toggleAll = (ids: string[]) => {
    const on = !ids.some(isOn);
    ids.forEach((id) => toggle(id, on));
    push();
  };

  hass.callService = (domain, s, data) => {
    const ids = ([] as string[]).concat((data?.entity_id as string | string[]) ?? []);
    ids.forEach((id) => toggle(id, s === 'turn_on' ? true : s === 'turn_off' ? false : undefined));
    note(`${domain}.${s} → ${ids.join(', ')}`);
    push();
  };
  // pagine della dashboard e link qui non si aprono: si uscirebbe dalla prova (o dal planner, con il lavoro aperto)
  card.onLeave = (t) => note(t.action === 'navigate' ? `In Home Assistant apre la pagina ${t.path}` : `In Home Assistant apre ${t.url}`);
  card.addEventListener('hass-more-info', (e) => {
    const id = (e as CustomEvent<{ entityId: string }>).detail.entityId;
    // senza Home Assistant la finestra delle informazioni non c'è: le porte si aprono, così si vede l'effetto
    if (id.startsWith('binary_sensor.') || id.startsWith('cover.')) {
      toggle(id);
      push();
    }
    note(`info di ${id}`);
  });

  return {
    /** mostra il progetto con tutte le luci spente e le porte chiuse */
    open(p: Project): HaEntities {
      ents = collectEntities(p);
      hass.states = { 'sun.sun': { state: 'above_horizon', attributes: {} } };
      for (const l of ents.lights) hass.states[l.entityId] = { state: 'off', attributes: {} };
      for (const o of ents.contacts) hass.states[o.haEntity!] = { state: 'off', attributes: {} };
      for (const c of ents.cameras) hass.states[c.haEntity!] = { state: 'idle', attributes: {} };
      for (const s of ents.sensors) hass.states[s.entityId] = { state: SENSORS[s.kind][0], attributes: { unit_of_measurement: SENSORS[s.kind][1] } };
      card.setProject(p);
      push();
      return ents;
    },
    lights: () => toggleAll(ents.lights.map((l) => l.entityId)),
    doors: () => toggleAll([...ents.contacts.map((o) => o.haEntity!), ...ents.sensors.filter((s) => s.kind === 'door' || s.kind === 'window').map((s) => s.entityId)]),
    colors() {
      const c = COLORS[++color % COLORS.length];
      for (const l of ents.lights) if (l.entityId.startsWith('light.')) hass.states[l.entityId] = { state: 'on', attributes: c ? { rgb_color: c, brightness: 230 } : {} };
      push();
    },
    night() {
      const s = hass.states['sun.sun'];
      hass.states['sun.sun'] = { ...s, state: s.state === 'above_horizon' ? 'below_horizon' : 'above_horizon' };
      push();
    },
  };
}
export type FakeHome = ReturnType<typeof fakeHome>;
