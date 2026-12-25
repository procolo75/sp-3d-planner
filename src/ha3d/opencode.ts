// Prompt per OpenCode (assistente AI installato su Home Assistant): installa o aggiorna la card al posto dell'utente.
import { CARD_DIR, cardLines, houseFile, RESOURCE } from './bundle';
import { CARD_VERSION } from './config';

/** la card pubblicata: OpenCode può scaricarla da sé */
const PUBLISHED = 'https://procolo75.github.io/sp-3d-planner/ha/sp-3d-card.js';

export function openCodePrompt(slug: string): string {
  const house = houseFile(slug);
  return `Installa o aggiorna in questo Home Assistant la card «sp-3d-card» versione ${CARD_VERSION}, che mostra la mia casa in 3D. Rispondimi in italiano, con parole semplici.

REGOLE
- Prima guarda com'è la situazione e dimmi in poche righe cosa farai. Aspetta il mio ok prima di modificare qualcosa.
- Prima di modificare un file esistente fanne una copia con la data nel nome, in una cartella fuori da www (quello che sta in www si apre senza password).
- Non modificare a mano i file dentro .storage: Home Assistant li tiene in memoria e li riscrive. Per risorse e dashboard usa le API o gli strumenti di Home Assistant che hai a disposizione (WebSocket: lovelace/resources, lovelace/resources/create, lovelace/resources/update, lovelace/config, lovelace/config/save). Se non puoi usarli, fermati e scrivimi i passaggi esatti da fare io nell'interfaccia.
- Non toccare altre card, risorse, dashboard o la cartella www/floorplan.
- Non riavviare Home Assistant senza chiedermelo.
- Non mostrare e non scrivere da nessuna parte token o password.

PASSI
1. Trova la cartella di configurazione: è quella che contiene configuration.yaml (di solito /config oppure /homeassistant). Qui sotto la chiamo CONFIG.
2. Crea CONFIG/www/${CARD_DIR} se manca. Se non esisteva nemmeno CONFIG/www, segnalo: servirà un riavvio.
3. Card: controlla CONFIG/www/${CARD_DIR}/sp-3d-card.js. Se manca o non contiene il testo "${CARD_VERSION}", scaricala da
   ${PUBLISHED}
   in un file temporaneo, controlla che sia JavaScript (non deve iniziare con "<") e che contenga "sp-3d-card", poi mettila al suo posto.
4. Casa: controlla che ci sia CONFIG/www/${CARD_DIR}/${house} e che sia un JSON valido con "version": 1, "nodes" e "walls". Questo file lo posso creare solo io dal planner: se manca, fermati e chiedimi di copiarlo lì (pulsante «Aggiorna Home Assistant» o «Scarica solo la casa»). Non inventarlo e non modificarlo.
5. Risorsa: deve essercene una sola, di tipo modulo JavaScript (module), con questo indirizzo:
   ${RESOURCE}
   Se ce n'è già una per sp-3d-card.js aggiornane l'indirizzo, altrimenti creala.
6. Doppioni: cerca sp-3d-card.js in configuration.yaml sotto "frontend: extra_module_url:". Se c'è, la card verrebbe caricata due volte: togli solo quella riga (se la lista resta vuota togli anche "extra_module_url:"), controlla che la configurazione sia valida e chiedimi se riavviare. Fallo solo dopo che la risorsa del passo 5 esiste.
7. Dashboard: cerca una card "custom:sp-3d-card". Se c'è, sostituisci la sua configurazione con le due righe qui sotto: stile, muri, vista e le altre opzioni sono già dentro il file della casa, e se restassero scritte nella dashboard vincerebbero su quelle. Dimmi quali righe togli. Se non c'è, chiedimi in quale dashboard metterla e crea una vista di tipo Pannello che contiene solo questa card. Prima di salvare fai una copia della configurazione della dashboard.

${cardLines(slug)
  .map((l) => '   ' + l)
  .join('\n')}

8. Controlla che ${RESOURCE} e /local/${CARD_DIR}/${house} rispondano senza errori.

ALLA FINE dimmi cosa hai cambiato, dove sono le copie di sicurezza e cosa resta da fare a me. Ricordami di ricaricare la pagina (Ctrl+Shift+R o Cmd+Shift+R) e, sul tablet, di chiudere del tutto l'app e riaprirla.
`;
}
