import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { Opening } from '../model/types';
import { skyDirections } from './bake';
import { buildHouse, Batch } from './house';
import { isCardStyle, LOOKS, rememberedLook, SURFACE, type CardStyle } from './looks';
import { sampleProject } from './sample';
import { lampState, openAmount, runTap, sensorText, type Hass } from './states';

const e = (state: string, attributes: Record<string, unknown> = {}) => ({ state, attributes });

describe('stati di Home Assistant', () => {
  it('luci: spenta, accesa, colore e intensità', () => {
    expect(lampState(undefined).on).toBe(false);
    expect(lampState(e('unavailable')).on).toBe(false);
    expect(lampState(e('on'))).toEqual({ on: true, brightness: 1, color: undefined });
    expect(lampState(e('on', { brightness: 51, rgb_color: [255, 0, 0] }))).toEqual({ on: true, brightness: 0.2, color: [255, 0, 0] });
  });
  it('aperture: sensori, cover con posizione e stati sconosciuti', () => {
    expect(openAmount(e('on'))).toBe(1);
    expect(openAmount(e('off'))).toBe(0);
    expect(openAmount(e('open', { current_position: 40 }))).toBe(0.4);
    expect(openAmount(e('closed'))).toBe(0);
    expect(openAmount(e('unavailable'))).toBeUndefined();
  });
  it('sensori: formato italiano e soglie della CO2', () => {
    expect(sensorText('temperature', e('21.46', { unit_of_measurement: '°C' })).text).toBe('21,5 °C');
    expect(sensorText('co2', e('799')).tone).toBe('ok');
    expect(sensorText('co2', e('1200')).tone).toBe('warn');
    expect(sensorText('co2', e('1201')).tone).toBe('bad');
    expect(sensorText('door', e('on'))).toEqual({ text: 'Aperta', tone: 'bad' });
    expect(sensorText('generic', undefined).text).toBe('—');
  });
  it('azioni al tocco verso la propria entità o un\'altra', () => {
    const callService = vi.fn();
    const hass: Hass = { states: {}, callService };
    const el = { dispatchEvent: vi.fn() } as unknown as HTMLElement;
    runTap({ action: 'toggle' }, 'light.a', hass, el);
    expect(callService).toHaveBeenLastCalledWith('homeassistant', 'toggle', { entity_id: 'light.a' });
    runTap({ action: 'call-service', service: 'cover.toggle', entity: 'cover.b' }, 'light.a', hass, el);
    expect(callService).toHaveBeenLastCalledWith('cover', 'toggle', { entity_id: 'cover.b' });
    runTap({ action: 'none' }, 'light.a', hass, el);
    expect(callService).toHaveBeenCalledTimes(2);
  });
});

describe('casa 3D', () => {
  const p = sampleProject();
  it('poche mesh anche con la casa arredata', () => {
    const h = buildHouse(p);
    h.root.add(h.shell(true).group);
    let n = 0;
    h.root.traverse((x) => (n += +(x as THREE.Mesh).isMesh || 0));
    expect(h.rooms.map((r) => r.name)).toContain('Cucina');
    expect(n).toBeLessThan(30);
  });
  it('ogni luce sta nella sua stanza', () => {
    const h = buildHouse(p);
    const of = (name: string) => h.rooms.find((r) => r.name === name)!.lights.map((l) => l.entityId).sort();
    expect(of('Soggiorno')).toEqual(['light.pranzo', 'light.soggiorno']);
    expect(of('Bagno')).toEqual(['light.bagno']);
  });
  it('muri bassi e alti hanno altezze diverse', () => {
    const h = buildHouse(p);
    const top = (low: boolean) => new THREE.Box3().setFromObject(h.shell(low).group).max.y;
    expect(top(true)).toBeLessThan(1.15);
    expect(top(false)).toBeCloseTo(2.8, 1);
  });
  it('porte, finestre, scorrevoli e garage si muovono e tornano al loro posto', () => {
    for (const type of ['door', 'window', 'sliding', 'garage'] as const)
      for (const low of [true, false]) {
        const [id, o] = Object.entries(p.openings).find(([, x]) => x.haEntity === 'binary_sensor.porta_cameretta')!;
        const op: Opening = { ...o, type, sill: type === 'window' ? 90 : 0, height: type === 'window' ? 120 : 210 };
        const c = buildHouse({ ...p, openings: { ...p.openings, [id]: op } }).shell(low).contacts.get('binary_sensor.porta_cameretta')!;
        const snap = () => {
          const out: number[] = [];
          c.objs.forEach((g) => out.push(...g.position.toArray(), g.rotation.x, g.rotation.y));
          return out.map((x) => Math.round(x * 1000) / 1000 + 0);
        };
        const closed = snap();
        c.apply(1);
        expect(snap(), type).not.toEqual(closed);
        c.apply(0);
        expect(snap(), type).toEqual(closed);
      }
  });
});

