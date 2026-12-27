// Pannello fisso della card: sensori e pulsanti che non girano con la casa. Funzioni pure.
import type { HaEntities } from '../ha/entities';
import { tapIssue } from '../ha/tap';
import type { HaButton, Project, Sensor } from '../model/types';

/** cosa manca al pulsante per funzionare, oppure undefined */
export function buttonIssue(b: HaButton): string | undefined {
  if (!b.label.trim() && !b.icon) return 'manca il nome';
  if (b.tap.action === 'none') return "scegli un'azione";
  if ((b.tap.action === 'toggle' || b.tap.action === 'more-info') && !b.tap.entity) return "manca l'entità";
  return tapIssue(b.tap);
}

/** contenuto del pannello, nell'ordine scelto. `ents`: entità valide di tutto il progetto */
export function panelOf(p: Project, ents: HaEntities): { sensors: Sensor[]; buttons: HaButton[] } {
  const ids = p.haPanel?.sensors ?? [];
  return {
    sensors: ids.flatMap((id) => ents.sensors.find((s) => s.id === id) ?? []),
    buttons: (p.haPanel?.buttons ?? []).filter((b) => !buttonIssue(b)),
  };
}

/** icona di Home Assistant (mdi:garage); altrimenti il testo è un'emoji */
export const isHaIcon = (s: string) => /^[a-z]+:[a-z0-9-]+$/.test(s);
