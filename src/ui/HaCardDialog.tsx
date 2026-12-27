// «Card 3D per Home Assistant»: prova la card con il progetto aperto, sceglie le opzioni e scarica i file da copiare in HA.
import { useEffect, useMemo, useRef, useState } from 'react';
import { collectEntities, slugify } from '../ha/entities';
import { cardBundle, cardVersion, cardYaml, cleanOptions, compareVersions, houseFile, houseJson, isCardScript, RESOURCE, zipCard, type CardOptions } from '../ha3d/bundle';
import '../ha3d/card';
import type { Sp3dCard } from '../ha3d/card';
import { CARD_VERSION, COLORS, DEFAULTS, type ColorKey } from '../ha3d/config';
import { fakeHome, type FakeHome } from '../ha3d/fakeHome';
import { LOOKS, type CardStyle, type LiveLook } from '../ha3d/looks';
import { openCodePrompt } from '../ha3d/opencode';
import { allowed, chooseFolder, readable, readCard, savedFolder, SCRIPT, supportsFolder, writeFile } from '../ha3d/haFolder';
import { derive } from '../model/derived';
import { useStore } from '../model/store';
import { HaBuildings, HaPanelEditor } from './HaPanelEditor';
import { notify } from './Notice';

/** opzioni salvate nel browser, per nome della casa */
const optionsKey = (slug: string) => `planner3d:ha-card:${slug}`;
function loadOptions(slug: string): CardOptions | null {
  try {
    const s = localStorage.getItem(optionsKey(slug));
    return s ? cleanOptions(JSON.parse(s)) : null;
  } catch {
    return null;
  }
}
function saveOptions(slug: string, o: CardOptions) {
  try {
    localStorage.setItem(optionsKey(slug), JSON.stringify(o));
  } catch {
    /* spazio pieno: pazienza */
  }
}

async function fetchCard(): Promise<string> {
  const url = import.meta.env.BASE_URL + 'ha/sp-3d-card.js';
  const r = await fetch(url, { cache: 'no-cache' });
  const text = r.ok ? await r.text() : '';
  if (!isCardScript(text)) throw new Error(`manca il file della card (${url}). Ricarica la pagina e riprova; se il programma gira sul tuo computer esegui «npm run build:card»`);
  return text;
}

