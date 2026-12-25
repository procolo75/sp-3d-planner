// File per installare la card 3D in Home Assistant: progetto, YAML, istruzioni e ZIP. Funzioni pure.
import { strToU8, zipSync } from 'fflate';
import type { Project } from '../model/types';
import { CARD_VERSION, clampElevation, DEFAULTS, type CardConfig } from './config';
import { isCardStyle, LOOKS } from './looks';
import { openCodePrompt } from './opencode';

/** cartella dello ZIP e, dentro /config/www, di Home Assistant */
export const CARD_DIR = 'sp-3d-card';
const LOCAL = `/local/${CARD_DIR}/`;

/** opzioni scelte nel planner: tutte presenti, tranne lo sfondo (vuoto = quello del tema) */
export type CardOptions = Required<Pick<CardConfig, keyof typeof DEFAULTS>> & { sfondo?: string };

/** ordine delle righe nello YAML */
const KEYS = Object.keys(DEFAULTS) as (keyof typeof DEFAULTS)[];

/** opzioni lette dal browser: quelle mancanti o rovinate tornano al valore predefinito */
export function cleanOptions(raw: unknown): CardOptions {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const n = (k: 'angolo' | 'inclinazione' | 'ritorno' | 'risoluzione', min: number, max: number) => {
    const x = r[k];
    return typeof x === 'number' && Number.isFinite(x) ? Math.max(min, Math.min(max, x)) : DEFAULTS[k];
  };
  const b = (k: 'mobili' | 'nomi' | 'ombre') => (typeof r[k] === 'boolean' ? (r[k] as boolean) : DEFAULTS[k]);
  return {
    stile: isCardStyle(r.stile) ? r.stile : DEFAULTS.stile,
    ombre: b('ombre'),
    muri: r.muri === 'alti' ? 'alti' : 'bassi',
    aspetto: r.aspetto === 'giorno_notte' ? 'giorno_notte' : 'chiara',
    angolo: n('angolo', -180, 180),
    inclinazione: clampElevation(n('inclinazione', 0, 90)),
    ritorno: n('ritorno', 0, 3600),
    risoluzione: n('risoluzione', 0.5, 2),
    mobili: b('mobili'),
    nomi: b('nomi'),
    ...(typeof r.sfondo === 'string' && /^#[0-9a-f]{6}$/i.test(r.sfondo) ? { sfondo: r.sfondo } : {}),
  };
}

/** indirizzo della risorsa in Home Assistant: la versione in fondo fa abbandonare la copia vecchia ai browser */
export const RESOURCE = `${LOCAL}sp-3d-card.js?v=${CARD_VERSION}`;

/** nome del file della casa */
export const houseFile = (slug: string) => `${slug}.sp3d.json`;

/** il progetto senza l'immagine della pianta: pesa e alla card non serve. Non modifica l'originale. */
export const houseJson = (p: Project) => JSON.stringify({ ...p, background: undefined });

/** configurazione da incollare in una card Manuale: tutte le opzioni, così si vede cosa si può cambiare e niente resta sottinteso */
export function cardYaml(slug: string, o: CardOptions): string {
  const lines = ['type: custom:sp-3d-card', `file: ${LOCAL}${houseFile(slug)}`];
  for (const k of KEYS) lines.push(`${k}: ${o[k]}`);
  // tra apici: per lo YAML quello che segue # è un commento
  lines.push(o.sfondo ? `sfondo: '${o.sfondo}'` : "# sfondo: '#1c1f24'   (senza questa riga vale quello dello stile o del tema)");
  return lines.join('\n') + '\n';
}

/** true se è davvero la card: i server di sviluppo rispondono con la pagina del sito anche quando il file manca */
export const isCardScript = (text: string) => !/^\s*</.test(text) && text.includes('sp-3d-card');

/** versione scritta dentro il file della card (undefined = non si riconosce) */
export const cardVersion = (script: string) => /["'`](\d+\.\d+\.\d+)["'`]/.exec(script)?.[1];

/** negativo se `a` è più vecchia di `b`, 0 se uguali */
export function compareVersions(a: string, b: string): number {
  const [x, y] = [a, b].map((v) => v.split('.').map(Number));
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
}

/** percorso nello ZIP → contenuto */
export function cardBundle(p: Project, slug: string, o: CardOptions, script: string, warnings: string[] = []): Record<string, string> {
  return {
    [`${CARD_DIR}/sp-3d-card.js`]: script,
    [`${CARD_DIR}/${houseFile(slug)}`]: houseJson(p),
    [`${CARD_DIR}/${slug}.yaml`]: cardYaml(slug, o),
    [`${CARD_DIR}/PROMPT-OPENCODE.txt`]: openCodePrompt(slug, o),
    [`${CARD_DIR}/LEGGIMI.txt`]: readme(p, slug, warnings),
  };
}

export const zipCard = (files: Record<string, string>): Uint8Array => zipSync(Object.fromEntries(Object.entries(files).map(([path, text]) => [path, strToU8(text)])));

function readme(p: Project, slug: string, warnings: string[]) {
  const house = houseFile(slug);
  return `Card 3D di Home Assistant per «${p.name || slug}»
Creata con SP 3D Planner il ${new Date().toLocaleString('it-IT')} (card ${CARD_VERSION}).

INSTALLAZIONE
1. Copia la cartella «${CARD_DIR}» di questo ZIP dentro /config/www/
   (deve risultare /config/www/${CARD_DIR}/sp-3d-card.js).
   Dal Mac, con la condivisione «config» collegata nel Finder e la cartella in Download,
   apri il Terminale e scrivi:

     xattr -cr ~/Downloads/${CARD_DIR}
     cp -R -X ~/Downloads/${CARD_DIR} /Volumes/config/www/

   Se la cartella /config/www non esisteva, riavvia Home Assistant.
2. Impostazioni → Dashboard → ⋮ → Risorse → Aggiungi risorsa:
     indirizzo  ${RESOURCE}
     tipo       Modulo JavaScript
   Se la voce Risorse non c'è, attiva la «Modalità avanzata» nel tuo profilo utente.
3. Nella dashboard crea una vista di tipo «Pannello», poi Aggiungi card → Manuale
   e incolla il contenuto di ${slug}.yaml.

SE HAI OPENCODE SU HOME ASSISTANT
Può fare lui i passi 2 e 3 e gli aggiornamenti: copia la cartella (passo 1), poi incolla
in OpenCode il testo di PROMPT-OPENCODE.txt. Prima di riavviare ti chiede conferma.

STILE E OPZIONI
Si scrivono nella card (Modifica → Mostra editor di codice), una per riga.
Sceglierli nel planner cambia solo l'anteprima: poi premi «Copia YAML» e incolla
tutto nella card al posto di quello che c'è. Quelle che mancano valgono come indicato.

  stile: ${DEFAULTS.stile}        ${Object.keys(LOOKS).join(', ')}
  ombre: ${DEFAULTS.ombre}           false = senza (realistico, tramonto e plastico, più leggero)
  muri: ${DEFAULTS.muri}           bassi, alti
  aspetto: ${DEFAULTS.aspetto}       chiara, giorno_notte (segue il sole)
  angolo: ${DEFAULTS.angolo}            rotazione iniziale in gradi
  inclinazione: ${DEFAULTS.inclinazione}      gradi sopra l'orizzonte (88 = dall'alto)
  ritorno: ${DEFAULTS.ritorno}           secondi prima di tornare alla vista iniziale, 0 = mai
  risoluzione: ${DEFAULTS.risoluzione}      da 0.5 (veloce) a 2 (nitida)
  mobili: ${DEFAULTS.mobili}          true, false
  nomi: ${DEFAULTS.nomi}            nomi delle stanze: true, false
  sfondo: '#1c1f24'     colore tra apici; se manca è quello del tema
  fps: true             mostra i fotogrammi al secondo, per misurare la fluidità

I pulsanti in alto a destra sulla card cambiano al volo stile, ombre (☀, se lo stile le ha)
e altezza dei muri. Stile e ombre scelti così restano su quel dispositivo, finché non
cambi «stile» o «ombre» nella configurazione della card.

Se il tablet va a scatti: risoluzione 1, poi ombre: false, poi stile: normale.

QUANDO CAMBI LA CASA (mobili, muri, entità)
Nel planner premi «Aggiorna casa» (Chrome o Edge, con «config» collegata al computer).
Oppure a mano: premi «Scarica solo la casa», copia ${house} al posto di quello vecchio:

     xattr -c ~/Downloads/${house}
     cp -X ~/Downloads/${house} /Volumes/config/www/${CARD_DIR}/

e ricarica la pagina. Se il browser lo ha chiamato «${slug}.sp3d (1).json» o simile,
rinominalo prima in ${house}.

QUANDO ESCE UNA NUOVA VERSIONE DELLA CARD
Nel planner premi «Aggiorna card» (oppure ricopia tutta la cartella)
e cambia ?v=… nella risorsa con la nuova versione.
Se in Risorse la card non c'è, è registrata in configuration.yaml, sotto
frontend: extra_module_url: cambia lì ?v=… e riavvia Home Assistant (oppure togli
quella riga e aggiungi la risorsa, così in futuro non serve riavviare).
Sul tablet chiudi del tutto l'app e riaprila.

ATTENZIONE
I file in www si aprono senza password da chiunque raggiunga Home Assistant e ne
conosca l'indirizzo: vale anche per ${house}.
${warnings.length ? '\nAVVISI\n' + warnings.map((w) => '- ' + w).join('\n') + '\n' : ''}`;
}
