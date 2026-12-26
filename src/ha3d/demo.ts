// Pagina di prova della card, senza Home Assistant: stati finti che si accendono e si spengono col tocco.
import type { Project } from '../model/types';
import { readProject, type Sp3dCard } from './card';
import type { CardConfig } from './config';
import { fakeHome } from './fakeHome';
import { LOOKS, type CardStyle } from './looks';
import { sampleProject } from './sample';

const card = document.querySelector('sp-3d-card') as Sp3dCard;
const say = document.getElementById('info')!;
const note = (t: string) => (say.textContent = t);
const home = fakeHome(card, note);

function open(p: Project) {
  const ents = home.open(p);
  note(`${p.name}: ${ents.lights.length} luci, ${ents.sensors.length} sensori, ${ents.contacts.length} porte/finestre, ${ents.cameras.length} telecamere`);
}

const config: CardConfig = { fps: true, altezza: '100%', ritorno: 0, aspetto: 'giorno_notte' };
card.setConfig(config);
open(sampleProject());

const style = document.getElementById('stile') as HTMLSelectElement;
for (const [k, l] of Object.entries(LOOKS)) style.add(new Option(l.name, k));
style.addEventListener('change', () => card.setConfig({ ...config, stile: style.value as CardStyle, ombre: card.look().ombre, nomi: card.look().nomi }));
card.addEventListener('sp3d-look', () => (style.value = card.look().stile));

const btn = (id: string, f: () => void) => document.getElementById(id)!.addEventListener('click', f);
btn('notte', home.night);
btn('luci', home.lights);
btn('colori', home.colors);
btn('porte', home.doors);
const file = document.getElementById('file') as HTMLInputElement;
btn('apri', () => file.click());
file.addEventListener('change', async () => {
  try {
    open(readProject(JSON.parse(await file.files![0].text())));
  } catch (e) {
    note('Non riesco ad aprire il file: ' + (e as Error).message);
  }
  file.value = '';
});
(window as unknown as Record<string, unknown>).sp3dDemo = { card, home };