function save(name: string, data: BlobPart, type: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([data], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/** da che lato della pianta si guarda: la freccia è la direzione dello sguardo */
const SIDES: [string, number, string][] = [
  ['↑', 0, 'dal basso della pianta'],
  ['↖', 45, 'dall\'angolo in basso a destra'],
  ['←', 90, 'da destra'],
  ['↙', 135, 'dall\'angolo in alto a destra'],
  ['↓', 180, 'dall\'alto della pianta'],
  ['↘', -135, 'dall\'angolo in alto a sinistra'],
  ['→', -90, 'da sinistra'],
  ['↗', -45, 'dall\'angolo in basso a sinistra'],
];
const TILTS: [string, number][] = [
  ['Bassa', 30],
  ['Media', 52],
  ['Alta', 70],
  ['Dall\'alto', 90],
];

/** cosa ha cambiato «Aggiorna Home Assistant» */
interface Done {
  /** la casa o le opzioni erano diverse */
  house: boolean;
  /** il file della casa non c'era ancora: forse il nome non è quello usato nella card */
  created: boolean;
  /** copiata una card nuova: va cambiato l'indirizzo della risorsa */
  card: boolean;
  /** vista iniziale inviata */
  view: string;
  /** si arriva da una card che teneva le opzioni nella dashboard */
  oldYaml: boolean;
}
/** prima versione che legge le opzioni dal file della casa */
const OPTIONS_IN_FILE = '0.5.0';

const preview = (o: CardOptions) => ({ ...o, altezza: '100%' });

export default function HaCardDialog({ onClose }: { onClose: () => void }) {
  const project = useStore((s) => s.project);
  const [slug, setSlug] = useState(() => slugify(project.name || 'casa'));
  const [opts, setOpts] = useState<CardOptions>(() => loadOptions(slug) ?? cleanOptions({}));
  const [busy, setBusy] = useState(false);
  /** ultima azione fatta nell'anteprima */
  const [note, setNote] = useState('');
  /** cartella sp-3d-card di Home Assistant, montata con Samba (undefined = la sto ancora cercando) */
  const [folder, setFolder] = useState<Awaited<ReturnType<typeof savedFolder>> | undefined>(undefined);
  /** esito di «Aggiorna Home Assistant»: resta scritto, con i passaggi da fare là */
  const [done, setDone] = useState<Done | null>(null);
  /** versione della card in Home Assistant: undefined = da controllare, null = non riconosciuta */
  const [installed, setInstalled] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    void savedFolder().then(async (dir) => {
      setFolder(dir);
      try {
        // se il permesso c'è già si controlla da soli, altrimenti serve un clic
        if (dir && (await readable(dir))) setInstalled(cardVersion(await readCard(dir)) ?? null);
      } catch {
        /* cartella non collegata: resta il pulsante */
      }
    });
  }, []);
  const host = useRef<HTMLDivElement>(null);
  const card = useRef<Sp3dCard | null>(null);
  const home = useRef<FakeHome | null>(null);
  const firstOpts = useRef(opts);

  const ents = useMemo(() => collectEntities(project, derive(project)), [project]);
  const nWalls = Object.keys(project.walls).length;

  /** la casa è stata girata a mano dopo l'ultima scelta della vista */
  const turned = useRef(false);
  const set = (patch: Partial<CardOptions>) => {
    if ('angolo' in patch) turned.current = false;
    const next = { ...opts, ...patch };
    setOpts(next);
    saveOptions(slugify(slug), next);
  };
  /** nome scritto: se per quella casa ci sono opzioni salvate si riprendono */
  const commitSlug = () => {
    const s = slugify(slug);
    setSlug(s);
    const saved = loadOptions(s);
    if (saved) setOpts(saved);
    else saveOptions(s, opts);
  };

  // la card vera, montata a mano; togliendola dalla pagina libera da sola la scheda grafica
  useEffect(() => {
    const el = document.createElement('sp-3d-card') as Sp3dCard;
    el.setConfig(preview(firstOpts.current));
    host.current!.append(el);
    card.current = el;
    home.current = fakeHome(el, setNote);
    return () => {
      el.remove();
      card.current = home.current = null;
    };
  }, []);
  // stile, ombre e nomi cambiati con i pulsanti sull'anteprima diventano le opzioni scelte
  useEffect(() => {
    const el = card.current;
    const h = (e: Event) => {
      const next = { ...opts, ...(e as CustomEvent<LiveLook & Partial<CardOptions>>).detail };
      setOpts(next);
      saveOptions(slugify(slug), next);
    };
    el?.addEventListener('sp3d-look', h);
    return () => el?.removeEventListener('sp3d-look', h);
  }, [opts, slug]);
  useEffect(() => void home.current?.open(project), [project]);
  // ogni cambio ricostruisce la casa: si aspetta un attimo mentre si scrive un numero o si sceglie un colore
  useEffect(() => {
    const t = setTimeout(() => card.current?.setConfig(preview(opts)), 150);
    return () => clearTimeout(t);
  }, [opts]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [busy, onClose]);

  /** opzioni da inviare: se la casa è stata girata a mano vale la vista che si ha davanti */
  const current = (): CardOptions => {
    const a = turned.current ? card.current?.angles() : undefined;
    if (!a) return opts;
    set(a);
    return { ...opts, ...a };
  };

  const useView = () => {
    const a = card.current?.angles();
    if (!a) return;
    set(a);
    notify(`Vista iniziale: rotazione ${a.angolo}°, inclinazione ${a.inclinazione}°`);
  };

  const downloadZip = async () => {
    const s = slugify(slug);
    const o = current();
    setBusy(true);
    try {
      const zip = zipCard(cardBundle(project, s, o, await fetchCard(), ents.warnings));
      save(`sp-3d-card-${s}.zip`, zip as Uint8Array<ArrayBuffer>, 'application/zip');
      notify(`Scaricato «sp-3d-card-${s}.zip»: dentro c'è LEGGIMI.txt con i passaggi per Home Assistant`);
    } catch (e) {
      notify('Non riesco a creare lo ZIP: ' + (e as Error).message, true);
    }
    setBusy(false);
  };

  const downloadHouse = () => {
    const f = houseFile(slugify(slug));
    save(f, houseJson(project, current()), 'application/json');
    notify(`Scaricato «${f}» (casa e opzioni): copialo in /config/www/sp-3d-card/ al posto di quello vecchio e ricarica la pagina`);
  };

  /** cartella di Home Assistant con il permesso di scrivere (null = scelta annullata). `ask` = scegline un'altra */
  const openFolder = async (ask = false) => {
    let dir = ask ? null : folder;
    if (!dir) {
      dir = await chooseFolder();
      if (dir) setFolder(dir);
    }
    if (dir && !(await allowed(dir))) throw new Error('il browser non ha il permesso di scrivere nella cartella. Riprova e scegli «Consenti»');
    return dir;
  };
  const inHa = async (job: () => Promise<void>) => {
    setBusy(true);
    try {
      await job();
    } catch (e) {
      notify('Home Assistant: ' + (e as Error).message, true);
    }
    setBusy(false);
  };

  /** casa, opzioni e, se è più vecchia, anche la card */
  const updateAll = () =>
    inHa(async () => {
      setDone(null);
      const o = current();
      const dir = await openFolder();
      if (!dir) return;
      const script = await fetchCard();
      const before = cardVersion(await readCard(dir)) ?? null;
      const house = await writeFile(dir, houseFile(slugify(slug)), houseJson(project, o));
      // una card più nuova di questo planner (pagina rimasta aperta) non si sostituisce
      const newer = !!before && compareVersions(before, CARD_VERSION) > 0;
      const card = !newer && !(await writeFile(dir, SCRIPT, script)).same;
      setInstalled(newer ? before : CARD_VERSION);
      setDone({ house: !house.same, created: house.created, card, view: `rotazione ${o.angolo}°, inclinazione ${o.inclinazione}°`, oldYaml: card && (!before || compareVersions(before, OPTIONS_IN_FILE) < 0) });
    });

  const checkCard = () =>
    inHa(async () => {
      const dir = await openFolder();
      if (!dir) return;
      let text: string;
      try {
        text = await readCard(dir);
      } catch {
        setInstalled(undefined);
        throw new Error('non riesco a leggere la card. Controlla nel Finder che «config» sia collegata, poi riprova');
      }
      setInstalled(cardVersion(text) ?? null);
    });

  const changeFolder = () =>
    inHa(async () => {
      const dir = await openFolder(true);
      if (!dir) return;
      setDone(null);
      setInstalled(cardVersion(await readCard(dir)) ?? null);
      notify('Cartella di Home Assistant cambiata');
    });
  /** < 0 = in Home Assistant c'è una card più vecchia */
  const age = installed ? compareVersions(installed, CARD_VERSION) : undefined;

  const copyResource = async () => {
    try {
      await navigator.clipboard.writeText(RESOURCE);
      notify('Indirizzo copiato: incollalo nella risorsa della card in Home Assistant');
    } catch {
      notify('Non riesco a copiare: seleziona l\'indirizzo e copialo a mano', true);
    }
  };

  const copyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(openCodePrompt(slugify(slug)));
      notify('Prompt copiato: incollalo in OpenCode su Home Assistant');
    } catch {
      notify('Non riesco a copiare: apri PROMPT-OPENCODE.txt dentro lo ZIP', true);
    }
  };

  const copyYaml = async () => {
    try {
      await navigator.clipboard.writeText(cardYaml(slugify(slug), current()));
      notify('YAML copiato: incollalo in una card Manuale della dashboard');
    } catch {
      notify('Non riesco a copiare: apri il file .yaml dentro lo ZIP', true);
    }
  };

  /** colore facoltativo: senza spunta resta quello normale */
  const color = (k: ColorKey, name: string, tip: string) => (
    <label className="check" data-tip={tip}>
      <input type="checkbox" checked={!!opts[k]} onChange={(e) => set({ [k]: e.target.checked ? COLORS[k] : undefined })} /> {name}
      {opts[k] && <input type="color" aria-label={name} value={opts[k]} onChange={(e) => set({ [k]: e.target.value })} />}
    </label>
  );

  return (
    <div className="wizard-back" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div className="wizard ha-export">
        <header>
          <h2>🧊 Card 3D per Home Assistant</h2>
          <span className="muted small">casa ruotabile, card sp-3d-card</span>
          <span style={{ flex: 1 }} />
          <button className="x" onClick={onClose} disabled={busy}>
            ✕
          </button>
        </header>
        <div className="body ha-body">
          <div className="ha-opts">
            {!nWalls && <p className="warn">Disegna prima la casa: non ci sono muri.</p>}
            <h3 className="ha-step">1 · Scegli come si vede</h3>
            <label className="prop" data-tip="Normale è il più leggero. Realistico e Tramonto hanno sole, ombre morbide, parquet e piastrelle. Plastico, Disegno e Blueprint sono come nella vista 3D">
              <span>Stile</span>
              <select value={opts.stile} onChange={(e) => set({ stile: e.target.value as CardStyle })}>
                {Object.entries(LOOKS).map(([k, l]) => (
                  <option key={k} value={k}>
                    {l.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="check" data-tip="Ombre del sole e angoli ombreggiati, in Realistico, Tramonto e Plastico. Si calcolano una volta all'apertura; senza, la card è più leggera. Si possono cambiare anche con il pulsante ☀ sulla card">
              <input type="checkbox" disabled={!LOOKS[opts.stile].soft} checked={!!LOOKS[opts.stile].soft && opts.ombre} onChange={(e) => set({ ombre: e.target.checked })} /> Ombre
              {!LOOKS[opts.stile].soft && <span className="muted small">(non in questo stile)</span>}
            </label>
            <label className="prop" data-tip="Bassi: si vede dentro le stanze. Sulla card un pulsante li cambia al volo">
              <span>Muri</span>
              <select value={opts.muri} onChange={(e) => set({ muri: e.target.value as CardOptions['muri'] })}>
                <option value="bassi">Bassi</option>
                <option value="alti">Alti</option>
              </select>
            </label>
            <label className="prop" data-tip="Giorno/notte: la casa si scurisce dopo il tramonto (segue sun.sun)">
              <span>Aspetto</span>
              <select value={opts.aspetto} onChange={(e) => set({ aspetto: e.target.value as CardOptions['aspetto'] })}>
                <option value="chiara">☀ Sempre chiara</option>
                <option value="giorno_notte">🌙 Giorno/notte</option>
              </select>
            </label>
            <label className="check" data-tip="Senza mobili la card è più leggera">
              <input type="checkbox" checked={opts.mobili} onChange={(e) => set({ mobili: e.target.checked })} /> Mobili
            </label>
            <label className="check" data-tip="Si possono mostrare e nascondere anche con il pulsante T sulla card">
              <input type="checkbox" checked={opts.nomi} onChange={(e) => set({ nomi: e.target.checked })} /> Nomi delle stanze
            </label>
            <label className="prop" data-tip="Secondi senza tocchi prima di tornare alla vista iniziale. 0 = mai">
              <span>Ritorno (s)</span>
              <input type="number" min={0} max={3600} step={10} value={opts.ritorno} onChange={(e) => set({ ritorno: Math.max(0, Math.min(3600, +e.target.value || 0)) })} />
            </label>
            <label className="prop" data-tip="Risoluzione massima. Se il tablet è lento scegli 1 o meno">
              <span>Risoluzione</span>
              <select value={opts.risoluzione} onChange={(e) => set({ risoluzione: +e.target.value })}>
                {[0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].map((r) => (
                  <option key={r} value={r}>
                    {String(r).replace('.', ',')}
                    {r === 0.5 ? ' · più veloce' : r === DEFAULTS.risoluzione ? ' · consigliata' : r === 2 ? ' · più nitida' : ''}
                  </option>
                ))}
              </select>
            </label>
            {color('sfondo', 'Sfondo della card', 'Senza spunta la card usa lo sfondo del tema di Home Assistant (bianco nel Disegno, blu nel Blueprint)')}
            <div className="row ha-angles">
              <span className="muted small">
                Vista iniziale: rotazione {opts.angolo}° · inclinazione {opts.inclinazione}°
              </span>
              <div className="ha-presets" role="group" aria-label="Rotazione">
                {SIDES.map(([a, deg, from]) => (
                  <button key={deg} className={'small' + (opts.angolo === deg || (deg === 180 && opts.angolo === -180) ? ' on' : '')} aria-label={`Guarda ${from}`} data-tip={`Guarda ${from} (${deg}°)`} onClick={() => set({ angolo: deg })}>
                    {a}
                  </button>
                ))}
              </div>
              <div className="ha-presets" role="group" aria-label="Inclinazione">
                {TILTS.map(([name, deg]) => (
                  <button key={deg} className={'small' + (opts.inclinazione === deg ? ' on' : '')} data-tip={`Inclinazione ${deg}°`} onClick={() => set({ inclinazione: deg })}>
                    {name}
                  </button>
                ))}
              </div>
              <button className="small" disabled={!nWalls} onClick={useView} data-tip="Salva la vista che hai davanti. Se giri la casa e poi aggiorni Home Assistant, viene usata comunque">
                📌 Usa questa vista come iniziale
              </button>
              <button className="small" onClick={() => set({ angolo: DEFAULTS.angolo, inclinazione: DEFAULTS.inclinazione })} data-tip="Torna alla vista di partenza">
                ↺ Reimposta
              </button>
            </div>
            <HaBuildings />
            <HaPanelEditor />
            <label className="prop" data-tip="Sulla card il primo pulsante in alto a destra li mostra e li nasconde al volo">
              <span>All'apertura</span>
              <select value={opts.pannello} onChange={(e) => set({ pannello: e.target.value as CardOptions['pannello'] })}>
                <option value="aperto">Pannello visibile</option>
                <option value="chiuso">Pannello nascosto</option>
              </select>
            </label>
            {color('colore_pulsanti', 'Colore dei pulsanti', 'Pulsanti del pannello, quelli attivi e «Casa 3D». Senza spunta sono blu')}
            {color('colore_riquadri', 'Sfondo dei riquadri', 'Riquadri dei sensori e pulsanti a riposo. Senza spunta sono grigio scuro. Verde, giallo e rosso dei sensori restano')}

            <h3 className="ha-step">File della casa</h3>
            <label className="prop" data-tip="Nome del file della casa in /config/www/sp-3d-card/. Le opzioni sono ricordate per ogni nome">
              <span>Nome casa</span>
              <input value={slug} onChange={(e) => setSlug(e.target.value)} onBlur={commitSlug} />
            </label>
            <p className="muted small" style={{ margin: 0 }}>
              → <code>/local/sp-3d-card/{houseFile(slugify(slug))}</code>
            </p>

            <span className="muted small">Entità collegate</span>
            <ul className="ha-ents">
              <li>💡 {ents.lights.length} luci</li>
              <li>🌡 {ents.sensors.length} sensori</li>
              <li>🚪 {ents.contacts.length} porte/finestre con sensore</li>
              <li>📹 {ents.cameras.length} telecamere</li>
            </ul>
            {!ents.lights.length && !ents.sensors.length && <p className="warn small">Nessuna luce o sensore: aggiungili con 💡 Luce e 🌡 Sensore nella barra «Disegna» e scrivi la loro entità.</p>}
            {ents.warnings.map((w) => (
              <p key={w} className="warn small">
                {w}
              </p>
            ))}

            <h3 className="ha-step">2 · Porta in Home Assistant</h3>
            {supportsFolder() ? (
              <>
                <button className="primary ha-go" disabled={!nWalls || busy || folder === undefined} onClick={updateAll} data-tip="Scrive nella cartella sp-3d-card di Home Assistant collegata al computer">
                  {busy ? '⏳ Un attimo…' : '🔄 Aggiorna Home Assistant'}
                </button>
                <p className="muted small">Porta tutto: casa, luci e sensori, opzioni scelte qui sopra e, se è uscita, la nuova versione della card.</p>
                <div className={'small ha-version' + (age === 0 ? ' ok' : age !== undefined && age < 0 ? ' old' : '')} role="status">
                  {installed === undefined ? (
                    folder && (
                      <button className="small" disabled={busy} onClick={checkCard} data-tip="Legge la versione della card in Home Assistant, senza modificare niente">
                        🔍 Controlla versione installata
                      </button>
                    )
                  ) : installed === null ? (
                    `Card installata: versione non riconosciuta · disponibile: ${CARD_VERSION}`
                  ) : age === 0 ? (
                    `✅ Card installata: ${installed}, è l'ultima`
                  ) : age! < 0 ? (
                    `⚠️ Card installata: ${installed} · disponibile: ${CARD_VERSION}`
                  ) : (
                    `Card installata: ${installed}, più nuova di questa (${CARD_VERSION}): ricarica il planner`
                  )}
                </div>
              </>
            ) : (
              <p className="warn small">L'aggiornamento con un clic funziona solo con Chrome o Edge sul computer. Qui puoi copiare i file a mano.</p>
            )}
            {done && (
              <div className="ha-done">
                <b>{done.house || done.card ? '✅ Copiato. Adesso in Home Assistant:' : '✅ Era già tutto aggiornato. Se vedi ancora la casa vecchia:'}</b>
                <p>Vista iniziale: {done.view}</p>
                <ol>
                  {done.card && (
                    <li>
                      È arrivata la card {CARD_VERSION}: in <i>Impostazioni → Dashboard → ⋮ → Risorse</i> tocca <code>sp-3d-card.js</code> e metti questo indirizzo: <code>{RESOURCE}</code>{' '}
                      <button className="small" onClick={copyResource}>
                        📋 Copia indirizzo
                      </button>
                    </li>
                  )}
                  {done.oldYaml && (
                    <li>
                      Solo questa volta: apri la <b>card</b> (matita sulla card, non sulla dashboard), <i>Mostra editor di codice</i>, e incolla lo YAML nuovo. Da adesso le opzioni arrivano da qui.{' '}
                      <button className="small" onClick={copyYaml}>
                        📋 Copia YAML
                      </button>
                    </li>
                  )}
                  {done.created && (
                    <li>
                      «{houseFile(slugify(slug))}» prima non c'era: controlla che nella card ci sia <code>file: /local/sp-3d-card/{houseFile(slugify(slug))}</code>
                    </li>
                  )}
                  <li>Ricarica la pagina della dashboard. Sul tablet chiudi del tutto l'app e riaprila.</li>
                </ol>
                <p>La card è piccola? La vista della dashboard deve essere di tipo <b>Pannello</b>.</p>
              </div>
            )}

            <h3 className="ha-step">Ti serve altro?</h3>
            <details className="ha-help" key={'i' + (folder === null)} open={folder === null}>
              <summary>🆕 Prima installazione</summary>
              <ol>
                <li>
                  Scarica lo ZIP e copia la cartella <b>sp-3d-card</b> in <code>/config/www/</code> di Home Assistant.
                  <button className="small" disabled={!nWalls || busy} onClick={downloadZip} data-tip="Card, casa con le opzioni, YAML e istruzioni">
                    ⬇ Scarica ZIP
                  </button>
                </li>
                <li>
                  <i>Impostazioni → Dashboard → ⋮ → Risorse → Aggiungi</i>, tipo <b>Modulo JavaScript</b>, con questo indirizzo.
                  <button className="small" onClick={copyResource}>
                    📋 Copia indirizzo
                  </button>
                </li>
                <li>
                  In una vista di tipo <b>Pannello</b>: <i>Aggiungi card → Manuale</i> e incolla lo YAML.
                  <button className="small" disabled={!nWalls} onClick={copyYaml}>
                    📋 Copia YAML
                  </button>
                </li>
              </ol>
              <p>Si fa una volta sola: poi basta 🔄 Aggiorna Home Assistant.</p>
            </details>
            {supportsFolder() && (
              <details className="ha-help">
                <summary>📁 Collegare la cartella di Home Assistant</summary>
                <ol>
                  <li>
                    In Home Assistant installa <b>Samba share</b> dal negozio dei componenti aggiuntivi (nelle versioni recenti «App»), in <i>Configurazione</i> scegli utente e password, salva e premi <i>Avvia</i>. Si fa una volta sola.
                  </li>
                  <li>
                    Sul Mac: Finder → <i>Vai → Connessione al server</i> (⌘K), scrivi <code>smb://indirizzo-di-HA</code>, entra con l'utente di Samba e scegli <b>config</b>. Su Windows: in Esplora file scrivi <code>\\indirizzo-di-HA\config</code>.
                  </li>
                  <li>
                    Premi <b>🔄 Aggiorna Home Assistant</b> e scegli la cartella <b>config → www → sp-3d-card</b> (sul Mac: ⌘⇧G e <code>/Volumes/config/www/sp-3d-card</code>), poi consenti la modifica.
                  </li>
                </ol>
                <p>La cartella viene ricordata, ma dopo un riavvio del Mac «config» va ricollegata (punto 2).</p>
                {folder && (
                  <button className="small" disabled={busy} onClick={changeFolder} data-tip="Scegli un'altra cartella sp-3d-card di Home Assistant">
                    📁 Cambia cartella
                  </button>
                )}
              </details>
            )}
            <details className="ha-help">
              <summary>❓ Ho cambiato un'opzione ma non si vede</summary>
              <p>
                Se nella card della dashboard ci sono righe come <code>stile:</code>, <code>muri:</code> o <code>angolo:</code>, vincono su quelle scelte qui. Lascia solo <code>type</code> e <code>file</code>: nell'editor della card (non della dashboard) incolla questo YAML.
              </p>
              <button className="small" disabled={!nWalls} onClick={copyYaml}>
                📋 Copia YAML
              </button>
              <p>Stile e ombre cambiati con i pulsanti sulla card valgono solo su quel dispositivo, finché non li cambi da qui.</p>
            </details>
            <details className="ha-help">
              <summary>🔎 La casa si vede piccola</summary>
              <p>
                La vista della dashboard non è di tipo <b>Pannello</b>, quindi la card sta in una colonna stretta. In Home Assistant: ✏️ in alto a destra → matita accanto al nome della vista → <i>Tipo di vista</i>: <b>Pannello (1 card)</b> → Salva.
              </p>
            </details>
            <details className="ha-help">
              <summary>✋ Copiare a mano, senza cartella collegata</summary>
              <p>
                Scarica la casa (con le opzioni) e mettila in <code>/config/www/sp-3d-card/</code> al posto di quella vecchia. Per una nuova versione della card ricopia tutta la cartella dello ZIP.
              </p>
              <button className="small" disabled={!nWalls || busy} onClick={downloadHouse}>
                ⬇ Scarica solo la casa
              </button>{' '}
              <button className="small" disabled={!nWalls || busy} onClick={downloadZip}>
                ⬇ Scarica ZIP
              </button>
            </details>
            <details className="ha-help">
              <summary>🤖 Farlo fare a OpenCode</summary>
              <p>Se su Home Assistant hai OpenCode, questo testo gli fa sistemare card, risorsa e dashboard. La casa deve essere già in Home Assistant.</p>
              <button className="small" disabled={!nWalls} onClick={copyPrompt}>
                🤖 Copia prompt per OpenCode
              </button>
            </details>
          </div>
          <div className="ha-preview">
            <div className="row ha-pages">
              <button className="small" disabled={!ents.lights.length} onClick={() => home.current?.lights()}>
                💡 Luci
              </button>
              <button className="small" disabled={!ents.contacts.length && !ents.sensors.some((s) => s.kind === 'door' || s.kind === 'window')} onClick={() => home.current?.doors()}>
                🚪 Porte
              </button>
              {opts.aspetto === 'giorno_notte' && (
                <button className="small" onClick={() => home.current?.night()}>
                  🌙 Giorno/notte
                </button>
              )}
            </div>
            <div className="ha-card3d" ref={host} onPointerMove={(e) => e.buttons && Math.abs(e.movementX) + Math.abs(e.movementY) > 1 && (turned.current = true)} />
            <p className="muted small" style={{ margin: 0 }}>
              {note || 'Prova con stati finti: trascina per girare, tocca una stanza per entrarci, toccala di nuovo (o tienila premuta) per le sue luci.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
