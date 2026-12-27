import { beforeEach, describe, expect, it, vi } from 'vitest';

/** pagina finta: indirizzo, eventi e elementi aggiunti a body */
function page(path: string, saved: Record<string, string> = {}) {
  const win = new EventTarget();
  const body: { text: string; click: () => void }[] = [];
  const location = { pathname: '', search: '' };
  const go = (p: string) => ([location.pathname, location.search] = [p.split('?')[0], p.includes('?') ? '?' + p.split('?')[1] : '']);
  go(path);
  vi.stubGlobal('window', win);
  vi.stubGlobal('location', location);
  vi.stubGlobal('history', { pushState: (_: unknown, __: string, p: string) => go(p) });
  vi.stubGlobal('sessionStorage', { getItem: (k: string) => saved[k] ?? null, setItem: (k: string, v: string) => (saved[k] = v), removeItem: (k: string) => delete saved[k] });
  vi.stubGlobal('document', {
    createElement: () => {
      const el: Record<string, unknown> = {
        style: {},
        textContent: '',
        setAttribute: () => undefined,
        addEventListener: (_: string, f: () => void) => void (el.click = f),
        click: () => undefined,
        remove: () => void body.splice(body.indexOf(el as never), 1),
      };
      return el;
    },
    body: { append: (el: never) => body.push(el) },
  });
  return { win, body, location, go, saved };
}

describe('pulsante «Casa 3D»', () => {
  beforeEach(() => vi.resetModules());
  const load = () => import('./back');

  it('compare aprendo una pagina, resta tra le dashboard e riporta alla casa', async () => {
    const p = page('/casa/0?kiosk');
    const b = await load();
    b.leaveHouse(256, () => b.navigate('/clima/0'));
    expect(p.body).toHaveLength(1);
    b.navigate('/energy');
    expect(p.body).toHaveLength(1);
    p.body[0].click();
    expect(p.location).toEqual({ pathname: '/casa/0', search: '?kiosk' });
    expect(p.body).toHaveLength(0);
    expect(p.saved).toEqual({});
  });
  it('sparisce anche tornando con Indietro o dal menu', async () => {
    const p = page('/casa/0');
    const b = await load();
    b.leaveHouse(0, () => b.navigate('/clima/0'));
    p.go('/casa/0');
    p.win.dispatchEvent(new Event('popstate'));
    expect(p.body).toHaveLength(0);
    b.leaveHouse(0, () => b.navigate('/clima/0'));
    p.go('/casa');
    b.houseShown();
    expect(p.body).toHaveLength(0);
  });
  it('aprendo più pagine il pulsante resta uno solo; verso la stessa pagina non compare', async () => {
    const p = page('/casa/0');
    const b = await load();
    b.leaveHouse(0, () => b.navigate('/casa/0?x=1'));
    expect(p.body).toHaveLength(0);
    b.leaveHouse(0, () => b.navigate('/a'));
    b.leaveHouse(0, () => b.navigate('/b'));
    expect(p.body).toHaveLength(1);
  });
  it('si ripristina dopo un ricaricamento, ma non con dati rovinati o già sulla casa', async () => {
    const home = JSON.stringify({ path: '/casa/0', left: 0 });
    for (const [path, saved, n] of [['/clima/0', home, 1], ['/casa/0', home, 0], ['/clima/0', '{', 0], ['/clima/0', '{"path":"https://x","left":0}', 0]] as const) {
      vi.resetModules();
      const p = page(path, { 'sp3d-card:casa': saved });
      (await load()).restoreBack();
      expect(p.body, path + saved).toHaveLength(n);
    }
  });
});
