// Opzioni della card 3D: valori predefiniti e versione, usati sia dalla card sia dall'export del planner.

import type { CardStyle } from './looks';

/** da aumentare a ogni modifica della card: finisce in ?v=… nella risorsa di Home Assistant, che altrimenti tiene la vecchia in cache */
export const CARD_VERSION = '0.10.0';

export interface CardConfig {
  type?: string;
  /** indirizzo del progetto, es. /local/sp-3d-card/casa.sp3d.json */
  file?: string;
  /** aspetto dei materiali; normale (default) è il più leggero */
  stile?: CardStyle;
  /** ombre del sole e angoli ombreggiati negli stili che li hanno (realistico, tramonto, plastico) */
  ombre?: boolean;
  /** bassi (default) = si vede dentro le stanze */
  muri?: 'bassi' | 'alti';
  /** chiara (default) = sempre giorno; giorno_notte = segue sun.sun */
  aspetto?: 'chiara' | 'giorno_notte';
  /** rotazione iniziale, gradi */
  angolo?: number;
  /** inclinazione iniziale, gradi sopra l'orizzonte */
  inclinazione?: number;
  mobili?: boolean;
  /** nomi delle stanze */
  nomi?: boolean;
  /** secondi senza tocchi dopo i quali torna alla vista iniziale (0 = mai) */
  ritorno?: number;
  /** es. 600px, 100vh; se manca riempie lo spazio (vista Pannello) o usa 480px */
  altezza?: string | number;
  /** risoluzione massima: 1 = più veloce, 2 = più nitida */
  risoluzione?: number;
  sfondo?: string;
  /** pannello di sensori e pulsanti all'apertura */
  pannello?: 'aperto' | 'chiuso';
  /** #rrggbb: pulsanti del pannello, quelli attivi e «Casa 3D» */
  colore_pulsanti?: string;
  /** #rrggbb: riquadri dei sensori e pulsanti a riposo */
  colore_riquadri?: string;
  /** mostra fotogrammi al secondo e triangoli */
  fps?: boolean;
}

/** valori usati quando un'opzione manca */
export const DEFAULTS = {
  stile: 'normale',
  ombre: true,
  muri: 'bassi',
  aspetto: 'chiara',
  angolo: 25,
  inclinazione: 52,
  ritorno: 60,
  risoluzione: 1.5,
  mobili: true,
  nomi: true,
  pannello: 'aperto',
} as const;

/** colori facoltativi e quello proposto quando si comincia a sceglierli */
export const COLORS = { sfondo: '#1c1f24', colore_pulsanti: '#2563b8', colore_riquadri: '#191c22' } as const;
export type ColorKey = keyof typeof COLORS;

export const isHex = (s: unknown): s is string => typeof s === 'string' && /^#[0-9a-f]{6}$/i.test(s);

/** colore un po' trasparente e testo che ci si legge sopra */
export function tint(hex: string, alpha: number): { bg: string; fg: string } {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return { bg: `rgba(${r},${g},${b},${alpha})`, fg: 0.299 * r + 0.587 * g + 0.114 * b > 150 ? '#1d2229' : '#ffffff' };
}

/** opzioni che il planner scrive nel file della casa (`card`): così arrivano in Home Assistant insieme ai mobili */
export function fileOptions(raw: unknown): CardConfig {
  const c = (raw as { card?: unknown } | null)?.card;
  if (!c || typeof c !== 'object') return {};
  const keys = [...Object.keys(DEFAULTS), ...Object.keys(COLORS)];
  return Object.fromEntries(Object.entries(c).filter(([k, v]) => keys.includes(k) && v !== null)) as CardConfig;
}

/** inclinazione accettata dalla card (gradi) */
export const clampElevation = (deg: number) => Math.max(10, Math.min(90, deg));
