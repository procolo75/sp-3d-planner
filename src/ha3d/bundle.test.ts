import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import type { Project } from '../model/types';
import { cardBundle, cardVersion, cardYaml, cleanOptions, compareVersions, houseJson, isCardScript, RESOURCE, zipCard } from './bundle';
import { CARD_VERSION, DEFAULTS, fileOptions, tint } from './config';
import { LOOKS } from './looks';
import { sampleProject } from './sample';

const withPlan = (): Project => ({ ...sampleProject(), background: { src: 'data:image/png;base64,AAAA' } as unknown as Project['background'] });

describe('YAML della card 3D', () => {
  const active = (y: string) => y.split('\n').filter((l) => l && !l.startsWith('#'));
  it('attive ci sono solo tipo e file: le opzioni arrivano dal file della casa', () => {
    expect(active(cardYaml('casa', cleanOptions({ muri: 'alti', sfondo: '#1c1f24' })))).toEqual(['type: custom:sp-3d-card', 'file: /local/sp-3d-card/casa.sp3d.json']);
  });
  it('elenca tutte le opzioni con i valori scelti, come commento', () => {
    const o = cleanOptions({ stile: 'realistico', ombre: false, angolo: 0, ritorno: 0, sfondo: '#ffffff' });
    const y = cardYaml('casa', o).split('\n');
    for (const k of Object.keys(DEFAULTS) as (keyof typeof DEFAULTS)[]) expect(y).toContain(`# ${k}: ${o[k]}`);
    expect(y).toContain("# sfondo: '#ffffff'");
    expect(y).toContain("# colore_pulsanti: '#2563b8'");
  });
  it('uno stile sconosciuto torna normale', () => {
    for (const stile of ['boh', 'toString', 3]) expect(cleanOptions({ stile })).toEqual(cleanOptions({}));
  });
  it('opzioni salvate rovinate tornano ai valori predefiniti', () => {
    const def = cleanOptions({});
    for (const bad of [null, 'x', { muri: 3, angolo: '9', ritorno: NaN, mobili: 'no', sfondo: "red'\nx: 1" }]) expect(cleanOptions(bad)).toEqual(def);
    expect(cleanOptions({ inclinazione: 2, risoluzione: 9 })).toMatchObject({ inclinazione: 10, risoluzione: 2 });
  });
});

describe('ZIP della card 3D', () => {
  it('contiene la cartella con card, casa, YAML e istruzioni', () => {
    const files = unzipSync(zipCard(cardBundle(withPlan(), 'casa_mia', cleanOptions({ muri: 'alti' }), '/* sp-3d-card è */', ['Luce «x»: manca'])));
    const text = (f: string) => strFromU8(files['sp-3d-card/' + f]);
    expect(Object.keys(files).sort()).toEqual(['LEGGIMI.txt', 'PROMPT-OPENCODE.txt', 'casa_mia.sp3d.json', 'casa_mia.yaml', 'sp-3d-card.js'].map((f) => 'sp-3d-card/' + f));
    expect(text('sp-3d-card.js')).toBe('/* sp-3d-card è */');
    expect(text('casa_mia.yaml')).toContain('file: /local/sp-3d-card/casa_mia.sp3d.json\n');
    expect(JSON.parse(text('casa_mia.sp3d.json')).card.muri).toBe('alti');
    for (const s of [`/local/sp-3d-card/sp-3d-card.js?v=${CARD_VERSION}`, 'Modulo JavaScript', 'xattr -cr', 'cp -R -X', 'Pannello', 'Luce «x»: manca']) expect(text('LEGGIMI.txt')).toContain(s);
  });
  it('il LEGGIMI spiega ogni opzione e ogni stile', () => {
    const txt = cardBundle(withPlan(), 'casa', cleanOptions({}), '')['sp-3d-card/LEGGIMI.txt'];
    for (const [k, v] of Object.entries(DEFAULTS)) expect(txt).toContain(`  ${k}: ${v} `);
    for (const s of Object.keys(LOOKS)) expect(txt).toContain(s);
    expect(txt).toContain('extra_module_url');
  });
  it('il prompt per OpenCode ha file e risorsa di questa casa', () => {
    const txt = cardBundle(withPlan(), 'mare', cleanOptions({}), '')['sp-3d-card/PROMPT-OPENCODE.txt'];
    for (const s of ['www/sp-3d-card/mare.sp3d.json', RESOURCE, '   type: custom:sp-3d-card\n   file: /local/sp-3d-card/mare.sp3d.json\n', 'Non riavviare', 'Aspetta il mio ok']) expect(txt).toContain(s);
  });
  it('le opzioni viaggiano nel file della casa e la card le rilegge uguali', () => {
    const o = cleanOptions({ stile: 'tramonto', ombre: false, muri: 'alti', angolo: 90, inclinazione: 70, sfondo: '#102030', pannello: 'chiuso', colore_pulsanti: '#ff8800', colore_riquadri: '#ffffff' });
    expect(o).toMatchObject({ pannello: 'chiuso', colore_pulsanti: '#ff8800', colore_riquadri: '#ffffff' });
    expect(cleanOptions({ pannello: 'boh', colore_pulsanti: 'red' })).toEqual(cleanOptions({}));
    expect([tint('#ffffff', 1).fg, tint('#191c22', 0.5)]).toEqual(['#1d2229', { bg: 'rgba(25,28,34,0.5)', fg: '#ffffff' }]);
    expect(fileOptions(JSON.parse(houseJson(withPlan(), o)))).toEqual(o);
    // un file vecchio o rovinato non porta opzioni; le chiavi estranee si scartano
    for (const bad of [null, {}, { card: 'x' }, { card: null }]) expect(fileOptions(bad)).toEqual({});
    expect(fileOptions({ card: { file: '/altro', type: 'x', muri: 'alti' } })).toEqual({ muri: 'alti' });
  });
  it('la casa è il progetto senza immagine della pianta, e quello aperto non cambia', () => {
    const p = withPlan();
    const before = structuredClone(p);
    const out = JSON.parse(houseJson(p, cleanOptions({})));
    delete out.card;
    const { background, ...rest } = before;
    expect(background).toBeDefined();
    expect(out).toEqual(JSON.parse(JSON.stringify(rest)));
    expect(out).not.toHaveProperty('background');
    cardBundle(p, 'casa', cleanOptions({}), '');
    expect(p).toEqual(before);
  });
  it('versione della card installata', () => {
    expect(cardVersion('const a="187",b="0.4.0";')).toBe('0.4.0');
    expect(cardVersion('niente')).toBeUndefined();
    expect(compareVersions('0.4.0', '0.4.0')).toBe(0);
    expect(compareVersions('0.4.9', '0.4.10')).toBeLessThan(0);
    expect(compareVersions('1.0.0', '0.9.9')).toBeGreaterThan(0);
  });
  it('riconosce la pagina del sito arrivata al posto della card', () => {
    expect(isCardScript('customElements.define("sp-3d-card",X)')).toBe(true);
    expect(isCardScript('<!doctype html><title>sp-3d-card</title>')).toBe(false);
    expect(isCardScript('')).toBe(false);
  });
});