describe('stili della card', () => {
  const p = sampleProject();
  const count = (style?: CardStyle, shadows?: boolean) => {
    const h = buildHouse(p, { style, shadows });
    h.root.add(h.shell(true).group);
    let meshes = 0;
    let lines = 0;
    h.root.traverse((x) => ((meshes += +!!(x as THREE.Mesh).isMesh), (lines += +!!(x as THREE.LineSegments).isLineSegments)));
    return { meshes, lines };
  };
  it('restano leggeri: mai più mesh del normale, contorni in pochi oggetti', () => {
    const base = count();
    expect(base.lines).toBe(0);
    for (const k of Object.keys(LOOKS) as CardStyle[]) {
      const n = count(k);
      expect(n.meshes, k).toBeLessThanOrEqual(base.meshes);
      if (LOOKS[k].edge) expect(n.lines, k).toBeGreaterThan(0);
      else expect(n.lines, k).toBe(0);
      expect(n.lines, k).toBeLessThan(10);
    }
  });
  it('senza ombre tornano quelle di contatto', () => {
    expect(count('realistico', false).meshes).toBe(count('realistico').meshes + 1);
  });
  it('il numero della superficie sopravvive agli 8 bit del vertice', () => {
    for (const n of Object.values(SURFACE)) {
      const b = new Batch();
      b.add(new THREE.BoxGeometry(1, 1, 1), new THREE.Matrix4(), '#ffffff', n / 255);
      expect(b.geometry().getAttribute('color').array[3]).toBe(n);
    }
  });
  it('le direzioni del cielo sommano esattamente a 1 (8 bit) e guardano in alto', () => {
    const d = skyDirections();
    expect(d.length * 5).toBe(255);
    for (const v of d) {
      expect(v.length()).toBeCloseTo(1);
      expect(v.y).toBeGreaterThan(0.2);
    }
  });
  it('la scelta fatta sul dispositivo vale finché la configurazione non cambia', () => {
    const base = { stile: 'normale', ombre: true, nomi: true } as const;
    const saved = JSON.stringify({ stile: 'tramonto', ombre: false, nomi: false, base });
    expect(rememberedLook(saved, base)).toEqual({ stile: 'tramonto', ombre: false, nomi: false });
    // stile/ombre e nomi scadono ognuno per conto suo
    expect(rememberedLook(saved, { ...base, stile: 'plastico' })).toEqual({ stile: 'plastico', ombre: true, nomi: false });
    expect(rememberedLook(saved, { ...base, nomi: false })).toEqual({ stile: 'tramonto', ombre: false, nomi: false });
    expect(rememberedLook(saved, { stile: 'plastico', ombre: true, nomi: false })).toBeUndefined();
    // scelta salvata dalla card 0.5, senza i nomi
    const old = JSON.stringify({ stile: 'tramonto', ombre: false, base: { stile: 'normale', ombre: true } });
    expect(rememberedLook(old, base)).toEqual({ stile: 'tramonto', ombre: false, nomi: true });
    for (const bad of [null, '{', '{}', '{"stile":"boh","ombre":true}']) expect(rememberedLook(bad, base)).toBeUndefined();
  });
  it('riconosce solo gli stili veri', () => {
    expect(isCardStyle('tramonto')).toBe(true);
    for (const s of ['toString', '', undefined, 1]) expect(isCardStyle(s)).toBe(false);
  });
});
