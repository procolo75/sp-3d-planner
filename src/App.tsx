import { lazy, Suspense, useEffect, useState } from 'react';
import { CatalogPanel } from './catalog/CatalogPanel';
import { Editor2D } from './editor2d/Editor2D';
import { listLibrary, loadSaved, startAutosave } from './model/persist';
import { restoreFile } from './model/pcFiles';
import { useStore } from './model/store';
import { Scene3D } from './three/Scene3D';
import { Properties } from './ui/Properties';
import { Toolbar } from './ui/Toolbar';
import { Tooltip } from './ui/Tooltip';
import { Notice } from './ui/Notice';
import { Wizard } from './ui/Wizard';
import { HaExportDialog } from './ui/HaExportDialog';
import { FocusBar } from './ui/FocusBar';
import { Side } from './ui/Side';
import './App.css';

// la simulazione colori (con la mazzetta) e la card 3D si caricano solo quando si aprono
const PaintDialog = lazy(() => import('./ui/PaintDialog'));
const HaCardDialog = lazy(() => import('./ui/HaCardDialog'));

export default function App() {
  const view = useStore((s) => s.view);
  const [ready, setReady] = useState(false);
  const [wizard, setWizard] = useState(false);
  const [haExport, setHaExport] = useState(false);
  const [haCard, setHaCard] = useState(false);
  /** simulazione colori: stanza da cui partire ('' = la prima), null = chiusa */
  const [paint, setPaint] = useState<string | null>(null);
  useEffect(() => {
    const open = () => setWizard(true);
    const ha = () => setHaExport(true);
    const card3d = () => setHaCard(true);
    const colors = (e: Event) => setPaint(((e as CustomEvent).detail as string | null) ?? '');
    window.addEventListener('planner:paint', colors);
    window.addEventListener('planner:wizard', open);
    window.addEventListener('planner:ha-export', ha);
    window.addEventListener('planner:ha-card', card3d);
    return () => {
      window.removeEventListener('planner:wizard', open);
      window.removeEventListener('planner:ha-export', ha);
      window.removeEventListener('planner:ha-card', card3d);
      window.removeEventListener('planner:paint', colors);
    };
  }, []);
  useEffect(() => {
    let unsub: (() => void) | undefined;
    loadSaved().then(async (p) => {
      if (p) {
        useStore.getState().loadProject(p);
        await restoreFile(p.id);
        // il lavoro ripreso coincide con la versione salvata in «I miei progetti»? altrimenti ci sono modifiche da salvare
        if (p.id) {
          const saved = (await listLibrary()).find((x) => x.id === p.id);
          if (!saved || JSON.stringify(saved.project) !== JSON.stringify(p)) useStore.setState({ savedProject: saved?.project ?? null });
        }
      }
      // primo avvio o progetto vuoto: parte il wizard
      if (!p || (!Object.keys(p.walls).length && !p.background)) setWizard(true);
      unsub = startAutosave();
      setReady(true);
      setTimeout(() => (window.dispatchEvent(new Event('planner:fit')), window.dispatchEvent(new CustomEvent('planner:fit3d'))), 300);
    });
    return () => unsub?.();
  }, []);
  if (!ready) return <div className="loading">Caricamento…</div>;
  return (
    <div className="app">
      <Toolbar />
      <div className="main">
        <Side side="left" label="Mobili">
          <CatalogPanel />
        </Side>
        <div className={'views ' + view}>
          <FocusBar />
          {view !== '3d' && <Editor2D />}
          {view !== '2d' && <Scene3D />}
        </div>
        <Side side="right" label="Proprietà">
          <Properties />
        </Side>
      </div>
      <Tooltip />
      <Notice />
      {wizard && <Wizard onClose={() => setWizard(false)} />}
      {paint !== null && (
        <Suspense fallback={null}>
          <PaintDialog startRoom={paint} onClose={() => setPaint(null)} />
        </Suspense>
      )}
      {haExport && <HaExportDialog onClose={() => setHaExport(false)} />}
      {haCard && (
        <Suspense fallback={null}>
          <HaCardDialog onClose={() => setHaCard(false)} />
        </Suspense>
      )}
    </div>
  );
}
