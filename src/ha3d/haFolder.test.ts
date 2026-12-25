import { describe, expect, it } from 'vitest';
import { findCardFolder, writeFile } from './haFolder';

/** cartella finta: oggetti = cartelle, testi = file */
type Tree = { [name: string]: Tree | string };
const missing = () => Object.assign(new Error('non c\'è'), { name: 'NotFoundError' });
function folder(name: string, t: Tree, spoil = false): FileSystemDirectoryHandle {
  return {
    name,
    async getDirectoryHandle(n: string) {
      if (typeof t[n] !== 'object') throw missing();
      return folder(n, t[n], spoil);
    },
    async getFileHandle(n: string, o?: { create?: boolean }) {
      if (typeof t[n] !== 'string') {
        if (!o?.create) throw missing();
        t[n] = '';
      }
      let buf = '';
      return {
        createWritable: async () => ({ write: async (s: string) => void (buf += s), close: async () => void (t[n] = spoil ? buf.slice(1) : buf) }),
        getFile: async () => ({ text: async () => t[n] }),
      };
    },
  } as unknown as FileSystemDirectoryHandle;
}

describe('cartella di Home Assistant', () => {
  const card = () => ({ 'sp-3d-card.js': 'x', 'casa.sp3d.json': 'vecchia' });
  it('trova la card scegliendo sp-3d-card, www o config', async () => {
    for (const t of [card(), { 'sp-3d-card': card() }, { www: { 'sp-3d-card': card() } }] as Tree[]) expect(await findCardFolder(folder('scelta', t))).not.toBeNull();
    for (const t of [{}, { www: {} }, { 'sp-3d-card': { 'casa.sp3d.json': '' } }] as Tree[]) expect(await findCardFolder(folder('scelta', t))).toBeNull();
  });
  it('sostituisce solo la casa e dice se il file è nuovo', async () => {
    const t: Tree = card();
    expect(await writeFile(folder('sp-3d-card', t), 'casa.sp3d.json', 'nuova')).toEqual({ created: false, same: false });
    expect(await writeFile(folder('sp-3d-card', t), 'casa.sp3d.json', 'nuova')).toEqual({ created: false, same: true });
    expect(await writeFile(folder('sp-3d-card', t), 'mare.sp3d.json', 'mare')).toEqual({ created: true, same: false });
    expect(t).toEqual({ 'sp-3d-card.js': 'x', 'casa.sp3d.json': 'nuova', 'mare.sp3d.json': 'mare' });
  });
  it('aggiorna la card senza toccare la casa', async () => {
    const t: Tree = card();
    expect(await writeFile(folder('sp-3d-card', t), 'sp-3d-card.js', 'nuova card')).toEqual({ created: false, same: false });
    expect(t).toEqual({ 'sp-3d-card.js': 'nuova card', 'casa.sp3d.json': 'vecchia' });
  });
  it('si ferma se la cartella non è collegata o la copia è rovinata', async () => {
    const empty: Tree = {};
    await expect(writeFile(folder('sp-3d-card', empty), 'casa.sp3d.json', 'nuova')).rejects.toThrow('config');
    expect(empty).toEqual({});
    await expect(writeFile(folder('sp-3d-card', card(), true), 'casa.sp3d.json', 'nuova')).rejects.toThrow('diverso');
  });
});
