// Finestra «Simulazione colori»: si sceglie una stanza e si prova una tinta della mazzetta su ogni parete.
// Lavora su una copia: il progetto cambia solo con «Applica al progetto».
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DECKS, loadDeck, searchDeck, type Deck, type DeckColor } from '../colors/decks';
import { extractJson, mapToProject, validateMap } from '../import/mapJson';
import { useDerived } from '../model/derived';
import { paintFaces, paintOf, roomFaces, type RoomFace } from '../model/paint';
import { exportJSON, importJSON } from '../model/persist';
import { useStore } from '../model/store';
import type { OpeningType, Paint, Project } from '../model/types';
import { notify } from './Notice';
import { PaintScene, type PaintView } from './PaintScene';

const OPENING_NAMES: Record<OpeningType, string> = { door: 'porta', window: 'finestra', arch: 'varco', sliding: 'scorrevole', garage: 'garage' };
const metres = (cm: number) => (cm / 100).toFixed(2).replace('.', ',') + ' m';

/** testo nero o bianco, quello che si legge meglio sulla tinta */
const inkOn = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 140 ? '#1f2328' : '#ffffff';
};

/** legge sia la mappa scritta da Claude sia un progetto salvato dal programma */
async function readJson(file: File): Promise<Project> {
  const raw = extractJson(await file.text()) as Partial<Project>;
  return raw?.nodes && raw.walls ? importJSON(file) : mapToProject(validateMap(raw)).project;
}

