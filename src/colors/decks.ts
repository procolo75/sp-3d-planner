// Mazzette di colori supportate. Per ora una sola: Sikkens 5051 Color Concept.
import type { Paint } from '../model/types';

export interface DeckColor extends Paint {
  family: string;
}
export interface Deck {
  id: string;
  name: string;
  families: { name: string; colors: DeckColor[] }[];
}

export const DECKS = [{ id: 'sikkens-5051', name: 'Sikkens 5051 Color Concept' }] as const;

/** nome della mazzetta di una tinta */
export const deckName = (id: string) => DECKS.find((d) => d.id === id)?.name ?? id;

/** la mazzetta si carica solo quando serve (sono circa duemila tinte) */
export async function loadDeck(id: string): Promise<Deck> {
  if (id !== 'sikkens-5051') throw new Error('Mazzetta non supportata: ' + id);
  const raw = (await import('./sikkens5051.json')).default as { families: { name: string; colors: string[][] }[] };
  return {
    id,
    name: deckName(id),
    families: raw.families.map((f) => ({ name: f.name, colors: f.colors.map(([code, hex]) => ({ deck: id, code, hex: '#' + hex, family: f.name })) })),
  };
}

const plain = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '');
/** cerca per codice, anche parziale e senza punti («e810» trova E8.10.60) */
export function searchDeck(deck: Deck, text: string): DeckColor[] {
  const q = plain(text);
  if (!q) return [];
  const all = deck.families.flatMap((f) => f.colors);
  const starts = all.filter((c) => plain(c.code).startsWith(q));
  return starts.length ? starts : all.filter((c) => plain(c.code).includes(q));
}
