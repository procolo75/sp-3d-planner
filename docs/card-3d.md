# SP 3D Card per Home Assistant (prova 0.10)

La casa di SP 3D Planner in 3D dentro Home Assistant: si gira, si zooma e si tocca. Legge direttamente il progetto salvato dal planner (`.sp3d.json`): entità, posizioni e azioni al tocco sono quelle già impostate lì.

## 1. Prova senza toccare Home Assistant

**Nel planner**: menu **File → Card 3D per Home Assistant…**. A destra c'è la card vera con il progetto aperto e stati finti: trascina per girare la casa, tocca le stanze per accendere le luci, i simboli e le porte per provarli. Le azioni che in Home Assistant aprono una pagina o un link qui vengono solo descritte sotto l'anteprima. A sinistra scegli le opzioni (vedi [Opzioni](#opzioni)); **📌 Usa questa vista come iniziale** salva l'angolo e l'inclinazione che stai vedendo (se giri la casa e poi aggiorni Home Assistant viene usata comunque quella vista; lo zoom non si salva, la casa è sempre inquadrata intera); sopra ci sono le viste pronte, otto lati (le frecce indicano dove guardi sulla pianta) e quattro inclinazioni. Le opzioni restano nel browser, una serie per ogni **Nome casa**.

**Sul tablet o su un altro computer**: apri `prova.html` (sta sul sito in [`ha/prova.html`](https://procolo75.github.io/sp-3d-planner/ha/prova.html)), premi **Apri il mio progetto** e scegli il tuo file `.sp3d.json`. Le luci e i sensori sono finti. In basso a sinistra c'è il contatore dei fotogrammi: si aggiorna mentre giri la casa.

## 2. Copia i file in Home Assistant

1. Nella finestra **Card 3D per Home Assistant…** scegli il nome della casa e premi **⬇ Scarica ZIP**.
2. Apri lo ZIP: contiene la cartella `sp-3d-card` con `sp-3d-card.js` (la card), `<nome>.sp3d.json` (la casa con le opzioni scelte, senza l'immagine della pianta), `<nome>.yaml` (la configurazione), `LEGGIMI.txt` e `PROMPT-OPENCODE.txt` (vedi [OpenCode](#con-opencode)). Negli esempi qui sotto il nome è `casa`.
3. Collega la condivisione `config` nel Finder, poi dal Terminale (con la cartella in Download):

```
xattr -cr ~/Downloads/sp-3d-card
cp -R -X ~/Downloads/sp-3d-card /Volumes/config/www/
```

La cartella `floorplan` che usi adesso non viene toccata.

> I file in `www` si aprono senza password da chiunque raggiunga Home Assistant e ne conosca l'indirizzo. Vale anche per il progetto della casa, come già per le immagini di ha-floorplan.

## 3. Misura la fluidità sul Fire

`prova.html` non è nello ZIP: scaricala dal sito (link al punto 1) e mettila nella stessa cartella `sp-3d-card`.

Sul Fire apri `http://<indirizzo-HA>:8123/local/sp-3d-card/prova.html`, meglio se dentro SP HA Kiosk. Gira la casa per qualche secondo e leggi gli **fps**: sopra 30 è fluida, tra 20 e 30 è usabile.

## 4. Aggiungi la card

1. **Impostazioni → Dashboard → ⋮ → Risorse → + Aggiungi risorsa**: `/local/sp-3d-card/sp-3d-card.js?v=0.10.0` (la versione giusta è scritta in `LEGGIMI.txt`), tipo **Modulo JavaScript**.
2. Crea una vista di tipo **Pannello (1 card)** in una dashboard di prova.
3. **+ Aggiungi card → Manuale** e incolla il file `.yaml` (o usa **📋 Copia YAML** nel planner). Servono solo due righe:

```yaml
type: custom:sp-3d-card
file: /local/sp-3d-card/casa.sp3d.json
```

Stile, muri, vista iniziale e le altre [opzioni](#opzioni) stanno nel file della casa: si scelgono nel planner. Nello YAML copiato le trovi elencate come commento. Se ne scrivi una nella dashboard vince quella, e il planner non la cambia più: serve solo per avere due dashboard diverse.

## 5. Aggiornare

Qualunque cosa cambi (casa, luci, sensori, opzioni, nuova versione della card) il pulsante è uno solo: **🔄 Aggiorna Home Assistant**. Poi ricarica la pagina della dashboard. Se è arrivata anche una card nuova, il planner ti mostra l'indirizzo da mettere nella risorsa.

> **Vieni da una card 0.4 o più vecchia?** Le opzioni erano scritte nella dashboard. Dopo il primo aggiornamento sostituisci una volta lo YAML della **card** (non della dashboard: la vista deve restare di tipo Pannello) con quello nuovo (**📋 Copia YAML**), altrimenti le righe vecchie continuano a vincere.

### Collegare la cartella

Il planner scrive i file direttamente nella cartella di Home Assistant. Serve **Chrome o Edge sul computer**, la card già installata e la cartella `config` collegata con Samba.

**Prepara Samba in Home Assistant (una volta sola)**
1. *Impostazioni → Componenti aggiuntivi* (nelle versioni recenti *App*) → negozio → cerca **Samba share** → *Installa*.
2. In *Configurazione* scrivi un nome utente e una password (servono solo per Samba, non sono quelli di Home Assistant) e salva.
3. In *Informazioni* premi *Avvia* e attiva *Avvia all'accensione*.

Il componente c'è solo in Home Assistant OS. Con Docker va condivisa la cartella `config` dal computer che lo ospita.

**Collega la cartella al Mac**
1. Finder → *Vai → Connessione al server* (**⌘K**).
2. Scrivi `smb://<indirizzo-HA>` (es. `smb://192.168.1.10` oppure `smb://homeassistant.local`) e premi *Connetti*.
3. Scegli *Utente registrato*, scrivi utente e password di Samba e spunta *Ricorda la password nel portachiavi*.
4. Scegli **config**. Per controllare, nel Terminale `ls /Volumes/config/www` deve mostrare `sp-3d-card`.

Dopo un riavvio del Mac va ricollegata. Per farlo in automatico: *Impostazioni di Sistema → Generali → Elementi login* → **+** → scegli il disco `config`.

**Su Windows**: in Esplora file scrivi `\\<indirizzo-HA>\config` nella barra dell'indirizzo ed entra con l'utente di Samba.

**Aggiorna**
1. Nella finestra **Card 3D per Home Assistant…** controlla che **Nome casa** sia quello usato nella card, poi premi **🔄 Aggiorna Home Assistant**.
2. Solo la prima volta scegli la cartella `config → www → sp-3d-card` (sul Mac **⌘⇧G** e `/Volumes/config/www/sp-3d-card`) e consenti la modifica. Il planner la ricorda; ogni tanto il browser può richiedere il permesso.
3. Segui i passaggi che compaiono nel riquadro verde: di solito basta ricaricare la pagina della dashboard. Se è arrivata una card nuova, apri *Impostazioni → Dashboard → ⋮ → Risorse*, tocca `sp-3d-card.js` e metti l'indirizzo mostrato (**📋 Copia indirizzo**).

Il planner rilegge i file dopo averli scritti e ti avvisa se la copia non è riuscita. Tocca solo `<nome>.sp3d.json` e, se è più vecchia, `sp-3d-card.js`: il resto rimane com'è.

| Messaggio | Cosa fare |
|---|---|
| *la cartella di Home Assistant non è raggiungibile* | `config` non è collegata: ripeti «Collega la cartella al Mac» |
| *non trovo sp-3d-card.js* | hai scelto un'altra cartella, oppure la card non è ancora installata (punto 2) |
| *prima non c'era* | il nome della casa è diverso da quello nella card: correggi il nome o la riga `file:` |

### La casa si vede piccola

La vista non è di tipo **Pannello** e la card sta in una colonna stretta. In Home Assistant: ✏️ → matita accanto al nome della vista → *Tipo di vista*: **Pannello (1 card)** → Salva.

### Che versione ho?

- **Nel planner**: sotto **🔄 Aggiorna Home Assistant** c'è scritto quale versione è installata e quale è disponibile. Se il browser non ha ancora il permesso di leggere la cartella, premi **🔍 Controlla versione installata**.
- **Sulla card**: in fondo all'elenco 🎨 c'è la versione che sta usando *quel* dispositivo e, se ci sono, le opzioni fissate nella dashboard che coprono quelle del planner. Se è più vecchia di quella installata, il dispositivo sta usando la copia in cache: controlla `?v=…` nella risorsa e ricarica, o chiudi del tutto l'app.

### A mano

Premi **⬇ Scarica solo la casa** (contiene anche le opzioni), sostituisci il file e ricarica la pagina.

```
xattr -c ~/Downloads/casa.sp3d.json
cp -X ~/Downloads/casa.sp3d.json /Volumes/config/www/sp-3d-card/
```

**È uscita una nuova versione della card**: scarica lo ZIP, ricopia tutta la cartella e cambia `?v=…` nella risorsa, altrimenti Home Assistant continua a usare quella vecchia.

### Con OpenCode

Se su Home Assistant hai **OpenCode** (assistente AI), può fare lui l'installazione e gli aggiornamenti.

1. Metti in Home Assistant il file della casa con **🔄 Aggiorna Home Assistant**. La prima volta, invece, copia la cartella dello ZIP: il pulsante funziona solo a card già installata.
2. Nella finestra della card premi **🤖 Copia prompt per OpenCode**. Lo stesso testo è nello ZIP, in `PROMPT-OPENCODE.txt`.
3. Incollalo in OpenCode e leggi cosa intende fare prima di confermare.

Il prompt gli chiede di scaricare la card se è vecchia, sistemare la risorsa, togliere eventuali doppioni da `configuration.yaml` e lasciare nella dashboard solo le due righe che servono. Gli chiede anche di fare copie di sicurezza e di non riavviare senza il tuo permesso. Resta un assistente AI: controlla quello che propone.

**Non trovi la card in Risorse?** Allora è registrata in `configuration.yaml`, sotto `frontend: extra_module_url:`. Funziona, ma per ogni nuova versione devi cambiare lì `?v=…` e riavviare Home Assistant. Conviene togliere quella riga e aggiungere la risorsa. Non tenerle tutte e due: la card verrebbe caricata due volte.

**Sul tablet** chiudi del tutto l'app e riaprila. Se vedi ancora la versione vecchia, svuota la cache dell'app (non i dati).

## Gesti

| Gesto | Cosa fa |
|---|---|
| Trascina con un dito | gira la casa |
| Due dita | zoom e spostamento |
| Tocca una stanza | ci vola dentro |
| Tocca di nuovo la stanza, oppure tienila premuta dalla casa | accende o spegne tutte le sue luci |
| Tocca un simbolo, una porta o una finestra collegata | l'azione scelta nel planner |
| Tieni premuto un simbolo | info e storico |
| Pulsanti in basso | passano da un edificio all'altro (vedi [Edifici](#edifici-staccati-casa-garage)) |
| Pannello a destra | sensori: l'azione scelta nel planner; pulsanti: aprono pagine, link o comandi (vedi [Pannello fisso](#pannello-fisso-sensori-e-pulsanti)) |
| Pulsanti in alto a destra | pannello (se c'è), stile, ombre (☀, solo negli stili che le hanno), nomi delle stanze (T), muri bassi / alti |

## Nome accanto a un sensore

Di solito un sensore mostra solo il valore. Per scrivere anche che cos'è (es. «Temperatura esterna») selezionalo nel planner, scrivi il **Nome** e spunta **Mostra il nome sulla card 3D**. I sensori si possono mettere anche fuori dai muri: la vista iniziale si allarga per farli entrare, quindi conviene tenerli vicino alla casa, oppure metterli nel [pannello fisso](#pannello-fisso-sensori-e-pulsanti). Quando si entra in una stanza si nascondono.

## Edifici staccati (casa, garage…)

Se nella mappa ci sono edifici con i muri **staccati** tra loro, la card ne mostra uno alla volta, a tutto spazio. In basso compaiono i pulsanti, per esempio **Casa · Garage · Tutto**. Dopo il tempo di `ritorno` senza tocchi si torna all'edificio principale.

Nome e edificio principale si scelgono nella finestra **Card 3D per Home Assistant…**, sezione **Edifici**. All'inizio il principale è il più grande, e un edificio con una sola stanza prende il nome di quella stanza.

- Luci, sensori e mobili fuori dai muri vanno con l'edificio più vicino.
- Un recinto attorno agli edifici non conta come edificio se la sua stanza è segnata come spazio esterno: si vede in **Tutto**.
- Se casa e garage hanno un muro in comune, per la card sono un edificio solo.

## Pannello fisso: sensori e pulsanti

Una colonna a destra, sopra la casa, che non gira con lei e resta uguale in ogni edificio. Il primo pulsante in alto a destra la nasconde e la riapre: la scelta resta su quel dispositivo, finché nel planner non cambi **All'apertura** (visibile o nascosto). Lì si scelgono anche **Colore dei pulsanti** e **Sfondo dei riquadri**. Su uno schermo stretto, come il telefono in verticale, diventa una striscia in basso che si scorre. Si prepara nella finestra **Card 3D per Home Assistant…**, sezione **Pannello fisso**; se è vuoto non compare.

**Sensori**: spunta quelli che vuoi. Passano dalla casa al pannello, con nome e valore. La spunta c'è anche nelle proprietà del sensore.

**Pulsanti**: **＋ Aggiungi pulsante**, poi:

| Campo | Cosa scrivere |
|---|---|
| Nome | il testo del pulsante |
| Icona | un'emoji, oppure un'icona di Home Assistant come `mdi:garage` (nell'anteprima se ne vede una generica) |
| Al tocco | *Apri pagina della dashboard*, un link, un servizio o script, accendi/spegni, info |
| Pagina | il percorso che vedi nella barra dell'indirizzo, es. `/lovelace/clima`. Puoi incollare l'indirizzo intero: resta solo il percorso |

**Tornare alla casa**: quando dalla card apri un'altra pagina di Home Assistant, in basso a sinistra compare **🏠 Casa 3D**. Un tocco riporta alla casa, poi il pulsante sparisce. Non serve modificare le altre dashboard. Nell'anteprima non si vede, perché lì le pagine non si aprono.

Un pulsante incompleto non compare sulla card: il planner dice cosa manca. Con ▲ e ▼ si cambia l'ordine. Per portare tutto in Home Assistant basta **🔄 Aggiorna Home Assistant**.

## Opzioni

Si scelgono nel planner e viaggiano nel file della casa. `altezza` e `fps` si scrivono solo nella dashboard.

| Opzione | Valori | Se manca |
|---|---|---|
| `file` | indirizzo del progetto | obbligatoria |
| `stile` | `normale`, `realistico`, `tramonto`, `plastico`, `disegno`, `blueprint` (vedi [Stili](#stili)) | `normale` |
| `ombre` | `true`, `false`: ombre e angoli ombreggiati di realistico, tramonto e plastico | `true` |
| `muri` | `bassi`, `alti` | `bassi` |
| `aspetto` | `chiara`, `giorno_notte` (segue `sun.sun`) | `chiara` |
| `angolo` | rotazione iniziale in gradi | 25 |
| `inclinazione` | gradi sopra l'orizzonte (90 = dall'alto) | 52 |
| `ritorno` | secondi senza tocchi prima di tornare alla vista iniziale, 0 = mai | 60 |
| `risoluzione` | da 0.5 a 2: più bassa è più veloce | 1.5 |
| `mobili` | `true`, `false` | `true` |
| `nomi` | nomi delle stanze | `true` |
| `pannello` | `aperto`, `chiuso`: sensori e pulsanti all'apertura | `aperto` |
| `colore_pulsanti` | colore tra apici, es. `'#2563b8'`: pulsanti del pannello, quelli attivi e «Casa 3D» | blu |
| `colore_riquadri` | colore tra apici: riquadri dei sensori e pulsanti a riposo | grigio scuro |
| `altezza` | es. `600px` | riempie il pannello, altrimenti 480px |
| `sfondo` | colore CSS | quello del tema (bianco nel disegno, blu nel blueprint) |
| `fps` | contatore dei fotogrammi | `false` |

## Stili

Lo stile si sceglie nel planner e arriva in Home Assistant con **🔄 Aggiorna Home Assistant**, insieme alle altre opzioni.

Stile, ombre e nomi delle stanze si cambiano anche al volo con i pulsanti sulla card, senza perdere la vista. In Home Assistant la scelta resta **su quel dispositivo** (il tablet può usare Normale e il computer Realistico) finché non cambi quella stessa opzione nel planner e aggiorni: da quel momento vale la scelta nuova. Nell'anteprima del planner, invece, i pulsanti cambiano le opzioni della finestra.

| Stile | Com'è |
|---|---|
| `normale` | colori del progetto, il più leggero |
| `realistico` | sole con ombre morbide, angoli ombreggiati, parquet, piastrelle e venature del legno |
| `tramonto` | come il realistico, con luce bassa e calda e ombre lunghe |
| `plastico` | modellino color avorio con contorni leggeri |
| `disegno` | contorni neri e luce a gradini, su sfondo bianco |
| `blueprint` | progetto tecnico blu con linee chiare |

Il pavimento del realistico dipende dal nome della stanza: piastrelle in bagno e cucina, pietra su balconi e verande, cemento in garage e cantina, parquet altrove. Le ombre si calcolano una volta all'apertura, non mentre giri la casa. Il sole ha una direzione fissa per ogni stile: non segue l'ora, la data o la posizione della casa. Le porte collegate a un sensore non fanno ombra, perché si muovono. Il «Realistico» della vista 3D del planner (path tracing) è un'altra cosa: serve una scheda grafica da computer e qualche secondo per immagine.

In `prova.html` lo stile si cambia dal menu in alto: gira la casa con ognuno e confronta gli **fps** sul tuo tablet.

## Se il Fire è lento

Prova nell'ordine: `stile: normale` (oppure `ombre: false`), poi `risoluzione: 1`, poi `risoluzione: 0.75`, poi `mobili: false`.

## Per sviluppatori

Codice in `src/ha3d/`:

| File | Contenuto |
|---|---|
| `house.ts`, `material.ts`, `view.ts` | geometria, shader, camera e tocchi |
| `looks.ts`, `bake.ts` | stili e ombre calcolate una volta sola |
| `states.ts`, `card.ts` | stati di Home Assistant ed elemento `<sp-3d-card>` |
| `back.ts` | pulsante «Casa 3D» sopra le altre dashboard |
| `buildings.ts`, `panel.ts` | edifici staccati, pannello fisso (funzioni pure) |
| `config.ts` | opzioni, valori predefiniti e versione |
| `bundle.ts` | file dello ZIP (funzioni pure) |
| `opencode.ts` | prompt per OpenCode |
| `haFolder.ts` | «Aggiorna Home Assistant»: scrittura nella cartella collegata con Samba |
| `fakeHome.ts` | casa finta, usata da `demo.ts` (`prova.html`) e dall'anteprima nel planner (`src/ui/HaCardDialog.tsx`) |

`npm run build:card` crea `public/ha/sp-3d-card.js` e `public/ha/prova.html`; parte da solo con `npm run dev` e `npm run build`. Con `npm run dev` già avviato, dopo una modifica alla card va rilanciato: l'anteprima si aggiorna subito, il file nello ZIP no.

A ogni modifica della card aumenta `CARD_VERSION` in `config.ts`: finisce in `?v=…` nelle istruzioni. La card non deve includere React.
