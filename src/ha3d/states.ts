// Traduce gli stati di Home Assistant in quello che mostra la card. Funzioni pure, provate nei test.
import type { SensorKind, TapAction } from '../model/types';
import type { LampState } from './view';

export interface HassEntity {
  state: string;
  attributes: Record<string, unknown>;
}
export interface Hass {
  states: Record<string, HassEntity | undefined>;
  callService(domain: string, service: string, data?: Record<string, unknown>): unknown;
  locale?: { language?: string };
}

const num = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : undefined);

export function lampState(e: HassEntity | undefined): LampState {
  const on = e?.state === 'on';
  const b = num(e?.attributes.brightness);
  const c = e?.attributes.rgb_color;
  return { on, brightness: b === undefined ? 1 : Math.max(0, Math.min(1, b / 255)), color: on && Array.isArray(c) && c.length === 3 ? (c as [number, number, number]) : undefined };
}

/** 0 = chiusa … 1 = aperta; per i `cover` conta la posizione. undefined = stato sconosciuto */
export function openAmount(e: HassEntity | undefined): number | undefined {
  if (!e || e.state === 'unavailable' || e.state === 'unknown') return undefined;
  const pos = num(e.attributes.current_position);
  if (pos !== undefined) return Math.max(0, Math.min(1, pos / 100));
  return ['on', 'open', 'opening', 'unlocked'].includes(e.state) ? 1 : 0;
}

export type Tone = 'ok' | 'warn' | 'bad' | 'plain' | 'off';

/** testo e colore di un sensore */
export function sensorText(kind: SensorKind, e: HassEntity | undefined, lang = 'it'): { text: string; tone: Tone } {
  if (!e || e.state === 'unavailable' || e.state === 'unknown') return { text: '—', tone: 'off' };
  if (kind === 'door' || kind === 'window') return openAmount(e) ? { text: 'Aperta', tone: 'bad' } : { text: 'Chiusa', tone: 'ok' };
  const unit = typeof e.attributes.unit_of_measurement === 'string' ? e.attributes.unit_of_measurement : '';
  const n = e.state.trim() === '' ? NaN : Number(e.state);
  if (!Number.isFinite(n)) return { text: e.state, tone: 'plain' };
  const text = n.toLocaleString(lang, { maximumFractionDigits: kind === 'co2' ? 0 : 1 }) + (unit ? (unit === '%' ? unit : ' ' + unit) : '');
  // stesse soglie della mappa ha-floorplan
  if (kind === 'co2') return { text, tone: n < 800 ? 'ok' : n <= 1200 ? 'warn' : 'bad' };
  return { text, tone: 'plain' };
}

/** esegue l'azione al tocco scelta nel planner. `own`: entità dell'elemento, vuota per i pulsanti */
export function runTap(t: TapAction, own: string, hass: Hass, el: HTMLElement) {
  const target = t.entity || own;
  switch (t.action) {
    case 'none':
      return;
    case 'more-info':
      el.dispatchEvent(new CustomEvent('hass-more-info', { detail: { entityId: target }, bubbles: true, composed: true }));
      return;
    case 'toggle':
      hass.callService('homeassistant', 'toggle', { entity_id: target });
      return;
    case 'call-service': {
      const [domain, service] = t.service!.split('.');
      hass.callService(domain, service, target ? { entity_id: target } : {});
      return;
    }
    case 'navigate':
      history.pushState(null, '', t.path!);
      window.dispatchEvent(new CustomEvent('location-changed', { detail: { replace: false }, bubbles: true, composed: true }));
      return;
    case 'url':
      window.open(t.url!, '_blank', 'noopener');
  }
}
