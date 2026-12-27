import { describe, expect, it, vi } from 'vitest';
import { collectEntities } from '../ha/entities';
import { pagePath } from '../ha/tap';
import { derive } from '../model/derived';
import { isDirty, useStore } from '../model/store';
import { emptyProject, type HaButton, type Project } from '../model/types';
import { buildingsOf, onlyBuilding, withBuilding } from './buildings';
import { cleanOptions, houseJson } from './bundle';
import { readProject } from './card';
import { buttonIssue, isHaIcon, panelOf } from './panel';
import { sampleProject } from './sample';
import { runTap, type Hass } from './states';

vi.hoisted(() => {
  // la card è un elemento HTML: qui serve solo poterla importare
  Object.assign(globalThis, { HTMLElement: class {}, customElements: { get: () => true } });
});

function box(p: Project, id: string, x: number, y: number, w: number, h: number) {
  [[x, y], [x + w, y], [x + w, y + h], [x, y + h]].forEach(([a, b], i) => {
    p.nodes[id + i] = { id: id + i, x: a, y: b };
    p.walls[id + 'w' + i] = { id: id + 'w' + i, a: id + i, b: id + ((i + 1) % 4), thickness: 10, height: 270 };
  });
}
const label = (p: Project, id: string, x: number, y: number, name: string, outdoor?: boolean) => (p.labels[id] = { id, x, y, name, outdoor });
const list = (p: Project) => buildingsOf(p, derive(p));
const only = (p: Project, name: string) => onlyBuilding(p, list(p), list(p).find((b) => b.name === name)!.key, derive(p));

function twoBuildings() {
  const p = emptyProject();
  box(p, 'g', 800, 0, 300, 300);
  box(p, 'c', 0, 0, 600, 500);
  label(p, 'lg', 950, 150, 'Box auto');
  return p;
}

describe('edifici staccati', () => {
  it('il più grande è il principale; quello con una stanza sola ne prende il nome', () => {
    expect(list(twoBuildings()).map((b) => [b.name, b.main])).toEqual([['Casa', true], ['Box auto', false]]);
    expect(list(emptyProject())).toEqual([]);
    expect(list(sampleProject()).map((b) => b.name)).toEqual(['Casa', 'Garage']);
  });
  it('nome e principale scelti restano anche se i muri cambiano', () => {
    const p = twoBuildings();
    let n = 0;
    const id = () => 'b' + n++;
    p.haBuildings = withBuilding(list(p), list(p)[1].key, { main: true }, id);
    p.haBuildings = withBuilding(list(p), list(p)[0].key, { name: 'Villa' }, id);
    p.nodes.c2 = { ...p.nodes.c2, x: 640 };
    expect(list(p).map((b) => [b.name, b.main])).toEqual([['Villa', false], ['Box auto', true]]);
    p.haBuildings = withBuilding(list(p), list(p)[0].key, { name: undefined }, id);
    expect(p.haBuildings).toHaveLength(1);
    expect(list(p)[0].name).toBe('Casa');
  });
  it('un recinto con il cortile non è un edificio, una casa con un locale staccato dentro sì', () => {
    const p = twoBuildings();
    box(p, 'r', -200, -200, 1600, 1000);
    label(p, 'lr', -100, 700, 'Cortile', true);
    expect(list(p).map((b) => b.name)).toEqual(['Casa', 'Box auto']);
    expect(Object.keys(only(p, 'Casa').walls).sort()).toEqual(['cw0', 'cw1', 'cw2', 'cw3']);
    label(p, 'lr', -100, 700, 'Salone');
    expect(list(p)).toHaveLength(1);
  });
  it('il progetto ridotto tiene solo le cose di quell\'edificio; quelle fuori vanno al più vicino', () => {
    const p = twoBuildings();
    const light = { z: 240, color: '#fff', intensity: 1 };
    p.lights = { a: { id: 'a', x: 100, y: 100, entityId: 'light.a', ...light }, b: { id: 'b', x: 900, y: 100, entityId: 'light.b', ...light } };
    p.sensors = { s: { id: 's', x: 750, y: 100, entityId: 'sensor.s', kind: 'temperature' }, t: { id: 't', x: -90, y: 100, entityId: 'sensor.t', kind: 'temperature' } };
    p.openings = { o: { id: 'o', wallId: 'gw0', type: 'garage', offset: 150, width: 200, height: 210, sill: 0 } };
    // muretto isolato vicino al garage
    p.nodes.m0 = { id: 'm0', x: 1150, y: 0 };
    p.nodes.m1 = { id: 'm1', x: 1150, y: 200 };
    p.walls.m = { id: 'm', a: 'm0', b: 'm1', thickness: 10, height: 100 };
    const g = only(p, 'Box auto');
    const c = only(p, 'Casa');
    expect([Object.keys(g.lights!), Object.keys(g.sensors!), Object.keys(g.openings), Object.keys(g.labels)]).toEqual([['b'], ['s'], ['o'], ['lg']]);
    expect([Object.keys(c.lights!), Object.keys(c.sensors!), Object.keys(c.openings), Object.keys(c.labels)]).toEqual([['a'], ['t'], [], []]);
    expect('m' in g.walls && !('m' in c.walls)).toBe(true);
    expect(Object.keys(g.nodes).length + Object.keys(c.nodes).length).toBe(Object.keys(p.nodes).length);
    expect(derive(g).rooms).toHaveLength(1);
  });
});

