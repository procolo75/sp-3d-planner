import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import type { Project } from '../model/types';
import { cardBundle, cardVersion, cardYaml, cleanOptions, compareVersions, houseJson, isCardScript, RESOURCE, zipCard } from './bundle';
import { CARD_VERSION, DEFAULTS } from './config';
import { LOOKS } from './looks';
import { sampleProject } from './sample';

const withPlan = (): Project => ({ ...sampleProject(), background: { src: 'data:image/png;base64,AAAA' } as unknown as Project['background'] });

describe('YAML della card 3D', () => {
  it('contiene sempre tutte le opzioni', () => {
    const y = cardYaml('casa', cleanOptions({})).split('\n');
    expect(y.slice(0, 2)).toEqual(['type: custom:sp-3d-card', 'file: /local/sp-3d-card/casa.sp3d.json']);
    for (const [k, v] of Object.entries(DEFAULTS)) expect(y).toContain(`${k}: ${v}`);
    expect(y.some((l) => l.startsWith('sfondo:'))).toBe(false);
    expect(y.some((l) => l.startsWith('# sfondo:'))).toBe(true);
  });
  it('scrive i valori scelti, anche false e 0', () => {
    const y = cardYaml('casa', cleanOptions({ muri: 'alti', aspetto: 'giorno_notte', angolo: 0, inclinazione: 70, ritorno: 0, risoluzione: 0.75, mobili: false, nomi: false })).split('\n');
    for (const l of ['muri: alti', 'aspetto: giorno_notte', 'angolo: 0', 'inclinazione: 70', 'ritorno: 0', 'risoluzione: 0.75', 'mobili: false', 'nomi: false']) expect(y).toContain(l);
  });
  it('stile e ombre: valori scelti, uno stile sconosciuto torna normale', () => {
    expect(cardYaml('casa', cleanOptions({ stile: 'realistico', ombre: false }))).toContain('\nstile: realistico\nombre: false\n');
    for (const stile of ['boh', 'toString', 3]) expect(cleanOptions({ stile })).toEqual(cleanOptions({}));
  });
  it('lo sfondo sta tra apici, altrimenti # sarebbe un commento', () => {
    expect(cardYaml('casa', cleanOptions({ sfondo: '#1c1f24' }))).toContain("\nsfondo: '#1c1f24'\n");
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
    expect(text('casa_mia.yaml')).toMatch(/file: \/local\/sp-3d-card\/casa_mia\.sp3d\.json\n[^]*muri: alti\n/);
    for (const s of [`/local/sp-3d-card/sp-3d-card.js?v=${CARD_VERSION}`, 'Modulo JavaScript', 'xattr -cr', 'cp -R -X', 'Pannello', 'Luce «x»: manca']) expect(text('LEGGIMI.txt')).toContain(s);
  });
  it('il LEGGIMI spiega ogni opzione e ogni stile', () => {
    const txt = cardBundle(withPlan(), 'casa', cleanOptions({}), '')['sp-3d-card/LEGGIMI.txt'];
    for (const [k, v] of Object.entries(DEFAULTS)) expect(txt).toContain(`  ${k}: ${v} `);
    for (const s of Object.keys(LOOKS)) expect(txt).toContain(s);
    expect(txt).toContain('extra_module_url');
  });
  it('il prompt per OpenCode ha file, risorsa e opzioni di questa casa', () => {
    const txt = cardBundle(withPlan(), 'mare', cleanOptions({ stile: 'realistico', sfondo: '#1c1f24' }), '')['sp-3d-card/PROMPT-OPENCODE.txt'];
    for (const s of ['www/sp-3d-card/mare.sp3d.json', RESOURCE, '   type: custom:sp-3d-card\n   file: /local/sp-3d-card/mare.sp3d.json\n   stile: realistico\n', "   sfondo: '#1c1f24'", 'Non riavviare', 'Aspetta il mio ok']) expect(txt).toContain(s);
  });
  it('la casa è il progetto senza immagine della pianta, e quello aperto non cambia', () => {
    const p = withPlan();
    const before = structuredClone(p);
    const out = JSON.parse(houseJson(p));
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
