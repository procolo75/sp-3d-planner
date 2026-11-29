import { expect, test } from 'vitest';
import { kitchenModules } from './builders';
import { CATALOG_BY_ID, itemParts } from './catalog';

test('i moduli della cucina lineare riempiono tutta la lunghezza', () => {
  for (const W of [100, 150, 180, 210, 240, 270, 300, 360, 420, 480]) {
    const mods = kitchenModules(W);
    console.log(W, mods.map((m) => `${m.kind}:${Math.round(m.w)}`).join(' '));
    expect(mods.reduce((s, m) => s + m.w, 0)).toBeCloseTo(W, 5);
    expect(mods.some((m) => m.kind === 'sink') && mods.some((m) => m.kind === 'hob')).toBe(true);
    expect(Math.max(...mods.map((m) => m.w))).toBeLessThanOrEqual(90);
  }
});

test('la cucina si ricostruisce alla lunghezza reale, senza allargare le ante', () => {
  const cat = CATALOG_BY_ID.kLinear;
  const parts = itemParts(cat, { w: 420, d: 60, h: 215 });
  const xs = parts.filter((p) => p.t === 'box').flatMap((p) => [p.p[0] - p.s[0] / 2, p.p[0] + p.s[0] / 2]);
  expect(Math.min(...xs)).toBeCloseTo(-210, 0);
  expect(Math.max(...xs)).toBeCloseTo(210, 0);
  const flipped = itemParts(cat, { w: 420, d: 60, h: 215, flip: true });
  expect(flipped.length).toBe(parts.length);
  const noUp = itemParts(cat, { w: 420, d: 60, h: 215, noUpper: true });
  expect(noUp.length).toBeLessThan(parts.length);
});