describe('pannello fisso', () => {
  const b = (tap: HaButton['tap'], label = 'x'): HaButton => ({ id: 'b', label, tap });
  it('pulsanti incompleti', () => {
    expect(buttonIssue(b({ action: 'navigate', path: '/casa' }))).toBeUndefined();
    expect(buttonIssue(b({ action: 'call-service', service: 'script.notte' }))).toBeUndefined();
    for (const bad of [b({ action: 'navigate' }), b({ action: 'toggle' }), b({ action: 'more-info' }), b({ action: 'none' }), b({ action: 'navigate', path: '/casa' }, ' ')]) expect(buttonIssue(bad)).toBeTruthy();
  });
  it('sensori nell\'ordine scelto, senza quelli eliminati; pulsanti incompleti esclusi', () => {
    const p = sampleProject();
    p.haPanel = { sensors: ['umidita_bagno', 'sparito', 'temperatura_esterna'], buttons: [b({ action: 'navigate' }), b({ action: 'navigate', path: '/a' })] };
    const x = panelOf(p, collectEntities(p));
    expect(x.sensors.map((s) => s.id)).toEqual(['umidita_bagno', 'temperatura_esterna']);
    expect(x.buttons).toHaveLength(1);
    // progetti vecchi
    expect(panelOf({ ...p, haPanel: undefined }, collectEntities(p))).toEqual({ sensors: [], buttons: [] });
  });
  it('arriva in Home Assistant nel file della casa', () => {
    const p = { ...sampleProject(), haBuildings: [{ id: 'b', x: 1, y: 2, name: 'Villa' }] };
    const out = readProject(JSON.parse(houseJson(p, cleanOptions({}))));
    expect(out.haPanel).toEqual(p.haPanel);
    expect(out.haBuildings).toEqual(p.haBuildings);
  });
  it('pagina e icone', () => {
    expect(pagePath('http://homeassistant.local:8123/casa/clima')).toBe('/casa/clima');
    expect(pagePath(' /casa ')).toBe('/casa');
    expect(isHaIcon('mdi:garage-open')).toBe(true);
    expect(isHaIcon('🌡')).toBe(false);
  });
  it('un servizio senza entità parte senza entity_id', () => {
    const callService = vi.fn();
    runTap({ action: 'call-service', service: 'script.notte' }, '', { states: {}, callService } as Hass, {} as HTMLElement);
    expect(callService).toHaveBeenCalledWith('script', 'notte', {});
  });
  it('modifiche, annulla e sensore eliminato', () => {
    const st = useStore.getState();
    const p = { ...sampleProject(), id: 'x' };
    st.loadProject(p);
    st.setPanelSensor('umidita_bagno', true);
    expect(useStore.getState().project.haPanel!.sensors).toEqual(['temperatura_esterna', 'temperatura_soggiorno', 'umidita_bagno']);
    expect(isDirty(useStore.getState())).toBe(true);
    st.deleteSensor('temperatura_esterna');
    expect(useStore.getState().project.haPanel!.sensors).toEqual(['temperatura_soggiorno', 'umidita_bagno']);
    useStore.temporal.getState().undo();
    useStore.temporal.getState().undo();
    expect(useStore.getState().project.haPanel).toEqual(p.haPanel);
    st.setHaBuildings([{ id: 'b', x: 10, y: 20, name: 'Villa' }]);
    st.scaleProject(2, { x: 0, y: 0 });
    expect(useStore.getState().project.haBuildings![0]).toMatchObject({ x: 20, y: 40, name: 'Villa' });
  });
});
