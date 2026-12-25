// «Aggiorna casa» e «Aggiorna card»: scrivono direttamente nella cartella sp-3d-card di Home Assistant, montata sul
// computer con Samba. Usa la File System Access API (solo Chrome/Edge): la cartella si sceglie una volta e viene ricordata.
import { get, set } from 'idb-keyval';
import { CARD_DIR } from './bundle';

const KEY = 'planner3d:ha-folder';
export const SCRIPT = 'sp-3d-card.js';

type Folder = FileSystemDirectoryHandle & {
  queryPermission?(o: { mode: 'readwrite' }): Promise<PermissionState>;
  requestPermission?(o: { mode: 'readwrite' }): Promise<PermissionState>;
};
type Win = Window & { showDirectoryPicker?: (o: { id: string; mode: 'readwrite' }) => Promise<Folder> };

export const supportsFolder = () => typeof (window as Win).showDirectoryPicker === 'function';

/** cartella scelta l'ultima volta */
export async function savedFolder(): Promise<Folder | null> {
  try {
    return ((await get(KEY)) as Folder | undefined) ?? null;
  } catch {
    return null;
  }
}

const isMissing = (e: unknown) => ['NotFoundError', 'TypeMismatchError'].includes((e as Error).name);

const hasCard = async (d: FileSystemDirectoryHandle) => {
  try {
    await d.getFileHandle(SCRIPT);
    return true;
  } catch (e) {
    if (isMissing(e)) return false;
    throw e;
  }
};

/** cartella della card a partire da quella scelta: vanno bene anche www e config */
export async function findCardFolder(dir: FileSystemDirectoryHandle): Promise<FileSystemDirectoryHandle | null> {
  for (const path of [[], [CARD_DIR], ['www', CARD_DIR]]) {
    try {
      let d = dir;
      for (const name of path) d = await d.getDirectoryHandle(name);
      if (await hasCard(d)) return d;
    } catch (e) {
      if (!isMissing(e)) throw e;
    }
  }
  return null;
}

/** apre la scelta della cartella e la ricorda. null = annullato */
export async function chooseFolder(): Promise<Folder | null> {
  let picked: Folder;
  try {
    picked = await (window as Win).showDirectoryPicker!({ id: 'sp3d-ha', mode: 'readwrite' });
  } catch (e) {
    if ((e as Error).name === 'AbortError') return null;
    throw e;
  }
  const found = (await findCardFolder(picked)) as Folder | null;
  if (!found) throw new Error(`in «${picked.name}» non trovo ${SCRIPT}. Scegli config → www → ${CARD_DIR}; se non c'è ancora, installa prima la card con lo ZIP`);
  try {
    await set(KEY, found);
  } catch {
    /* non si può ricordare: la prossima volta si sceglie di nuovo */
  }
  return found;
}

/** true se si può già leggere senza chiedere niente (il permesso si può chiedere solo dopo un clic) */
export const readable = async (dir: Folder) => !dir.queryPermission || (await dir.queryPermission({ mode: 'readwrite' })) === 'granted';

/** testo della card installata */
export const readCard = async (dir: FileSystemDirectoryHandle) => (await (await dir.getFileHandle(SCRIPT)).getFile()).text();

/** chiede il permesso di scrivere (il browser può richiederlo a ogni nuova visita) */
export async function allowed(dir: Folder): Promise<boolean> {
  const o = { mode: 'readwrite' } as const;
  if (!dir.queryPermission || (await dir.queryPermission(o)) === 'granted') return true;
  return (await dir.requestPermission?.(o)) === 'granted';
}

/** scrive il file e lo rilegge per controllare la copia. `created` = in Home Assistant non c'era ancora, `same` = era già identico */
export async function writeFile(dir: FileSystemDirectoryHandle, name: string, text: string): Promise<{ created: boolean; same: boolean }> {
  let there = false;
  try {
    there = await hasCard(dir);
  } catch (e) {
    throw new Error(`non riesco a leggere la cartella di Home Assistant (${(e as Error).message})`);
  }
  if (!there) throw new Error('la cartella di Home Assistant non è raggiungibile. Controlla nel Finder che «config» sia collegata, poi riprova');
  let created = false;
  try {
    if ((await (await (await dir.getFileHandle(name)).getFile()).text()) === text) return { created: false, same: true };
  } catch (e) {
    if (!isMissing(e)) throw e;
    created = true;
  }
  // il browser scrive in un file temporaneo e lo scambia alla fine: se si interrompe resta quello di prima
  const file = await dir.getFileHandle(name, { create: true });
  const w = await file.createWritable();
  await w.write(text);
  await w.close();
  const back = await (await dir.getFileHandle(name)).getFile();
  if ((await back.text()) !== text) throw new Error('il file copiato è diverso dall\'originale: riprova, oppure copialo a mano');
  return { created, same: false };
}
