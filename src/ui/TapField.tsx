// Campi delle azioni al tocco di Home Assistant: elementi della casa e pulsanti del pannello.
import { useEffect, useState } from 'react';
import { pagePath, TAP_LABELS, tapIssue } from '../ha/tap';
import type { TapAction, TapActionKind } from '../model/types';

/** campo di testo che conferma su Invio/blur */
export function TextProp({ label, value, placeholder, onChange, tip }: { label: string; value: string | undefined; placeholder?: string; onChange: (v: string | undefined) => void; tip?: string }) {
  const [s, setS] = useState(value ?? '');
  useEffect(() => setS(value ?? ''), [value]);
  const commit = () => {
    const t = s.trim();
    if (t !== (value ?? '')) onChange(t || undefined);
  };
  return (
    <label className="prop" data-tip={tip}>
      <span>{label}</span>
      <input value={s} placeholder={placeholder} onChange={(e) => setS(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} />
    </label>
  );
}

/** «Al tocco»: cosa succede toccando l'elemento sulla mappa di Home Assistant. `button`: pulsante del pannello, senza un'entità sua */
export function TapField({ value, def, onChange, button }: { value: TapAction | undefined; def: TapActionKind; onChange: (v: TapAction | undefined) => void; button?: boolean }) {
  const t = value ?? { action: def };
  // tornare al default (senza altri campi) toglie l'azione dal progetto
  const set = (n: TapAction) => {
    const clean = Object.fromEntries(Object.entries(n).filter(([, v]) => v !== undefined)) as unknown as TapAction;
    onChange(clean.action === def && Object.keys(clean).length === 1 ? undefined : clean);
  };
  const issue = value && tapIssue(value);
  const withEntity = t.action === 'more-info' || t.action === 'toggle' || t.action === 'call-service';
  return (
    <>
      <label className="prop" data-tip="Cosa succede toccandolo sulla mappa di Home Assistant">
        <span>Al tocco</span>
        <select value={t.action} onChange={(e) => set({ action: e.target.value as TapActionKind })}>
          {(Object.keys(TAP_LABELS) as TapActionKind[]).filter((k) => !button || k !== 'none').map((k) => (
            <option key={k} value={k}>
              {TAP_LABELS[k]}
              {k === def && !button ? ' (predefinito)' : ''}
            </option>
          ))}
        </select>
      </label>
      {t.action === 'call-service' && (
        <TextProp label="Servizio" value={t.service} placeholder="script.buonanotte" onChange={(v) => set({ ...t, service: v?.toLowerCase() })} tip="Servizio o script di Home Assistant da eseguire (es. script.buonanotte, cover.toggle, scene.turn_on)" />
      )}
      {t.action === 'navigate' && <TextProp label="Pagina" value={t.path} placeholder="/lovelace/clima" onChange={(v) => set({ ...t, path: v && pagePath(v) })} tip="Percorso della pagina della dashboard da aprire: lo vedi nella barra dell'indirizzo (es. /lovelace/clima)" />}
      {t.action === 'url' && <TextProp label="Link" value={t.url} placeholder="https://…" onChange={(v) => set({ ...t, url: v })} tip="Indirizzo da aprire toccandolo" />}
      {withEntity && (
        <TextProp
          label="Su entità"
          value={t.entity}
          placeholder={!button ? 'la sua (lascia vuoto)' : t.action === 'call-service' ? 'facoltativa' : 'light.cucina'}
          onChange={(v) => set({ ...t, entity: v?.toLowerCase() })}
          tip={button ? 'Entità di Home Assistant su cui agisce il pulsante' : "Facoltativo: un'altra entità su cui agire (es. climate.salotto per aprire il termostato toccando il sensore di temperatura)"}
        />
      )}
      {issue && !button && <p className="warn small">Azione incompleta: {issue}. Nella mappa userà «{TAP_LABELS[def]}».</p>}
    </>
  );
}
