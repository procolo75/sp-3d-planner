// Opzioni della card 3D salvate nel progetto: edifici staccati e pannello fisso (sensori e pulsanti).
import { useMemo } from 'react';
import { validEntityId } from '../ha/entities';
import { buildingsOf, withBuilding } from '../ha3d/buildings';
import { buttonIssue } from '../ha3d/panel';
import { derive } from '../model/derived';
import { useStore } from '../model/store';
import { uid, type HaButton } from '../model/types';
import { TapField, TextProp } from './TapField';

/** sposta l'elemento i di un posto */
function moved<T>(list: T[], i: number, by: -1 | 1): T[] {
  const out = [...list];
  [out[i], out[i + by]] = [out[i + by], out[i]];
  return out;
}

function Arrows({ i, n, name, move }: { i: number; n: number; name: string; move: (by: -1 | 1) => void }) {
  return (
    <>
      <button className="small" disabled={!i} aria-label={`Sposta su ${name}`} data-tip="Sposta su" onClick={() => move(-1)}>
        ▲
      </button>
      <button className="small" disabled={i === n - 1} aria-label={`Sposta giù ${name}`} data-tip="Sposta giù" onClick={() => move(1)}>
        ▼
      </button>
    </>
  );
}

export function HaBuildings() {
  const project = useStore((s) => s.project);
  const list = useMemo(() => buildingsOf(project, derive(project)), [project]);
  if (list.length < 2) return null;
  const save = (key: string, patch: { name?: string; main?: true }) => useStore.getState().setHaBuildings(withBuilding(list, key, patch, uid));
  return (
    <>
      <h3 className="ha-step">Edifici</h3>
      <p className="muted small">La mappa ha {list.length} edifici staccati: sulla card si passa dall'uno all'altro con i pulsanti in basso. Scegli quello che si vede all'apertura.</p>
      {list.map((b) => (
        <div key={b.key} className="ha-line">
          <input type="radio" name="ha-main" checked={b.main} aria-label={`Apri su ${b.name}`} data-tip="Mostra questo all'apertura" onChange={() => save(b.key, { main: true })} />
          <TextProp label="Nome" value={b.name} onChange={(name) => save(b.key, { name })} />
        </div>
      ))}
    </>
  );
}

export function HaPanelEditor() {
  const project = useStore((s) => s.project);
  const st = useStore.getState();
  const sensors = Object.values(project.sensors ?? {});
  const ids = (project.haPanel?.sensors ?? []).filter((id) => project.sensors?.[id]);
  const buttons = project.haPanel?.buttons ?? [];
  const setButtons = (list: HaButton[]) => st.updateHaPanel({ buttons: list });
  const patch = (id: string, p: Partial<HaButton>) => setButtons(buttons.map((b) => (b.id === id ? { ...b, ...p } : b)));
  const nameOf = (id: string) => project.sensors![id].label || project.sensors![id].entityId || 'Sensore';
  return (
    <>
      <h3 className="ha-step">Pannello fisso</h3>
      <p className="muted small">Colonna a destra, sopra la casa, che non gira con lei: sensori scelti e pulsanti. Sulla card un pulsante la nasconde. Su uno schermo stretto va in basso.</p>
      {!sensors.length && <p className="muted small">Nessun sensore nel progetto: aggiungili con 🌡 Sensore nella barra «Disegna».</p>}
      {ids.map((id, i) => (
        <div key={id} className="ha-line">
          <label className="check">
            <input type="checkbox" checked onChange={() => st.setPanelSensor(id, false)} /> {nameOf(id)}
            {!validEntityId(project.sensors![id].entityId) && <span className="warn small">senza entità</span>}
          </label>
          <Arrows i={i} n={ids.length} name={nameOf(id)} move={(by) => st.updateHaPanel({ sensors: moved(ids, i, by) })} />
        </div>
      ))}
      {sensors
        .filter((s) => !ids.includes(s.id))
        .map((s) => (
          <label key={s.id} className="check">
            <input type="checkbox" checked={false} onChange={() => st.setPanelSensor(s.id, true)} /> {nameOf(s.id)}
          </label>
        ))}
      {buttons.map((b, i) => {
        const issue = buttonIssue(b);
        return (
          <div key={b.id} className="ha-button">
            <div className="ha-line">
              <b>
                {b.icon && !b.icon.includes(':') ? b.icon + ' ' : ''}
                {b.label || 'Pulsante'}
              </b>
              <Arrows i={i} n={buttons.length} name={b.label} move={(by) => setButtons(moved(buttons, i, by))} />
              <button className="small" aria-label={`Elimina ${b.label}`} data-tip="Elimina il pulsante" onClick={() => setButtons(buttons.filter((x) => x.id !== b.id))}>
                🗑
              </button>
            </div>
            <TextProp label="Nome" value={b.label} placeholder="es. Clima" onChange={(v) => patch(b.id, { label: v ?? '' })} />
            <TextProp label="Icona" value={b.icon} placeholder="🌡 oppure mdi:thermostat" onChange={(icon) => patch(b.id, { icon })} tip="Un'emoji (sul Mac: Ctrl+⌘+Spazio) oppure un'icona di Home Assistant come mdi:garage. Le mdi: si vedono solo in Home Assistant, qui ne compare una generica" />
            <TapField button value={b.tap} def="navigate" onChange={(tap) => patch(b.id, { tap: tap ?? { action: 'navigate' } })} />
            {issue && <p className="warn small">Non comparirà sulla card: {issue}.</p>}
          </div>
        );
      })}
      <button className="small" onClick={() => setButtons([...buttons, { id: uid(), label: `Pulsante ${buttons.length + 1}`, tap: { action: 'navigate' } }])} data-tip="Per esempio per aprire un'altra dashboard">
        ＋ Aggiungi pulsante
      </button>
    </>
  );
}
