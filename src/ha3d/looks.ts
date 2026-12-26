// Stili della card 3D: colori di sole e cielo, contorni e sfondo. Lo shader che li disegna è in material.ts.

export type CardStyle = 'normale' | 'plastico' | 'disegno' | 'blueprint' | 'realistico' | 'tramonto';

type RGB = [number, number, number];

export interface Look {
  name: string;
  /** come lo shader tratta i colori */
  shade: 'normale' | 'plastico' | 'disegno' | 'blueprint' | 'realistico';
  /** ombre del sole e angoli ombreggiati, calcolati una volta sola (vedi bake.ts) */
  soft?: { sun: RGB; sunColor: RGB; sky: RGB; ground: RGB };
  /** colore dei contorni */
  edge?: string;
  /** sfondo se non se ne sceglie uno: dove manca vale quello del tema */
  bg?: string;
}

export const LOOKS: Record<CardStyle, Look> = {
  normale: { name: 'Normale', shade: 'normale' },
  realistico: { name: '✨ Realistico', shade: 'realistico', soft: { sun: [0.5, 0.74, 0.45], sunColor: [0.72, 0.66, 0.56], sky: [0.62, 0.64, 0.67], ground: [0.44, 0.41, 0.37] } },
  tramonto: { name: '🌅 Tramonto', shade: 'realistico', soft: { sun: [-0.72, 0.46, 0.52], sunColor: [1.05, 0.6, 0.28], sky: [0.5, 0.46, 0.52], ground: [0.4, 0.31, 0.3] } },
  plastico: { name: 'Plastico', shade: 'plastico', edge: '#9d978d', soft: { sun: [0.5, 0.74, 0.45], sunColor: [0.52, 0.5, 0.47], sky: [0.68, 0.68, 0.68], ground: [0.5, 0.49, 0.47] } },
  disegno: { name: 'Disegno', shade: 'disegno', edge: '#1b1b1b', bg: '#ffffff' },
  blueprint: { name: 'Blueprint', shade: 'blueprint', edge: '#e8f1ff', bg: '#163d73' },
};

export const isCardStyle = (s: unknown): s is CardStyle => typeof s === 'string' && Object.keys(LOOKS).includes(s);
/** stile da usare davvero: uno sconosciuto (scritto male nello YAML) vale «normale» */
export const lookOf = (s: unknown): Look => LOOKS[isCardStyle(s) ? s : 'normale'];

/** stile, ombre e nomi delle stanze scelti dai pulsanti sulla card */
export interface LiveLook {
  stile: CardStyle;
  ombre: boolean;
  nomi: boolean;
}

/** legge la scelta ricordata sul dispositivo: stile e ombre valgono finché nella configurazione della card restano quelli di allora (`base`), e così, per conto loro, i nomi */
export function rememberedLook(text: string | null, base: LiveLook): LiveLook | undefined {
  try {
    const r = JSON.parse(text ?? 'null');
    const look = isCardStyle(r?.stile) && typeof r.ombre === 'boolean' && r.base?.stile === base.stile && r.base?.ombre === base.ombre;
    const names = typeof r?.nomi === 'boolean' && r.base?.nomi === base.nomi;
    if (look || names) return { ...(look ? { stile: r.stile, ombre: r.ombre } : { stile: base.stile, ombre: base.ombre }), nomi: names ? r.nomi : base.nomi };
  } catch {
    /* rovinata: si ignora */
  }
  return undefined;
}

/** superfici disegnate dallo shader in «realistico»: il numero viaggia nell'opacità dei vertici, che sui solidi non serve */
export const SURFACE = { none: 0, parquet: 1, tiles: 2, stone: 3, concrete: 4, wood: 5 } as const;