export default function PaintDialog({ startRoom, onClose }: { startRoom: string; onClose: () => void }) {
  const [base, setBase] = useState<Project>(() => useStore.getState().project);
  const [draft, setDraft] = useState(base);
  const [past, setPast] = useState<Project[]>([]);
  /** nome del file caricato; null = progetto aperto nel programma */
  const [fileName, setFileName] = useState<string | null>(null);
  const [roomKey, setRoomKey] = useState(startRoom);
  const [faceKey, setFaceKey] = useState<string | null>(null);
  const [furniture, setFurniture] = useState(true);
  const [view, setView] = useState<PaintView>('all');
  const [aim, setAim] = useState<{ key: string; n: number } | null>(null);
  const [error, setError] = useState('');
  const [leaving, setLeaving] = useState<'close' | File | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const [deck, setDeck] = useState<Deck | null>(null);
  const [family, setFamily] = useState('');
  const [query, setQuery] = useState('');
  useEffect(() => {
    loadDeck(DECKS[0].id).then(
      (d) => {
        setDeck(d);
        setFamily(d.families[0].name);
      },
      () => setError('Non riesco a caricare la mazzetta dei colori: ricarica la pagina e riprova.'),
    );
  }, []);

  const der = useDerived(draft);
  const room = der.rooms.find((r) => r.key === roomKey) ?? der.rooms[0];
  // le pareti dipendono dalla geometria, non dalle tinte
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const faces = useMemo(() => (room ? roomFaces(draft, room, der.rooms) : []), [draft.nodes, draft.openings, room?.key]);
  const face = faces.find((f) => f.key === faceKey) ?? null;
  const paintAt = (f: RoomFace) => paintOf(draft.walls[f.refs[0]?.wallId], f.refs[0]?.side);
  const current = face ? paintAt(face) : undefined;
  const dirty = draft !== base;

  const change = (next: Project) => {
    setPast((h) => [...h.slice(-99), draft]);
    setDraft(next);
  };
  const undo = useCallback(() => {
    if (!past.length) return;
    setDraft(past[past.length - 1]);
    setPast(past.slice(0, -1));
  }, [past]);
  const paint = (fs: RoomFace[], c: Paint | undefined) => change(paintFaces(draft, fs.flatMap((f) => f.refs), c && { deck: c.deck, code: c.code, hex: c.hex }));
  const choose = (c: DeckColor) => face && paint([face], c);

  const reset = (p: Project, name: string | null) => {
    setBase(p);
    setDraft(p);
    setPast([]);
    setFileName(name);
    setRoomKey('');
    setFaceKey(null);
    setAim(null);
    setLeaving(null);
  };
  const load = async (f: File) => {
    setError('');
    try {
      reset(await readJson(f), f.name);
    } catch (e) {
      setLeaving(null);
      setError(`Non riesco a leggere «${f.name}»: ${(e as Error).message}`);
    }
  };
  const close = () => (dirty ? setLeaving('close') : onClose());
  const apply = () => {
    useStore.getState().applyPaints(draft);
    notify('Tinte applicate alle pareti del progetto. Si può annullare con ↶.');
    onClose();
  };

  // la finestra tiene per sé la tastiera: Canc o ⌘Z non devono toccare il progetto che sta sotto
  const keys = useRef({ undo, close });
  keys.current = { undo, close };
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      e.stopImmediatePropagation();
      const mod = e.metaKey || e.ctrlKey;
      const typing = (e.target as HTMLElement).tagName === 'INPUT' && (e.target as HTMLInputElement).type === 'search';
      if (mod && e.key.toLowerCase() === 's') e.preventDefault();
      else if (mod && !e.shiftKey && e.key.toLowerCase() === 'z' && !typing) {
        e.preventDefault();
        keys.current.undo();
      } else if (e.key === 'Escape') keys.current.close();
    };
    window.addEventListener('keydown', h, true);
    return () => window.removeEventListener('keydown', h, true);
  }, []);

  const found = useMemo(() => (deck && query.trim() ? searchDeck(deck, query) : null), [deck, query]);
  const list = found ?? deck?.families.find((f) => f.name === family)?.colors ?? [];
  /** tinte già usate in tutta la casa, da riprendere al volo */
  const used = useMemo(() => {
    const m = new Map<string, Paint>();
    for (const w of Object.values(draft.walls)) for (const c of [w.paintL, w.paintR]) if (c) m.set(c.code, c);
    return [...m.values()];
  }, [draft.walls]);
  const swatch = (c: Paint) => (
    <button key={c.code} className={'pt-sw' + (current?.code === c.code ? ' on' : '')} style={{ background: c.hex, color: inkOn(c.hex) }} disabled={!face} onClick={() => choose(c as DeckColor)} title={`${c.code} · ${c.hex}`}>
      {c.code}
    </button>
  );

  return (
    <div className="wizard-back">
      <div className="wizard paint-win" role="dialog" aria-label="Simulazione colori pareti">
        <header>
          <h2>🎨 Simulazione colori</h2>
          <span className="muted">{fileName ? `File: ${fileName}` : `Progetto: ${base.name}`}</span>
          <button onClick={() => fileRef.current?.click()} data-tip="Prova i colori su un'altra casa: la mappa JSON scritta da Claude o un progetto salvato (.sp3d.json). Il progetto aperto non cambia">
            📂 Carica JSON…
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json,text/plain"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f && dirty) setLeaving(f);
              else if (f) load(f);
            }}
          />
          <span style={{ flex: 1 }} />
          <button onClick={undo} disabled={!past.length} data-tip="Annulla l'ultima tinta">
            ↶ Annulla
          </button>
          <button onClick={() => exportJSON(draft)} disabled={!room} data-tip="Scarica la casa con le tinte scelte: il file si riapre qui o con File → Apri da PC">
            💾 Salva JSON
          </button>
          {!fileName && (
            <button className="primary" onClick={apply} disabled={!dirty} data-tip="Porta le tinte nel progetto: si vedono anche nella vista 3D">
              Applica al progetto
            </button>
          )}
          <button className="x" onClick={close} aria-label="Chiudi">
            ✕
          </button>
        </header>
        {leaving && (
          <div className="pt-bar warn">
            Le tinte provate non sono state {fileName ? 'salvate' : 'applicate al progetto'}.
            <button onClick={() => setLeaving(null)}>Continua a provare</button>
            <button className="danger" onClick={() => (leaving === 'close' ? onClose() : load(leaving))}>
              Scarta le tinte
            </button>
          </div>
        )}
        {error && <p className="error pt-bar">{error}</p>}
        {!room ? (
          <div className="body center">
            <p>Non c'è nessuna stanza chiusa da muri. Carica la mappa JSON di una casa, oppure chiudi e crea prima un progetto.</p>
          </div>
        ) : (
          <div className="pt-main">
            <section className="pt-walls">
              <label>
                Stanza
                <select
                  value={room.key}
                  onChange={(e) => {
                    setRoomKey(e.target.value);
                    setFaceKey(null);
                    setAim(null);
                  }}
                >
                  {der.rooms.map((r, i) => (
                    <option key={r.key} value={r.key}>
                      {der.roomLabel.get(r.key)?.name || `Stanza ${i + 1}`} · {(r.area / 10000).toFixed(1).replace('.', ',')} m²
                    </option>
                  ))}
                </select>
              </label>
              <div className="pt-faces">
                {faces.map((f) => {
                  const c = paintAt(f);
                  const mixed = f.refs.some((r) => paintOf(draft.walls[r.wallId], r.side)?.code !== c?.code);
                  return (
                    <button
                      key={f.key}
                      className={'pt-face' + (f.key === faceKey ? ' sel' : '')}
                      aria-pressed={f.key === faceKey}
                      onClick={() => {
                        setFaceKey(f.key);
                        setAim((a) => ({ key: f.key, n: (a?.n ?? 0) + 1 }));
                      }}
                    >
                      <span className="pt-dot" style={{ background: c?.hex ?? draft.walls[f.refs[0]?.wallId]?.color ?? '#f4f1ec' }} />
                      <span>
                        <b>{f.name}</b> · {metres(f.len)}
                        <small>
                          {mixed ? 'più tinte' : (c?.code ?? 'senza tinta')}
                          {f.openings.length > 0 && ' · ' + [...new Set(f.openings)].map((o) => OPENING_NAMES[o]).join(', ')}
                        </small>
                      </span>
                    </button>
                  );
                })}
              </div>
              <button disabled={!current} onClick={() => paint(faces, current)} data-tip="Dà la tinta della parete scelta a tutte le pareti di questa stanza">
                Stessa tinta in tutta la stanza
              </button>
              <button disabled={!face || !current} onClick={() => face && paint([face], undefined)}>
                Togli la tinta dalla parete
              </button>
            </section>

            <section className="pt-view">
              <PaintScene project={draft} der={der} room={room} faces={faces} selected={faceKey} onPick={setFaceKey} furniture={furniture} view={view} aim={aim} />
              <div className="pt-ctl">
                <button className={view === 'all' ? 'on' : ''} onClick={() => setView('all')}>
                  Tutte le pareti
                </button>
                <button className={view === 'outside' ? 'on' : ''} onClick={() => setView('outside')}>
                  Da fuori
                </button>
                <button className={view === 'inside' ? 'on' : ''} onClick={() => setView('inside')}>
                  Da dentro
                </button>
                <button className={furniture ? 'on' : ''} onClick={() => setFurniture((v) => !v)}>
                  Mobili
                </button>
              </div>
            </section>

            <section className="pt-deck">
              <label>
                Mazzetta
                {/* una sola per ora: le altre si aggiungono in src/colors/decks.ts */}
                <select value={DECKS[0].id} onChange={() => {}}>
                  {DECKS.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </label>
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cerca un codice, es. E8.10" aria-label="Cerca un codice" />
              {!found && (
                <div className="pt-fams">
                  {deck?.families.map((f) => (
                    <button key={f.name} className={f.name === family ? 'on' : ''} onClick={() => setFamily(f.name)}>
                      {f.name}
                    </button>
                  ))}
                </div>
              )}
              <p className={face ? 'muted small' : 'pt-hint small'}>{face ? `${face.name}: ${current ? `${current.code} · ${current.hex}` : 'scegli una tinta'}` : 'Clicca una parete nel 3D o nell’elenco, poi scegli la tinta.'}</p>
              {used.length > 0 && (
                <>
                  <span className="small muted">Già usate</span>
                  <div className="pt-grid used">{used.map(swatch)}</div>
                </>
              )}
              <div className="pt-grid all">
                {list.map(swatch)}
                {found && !found.length && <p className="muted small">Nessuna tinta con questo codice.</p>}
              </div>
              <p className="muted small">I colori a schermo sono indicativi: prima di comprare confronta la mazzetta vera.</p>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
