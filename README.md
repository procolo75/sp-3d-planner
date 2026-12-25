<p align="center"><img src="docs/img/logo.svg" alt="SP 3D Planner" width="140"></p>

# SP 3D Planner

**Progetta e arreda la tua casa in 3D partendo dalla pianta.** Carichi la pianta del tuo appartamento (anche quella catastale), la fai leggere a Claude e in un minuto hai muri, porte e finestre in 2D e in 3D. Poi sposti o abbatti i muri, scegli i mobili (anche IKEA) e ci cammini dentro.

Funziona tutto nel browser: **niente da installare, niente account, niente server**. I tuoi progetti restano sul tuo computer.

### 👉 [Apri SP 3D Planner](https://procolo75.github.io/sp-3d-planner/)

![SP 3D Planner: pianta e 3D affiancati](docs/img/panoramica.jpg)

---

## Indice

- [Cosa puoi fare](#cosa-puoi-fare)
- [Primi passi](#primi-passi)
- [1. Creare il progetto dalla pianta](#1-creare-il-progetto-dalla-pianta)
- [2. Muoversi nella pianta 2D](#2-muoversi-nella-pianta-2d)
- [3. Muri](#3-muri)
- [4. Stanze](#4-stanze)
- [5. Porte, finestre, varchi e ante scorrevoli](#5-porte-finestre-varchi-e-ante-scorrevoli)
- [6. Mobili](#6-mobili)
- [Porte scorrevoli doppie a scomparsa](#porte-scorrevoli-doppie-a-scomparsa)
- [7. Arredare una stanza alla volta](#7-arredare-una-stanza-alla-volta)
- [8. La vista 3D](#8-la-vista-3d)
- [9. La passeggiata](#9-la-passeggiata)
- [10. Salvare e aprire i progetti](#10-salvare-e-aprire-i-progetti)
- [11. Telecamere e copertura](#11-telecamere-e-copertura)
- [12. Mappa per Home Assistant](#12-mappa-per-home-assistant)
- [Card 3D per Home Assistant](#card-3d-per-home-assistant)
- [13. Simulazione colori delle pareti](#13-simulazione-colori-delle-pareti)
- [Scorciatoie da tastiera](#scorciatoie-da-tastiera)
- [Domande frequenti](#domande-frequenti)
- [Privacy](#privacy)
- [Formato della mappa](#formato-della-mappa)
- [Per sviluppatori](#per-sviluppatori)
- [Licenza](#licenza)

---

## Cosa puoi fare

- **Dalla pianta al 3D**: Claude legge la pianta (PDF o foto, anche con le quote) e prepara la mappa; il programma costruisce la casa in 2D e 3D. Oppure disegni i muri a mano.
- **Muri**: disegnali come linee (niente spessore da impostare), spostali, cambia altezza e colore, e **abbattili**: le stanze si ricalcolano da sole con superficie e misure.
- **Porte, finestre, portefinestre, varchi e ante scorrevoli** (tipo IKEA SKYTTA, in vetro trasparente, satinato, bianco o specchio), con le **distanze dai muri** mentre le sposti. **Porte scorrevoli doppie a scomparsa** (le ante entrano nel muro) con luce e altezza su misura.
- **Apri e chiudi le porte**: le porte a battente e quelle a scomparsa si aprono e chiudono con un'animazione, in pianta e in 3D.
- **Mobili**: mobili generici e oltre **150 articoli IKEA** comuni (PAX, KALLAX, BILLY, MALM, KIVIK, METOD, GODMORGON…), piatti doccia e vasche in tutte le misure comuni, più il **mobile su misura** per qualsiasi altra cosa. Si appoggiano da soli ai muri e mostrano la distanza dalle pareti.
- **Una stanza alla volta**: pianta e 3D mostrano solo la stanza che stai arredando, da vicino.
- **3D**: vista d'insieme, vista dall'alto, muri bassi, ombre e **passeggiata** in prima persona.
- **Simulazione colori**: provi le tinte della mazzetta **Sikkens 5051 Color Concept** su ogni singola parete di una stanza.
- **Telecamere**: metti le telecamere di sorveglianza, scegli angolo di visione e portata e vedi **le zone coperte** e quanta parte di ogni stanza è sorvegliata.
- **Mappa per Home Assistant**: metti luci e sensori, collega porte, finestre e telecamere alle entità di Home Assistant e scarica la mappa interattiva per la card **[ha-floorplan](https://experiencelovelace.github.io/ha-floorplan/)** (3D dall'alto, isometrica, prospettica o pianta 2D), con le stanze che si illuminano quando accendi la luce.
- **Card 3D per Home Assistant**: la casa in 3D da girare e toccare nella dashboard, provata prima nel planner con stati finti.
- **🔒 Blocca**: tocchi e selezioni senza spostare nulla per sbaglio (comodo col pennino o sul tablet).
- **Salvataggio su PC** in un file, apertura da PC, progetti recenti e versioni precedenti automatiche.

## Primi passi

1. Apri **https://procolo75.github.io/sp-3d-planner/** con un browser recente. Va bene qualsiasi browser; con **Chrome** o **Edge** puoi anche scegliere la cartella dove salvare i progetti.
2. Al primo avvio si apre la finestra **Nuovo progetto**.
3. Vuoi solo provare? Scarica il file di esempio [`esempio-appartamento.json`](docs/esempio-appartamento.json) (pulsante *Download raw file* su GitHub), poi in *Nuovo progetto* scegli **Ho una pianta: la faccio leggere a Claude → 📂 Carica file mappa** e aprilo.

Passando il mouse su qualsiasi pulsante compare una spiegazione di cosa fa.

## 1. Creare il progetto dalla pianta

Premi **📄 Nuovo progetto…** (in alto). Puoi scegliere tra due strade.

![Nuovo progetto](docs/img/nuovo-progetto.png)

### Strada consigliata: la pianta la legge Claude

![La mappa da Claude](docs/img/mappa-da-claude.png)

1. Premi **📋 Copia istruzioni per Claude**: le istruzioni vengono copiate negli appunti.
2. Apri [claude.ai](https://claude.ai) (basta un account gratuito o il tuo abbonamento), **allega la pianta** (PDF o foto) e **incolla le istruzioni**. Invia.
3. Claude risponde con un blocco di testo che inizia con `{` (la *mappa*). **Copialo tutto** e incollalo nel riquadro.
4. Premi **Crea il 3D →**. Pianta e 3D compaiono subito, con i nomi delle stanze.

**Consigli**
- Più la pianta è chiara, meglio è. Una pianta con le **quote** (le misure scritte) dà il risultato più preciso.
- Controlla le superfici delle stanze nel pannello a destra: se la pianta le riporta, devono tornare.
- Se manca un muro o una porta li aggiungi tu in pochi clic (vedi sotto). Puoi anche chiedere a Claude di correggere la mappa ("manca il muro tra cucina e bagno") e incollarla di nuovo.
- Se hai la mappa salvata in un file `.json`, usa **📂 Carica file mappa**.

### Disegno a mano

Scegli **Disegno a mano**: parti da un foglio vuoto con lo strumento **Muro** già attivo (vedi [Muri](#3-muri)).

## 2. Muoversi nella pianta 2D

| Azione | Come |
|---|---|
| Ingrandire / rimpicciolire | rotellina del mouse, pizzico sul trackpad, oppure i pulsanti **+** e **−** in basso a destra |
| Spostare la vista | trascina su uno spazio vuoto, oppure tieni premuto **spazio** e trascina, oppure trascina con il tasto destro o centrale |
| Vedere tutta la pianta | pulsante **⤢** in basso a destra |
| Selezionare | strumento **↖ Seleziona** (tasto **V**), poi clic su muro, porta, mobile o stanza |
| Non spostare niente per sbaglio | pulsante **🔓 Blocca** (diventa **🔒 Bloccato**): il tocco seleziona soltanto e trascinando sposti la vista. Le modifiche dal pannello a destra restano possibili. Clic di nuovo per sbloccare; il browser se lo ricorda |
| Mostrare/nascondere le misure | menu **Vista → Quote delle stanze** |
| Pianta, 3D o entrambi | pulsanti **2D**, **2D \| 3D**, **3D** in alto a destra |

Le **quote rosse** dentro ogni stanza sono le misure di ogni lato, da angolo ad angolo, sulle linee dei muri.

## 3. Muri

### Disegnare
1. Scegli **▭ Muro** (tasto **W**). Il muro è una **linea**: lo spessore non esiste e non si imposta.
2. Clicca dove inizia il muro, poi su ogni angolo. Il muro **si aggancia** da solo agli angoli e ai muri esistenti, si allinea in orizzontale/verticale e a 45° (compare la **guida verde tratteggiata** e il muro diventa verde: è dritto), e mostra la lunghezza mentre lo disegni.
3. **Misura esatta**: mentre disegni scrivi la lunghezza e premi **Invio** (es. `3,62` = 3,62 m, `362` = 362 cm). La misura è la lunghezza della linea, punto: un muro da 1,10 misura 1,10, una stanza disegnata 4,00 × 3,00 è 4,00 × 3,00 e fa 12,00 m².
4. Per finire premi **Esc** o fai **doppio clic**. Tieni premuto **Shift** per disegnare senza agganci.

Se un muro nuovo attraversa o tocca un altro muro, gli incroci vengono creati da soli e le stanze si chiudono.

### Modificare
Seleziona una porta o finestra: nel pannello trovi **Dal muro a sinistra/destra** (o sopra/sotto), le distanze dai muri; distanza + larghezza + distanza = misura del muro.

Seleziona un muro: nel pannello a destra trovi
- la **lunghezza**: cambiandola, il muro si allunga o si accorcia e i muri attaccati si spostano paralleli (la pianta non si storce mai; per inclinare un muro trascina i pallini);
- **altezza** e **colore** della parete;
- l'elenco delle **porte e finestre su quel muro**, ognuna con *Seleziona* ed *Elimina* (utile se due aperture sono una sopra l'altra).

Puoi anche **trascinare il muro** per spostarlo parallelamente, o **trascinare i pallini** agli angoli per spostare gli angoli.

### Abbattere
Seleziona il muro e premi **Canc** (o **🔨 Abbatti muro**). Porte e finestre del muro spariscono con lui, le due stanze diventano una e la superficie si aggiorna. Hai cambiato idea? **⌘Z**.

## 4. Stanze

Le stanze si formano da sole quando i muri chiudono uno spazio.
- **Nome**: clicca la stanza in pianta e scrivi il nome nel pannello a destra, oppure (senza nulla selezionato) usa l'elenco **Stanze** nel pannello: un campo per ogni stanza. Le stanze senza nome mostrano in pianta *+ clicca per dare un nome*.
- **Pavimento**: con la stanza selezionata scegli il colore del pavimento (legni, bianco, marmo, cemento, cotto…).
- **Pareti**: seleziona un muro e scegline il colore; **Stesso colore a tutti i muri** lo dà a tutta la casa.
- I colori si scelgono da pastiglie con il nome (passaci sopra il mouse); **+** apre un colore qualsiasi.
- **Edifici staccati** (es. casa e **garage** separati): il pavimento c'è solo sotto gli edifici, lo spazio in mezzo resta esterno.
- **Spazio esterno**: un cortile o giardino chiuso da muri o recinzioni diventa una «stanza»; selezionalo e spunta **Spazio esterno (senza pavimento)**: in pianta appare tratteggiato in verde e in 3D non ha pavimento.
- **Superficie**: la superficie netta è mostrata in pianta e nel pannello; in alto nel pannello c'è il totale della casa.

## 5. Porte, finestre, varchi, ante scorrevoli e garage

| Strumento | Cosa inserisce |
|---|---|
| **🚪 Porta** (tasto **P**) | porta a battente (80 cm) |
| **🪟 Finestra** (tasto **F**) | finestra (120 cm, davanzale 95 cm) |
| **▯ Portafinestra** (tasto **B**) | finestra fino a terra verso balcone o terrazzo (120×220 cm, davanzale 0) |
| **⌒ Varco** | passaggio senza porta |
| **⇆ Scorrevole** | ante scorrevoli tipo IKEA **SKYTTA** |
| **🚘 Garage** | portone del garage basculante/sezionale (250×215 cm) |
| **▪ Pilastro** | pilastro 30×30 alto come i muri: si appoggia alle pareti ed entra negli angoli dal lato dove clicchi (faccia sulla linea del muro); resta attivo per metterne altri (Esc per finire). A destra misure e forma (quadrato o tondo) |

**Inserire**: scegli lo strumento e clicca sul muro. Mentre muovi il mouse vedi le **distanze dai muri vicini** (misurate fino al filo del muro, su entrambi i lati).

**Modificare** (seleziona l'apertura): tipo, larghezza, altezza, davanzale e posizione. Puoi **trascinarla** lungo il muro guardando le distanze. Per le porte: **↔ Cerniera** (lato della cerniera) e **⇅ Verso** (verso quale stanza si apre). Una *portafinestra* è una finestra con davanzale 0.

**Aprire e chiudere una porta**: con la porta selezionata, il cursore **Apertura** gira l'anta da 0° (chiusa) a 90°; **Apri**, **Chiudi** e **⇆** la fanno girare con un'animazione. Più veloce: **doppio clic sulla porta**, in pianta o in 3D. Una porta chiusa blocca anche la vista delle telecamere.

**Ante scorrevoli (SKYTTA)**: nel pannello trovi le larghezze SKYTTA (102, 152, 202, 252, 302 cm), le altezze (205, 240 cm), la **finitura** (vetro trasparente, vetro satinato, bianco, specchio) e **Tutto il muro**: le ante prendono tutto il muro e lo sostituiscono, come il fronte di una cabina armadio. Per fare una cabina armadio: disegna con **Muro** il fronte, inserisci lo **Scorrevole** e premi *Tutto il muro*.

**Portone del garage**: nel pannello scegli le misure comuni (240×200, 250×215, 300×225, 500×225) o scrivi le tue, il colore e **⇅ Lato interno** (verso dove rientra). **Apertura**, **Apri**, **Chiudi** o il doppio clic lo fanno salire e rientrare sotto il soffitto; aperto per metà o più lascia passare la vista delle telecamere.

## 6. Mobili

1. Nel catalogo a sinistra filtra per **Tutti / IKEA / Generici** e per stanza (*Soggiorno, Camera, Cucina, Bagno…*), oppure **cerca per nome** (es. `pax`, `kallax`, `divano`, `piatto`, `vasca`).
2. **Clicca il mobile**, poi **clicca in pianta** dove metterlo. Vicino a un muro si **appoggia da solo** con il retro contro la parete (tieni **Shift** per metterlo libero).
3. Mentre lo posizioni e quando è selezionato vedi in arancione la **distanza dalle pareti** nelle quattro direzioni.

Con il mobile selezionato:
- **trascinalo** per spostarlo (in pianta o in 3D);
- **ruotalo** trascinando il pallino blu, oppure **R** (90°) e **Shift+R** (15°);
- **⌘D** o *Duplica* per una copia accanto;
- nel pannello cambi **larghezza, profondità, altezza, quota da terra** (es. pensili), **rotazione**, **colore** (tutto il mobile, cuscini compresi; per tavoli, letti e simili anche un **secondo colore**, es. gambe o struttura) e un **nome** a tua scelta; *Ripristina* torna alle misure e ai colori originali;
- **Canc** lo elimina.

Le **miniature** del catalogo sono piccoli render 3D dei mobili, come appaiono nella vista 3D.

**Riscaldamento e clima**: termosifoni in alluminio (6–12 elementi e verticale), in ghisa, scaldasalviette, split del condizionatore, ventilconvettore, stufa a pellet e caldaia murale. Si appoggiano al muro come gli altri mobili e partono già all'altezza giusta da terra.

**Mobile su misura**: per qualsiasi mobile che non trovi (anche IKEA), premi **➕ Mobile su misura**, scrivi il nome, scegli il tipo (armadio, libreria, cassettiera, mobile con ante, tavolo, divano, letto) e le misure prese dal sito o dal metro, poi **Metti in pianta**.

### Porte scorrevoli doppie a scomparsa

Nel catalogo, categoria **Porte**: porte scorrevoli a due ante che **scompaiono nel muro** (controtelaio tipo Scrigno), bianche con luce 120, 140, 160 e 180 cm oppure in vetro (120 e 160).

- **Mettila sul muro**: clicca vicino al muro e la porta **entra dentro al muro**, centrata e spessa quanto il muro. In 3D il muro si apre da solo del passaggio: non serve aggiungere un varco.
- L'**ingombro** in pianta è tutto il controtelaio: **2 × luce + 10 cm** (es. luce 120 → 250 cm di muro). Lascia questo spazio libero da altre porte e angoli.
- **Misure su misura**: nel pannello scrivi la **Luce** (passaggio libero) e l'**Altezza** che vuoi; il controtelaio si ricalcola da solo.
- **Apri e chiudi**: cursore **Apertura** (0% chiusa al centro, 100% tutta nel muro), pulsanti **Apri / Chiudi / ⇆** oppure **doppio clic** sulla porta.

> I mobili sono forme semplificate con le **misure di ingombro**, non i modelli 3D originali. Le misure IKEA sono quelle comuni del catalogo: prima di comprare verificale sul sito.

## 7. Arredare una stanza alla volta

Nella casa intera la stanza viene piccola: concentrati su una sola.
- Clicca la stanza e premi **🔍 Arreda questa stanza**, oppure la **🔍** accanto al suo nome nell'elenco *Stanze*.
- La pianta si ingrandisce sulla stanza (il resto della casa resta sbiadito) e il 3D mostra **solo quella stanza** con i suoi mobili, inquadrata per intero. Anche la passeggiata parte da lì.
- La barra in alto a sinistra dice quale stanza stai arredando; **← Tutta la casa** per tornare indietro.

![Arreda una stanza e distanze dai muri](docs/img/arreda-stanza.jpg)

## 8. La vista 3D

![Vista 3D con muri bassi](docs/img/vista-3d.png)

| Azione | Come |
|---|---|
| Ruotare | trascina con il tasto sinistro |
| Spostare | trascina con il tasto destro |
| Avvicinare / allontanare | rotellina |
| Selezionare | clic su muro, porta, mobile o pavimento |
| Spostare un mobile | trascinalo sul pavimento |

Pulsanti in alto a destra della vista 3D:
- **Muri bassi**: abbassa i muri a 1 metro per vedere dentro le stanze;
- **Ombre**: accende/spegne le ombre (la scelta viene ricordata);
- **⤢ Inquadra**: inquadra tutta la casa (o la stanza che stai arredando);
- **⬇ Dall'alto**: vista dall'alto, come una pianta;
- **Stile** (la scelta viene ricordata):
  - *Normale*: i colori del progetto;
  - *Plastico*: modellino tutto chiaro, con gli angoli ombreggiati;
  - *Disegno*: colori piatti e contorni neri;
  - *Blueprint*: progetto tecnico blu con linee chiare;
  - *✨ Realistico*: quando ti fermi l'immagine diventa fotorealistica in qualche secondo (luce che rimbalza, ombre morbide, un filtro che toglie la grana); quando giri torna fluida. In alto vedi l'avanzamento (es. ✨ 120/300). Le superfici hanno texture vere, con il colore che hai scelto: parquet nelle stanze, piastrelle in bagno e cucina, pietra su balconi e verande, cemento in garage e ripostiglio, intonaco sui muri, legno e tessuto sui mobili (dal loro colore);
- **📷 Immagine**: salva la vista 3D così come la vedi in un file PNG (con Realistico aspetta «✨ pronto»). Più grande è la vista (es. solo 3D), più grande è l'immagine;
- **🚶 Passeggiata**: cammini dentro casa.

**Simulazione delle luci**: clicca il pallino giallo di una luce nella vista 3D per accenderla o spegnerla. Basta una luce accesa e la casa passa alla luce serale, così vedi come illumina la stanza. **🌙 Spegni luci** le spegne tutte e torna il giorno. È solo una simulazione: non comanda le luci di Home Assistant. Per modificare una luce (nome, entità, colore) selezionala nella pianta 2D.

## 9. La passeggiata

1. Premi **🚶 Passeggiata**, poi **clicca nella vista 3D**: il mouse viene "agganciato" e muovendolo ti guardi intorno.
2. **W A S D** o le **frecce** per camminare, **Shift** per andare più veloce.
3. **Rotellina** per allargare o stringere la vista (campo visivo da 30° a 120°; al centro compare il valore). Lo stesso con il cursore *Vista*; la *Velocità* con il suo cursore.
4. **Esc** (o *Esci*) per tornare alla vista normale.

## 10. Salvare e aprire i progetti

I comandi sono nel menu **File** in alto (come in un'applicazione); il pulsante **💾 Salva** resta sempre a vista. Il primo «Salva» dopo aver aperto la pagina chiede sempre dove salvare (già col nome del file usato l'ultima volta); i successivi sovrascrivono quel file.

**Immagini e stampa** (menu **File**): *Salva pianta come immagine* (PNG ad alta risoluzione, senza griglia, pallini e simboli di luci e sensori: va bene anche per un A3), *Salva vista 3D come immagine*, *Stampa pianta* e *Stampa vista 3D* (un foglio A4 adattato alla pagina, con il nome del progetto; dalla finestra di stampa puoi anche salvarla in PDF). Gli altri menu: **Modifica** (annulla, ripeti, blocca spostamenti), **Pianta** (correggi scala, pianta sotto e sua trasparenza) e **Vista** (2D, 3D, quote, copertura telecamere).

| Comando | Cosa fa |
|---|---|
| **💾 Salva** (⌘S) | salva il progetto **in un file sul tuo computer** (es. `Casa.sp3d.json`). La prima volta scegli cartella e nome; dopo, salva nello stesso file senza chiedere. Il pallino **•** vuol dire che ci sono modifiche non salvate. |
| **Salva con nome…** (⇧⌘S) | salva in un **nuovo file**: utile per tenere varianti (es. *Casa – cucina aperta*). |
| **📂 Apri da PC** (⌘O) | apre un progetto salvato sul computer. I salvataggi successivi aggiornano quel file. |
| **🕘 Recenti** | i progetti usati di recente **in questo browser**, per riaprirli al volo, scaricarli o toglierli dall'elenco. |
| **📄 Nuovo progetto…** | nuovo progetto (da pianta o da zero). |

**Con Chrome ed Edge** scegli tu la cartella e il programma riscrive lo stesso file a ogni salvataggio (dopo aver ricaricato la pagina il browser può chiederti una volta il permesso di modificare il file). **Con Safari e Firefox** il browser non permette di scegliere la cartella: il file finisce nella cartella **Download** e ogni salvataggio ne scarica una copia aggiornata.

**Paracadute**
- Il lavoro in corso viene comunque tenuto dal browser: se chiudi la pagina per sbaglio, alla riapertura lo ritrovi.
- **🕘 Versioni precedenti** (nel pannello a destra, senza nulla selezionato) conserva le ultime 5 versioni automatiche: *Ripristina* per tornare indietro.
- **⌘Z / ⇧⌘Z** per annullare e ripetere.

**Su un altro computer o browser**: salva su PC, porta il file (chiavetta, cloud, email…) e sull'altro computer apri il sito e usa **📂 Apri da PC**.

## 11. Telecamere e copertura

1. Premi **📹 Telecamera** (tasto **T**) e clicca dove la monti: si aggancia alla parete o all'**angolo** e guarda verso la stanza (**Shift** = posizione libera).
2. In pianta compare in colore la **zona che vede**; la stessa zona appare sul pavimento in 3D.
3. Per girarla trascina il **pallino** davanti alla telecamera (o premi **R** / **Shift+R** per 15°). Trascinando la telecamera la sposti lungo le pareti.
4. A destra scegli **angolo di visione** (60°–180°, o 360° per le fisheye da soffitto), **portata** in metri, altezza, colore e nome.
5. Senza nulla selezionato, il pannello a destra mostra **quanta parte della casa è coperta** e la percentuale **stanza per stanza**: le stanze scoperte sono in rosso.
6. Il menu **Vista → Zone viste dalle telecamere** mostra o nasconde le zone coperte.

La vista è fermata da muri, finestre, ante scorrevoli non trasparenti e mobili alti (dai 170 cm in su: armadi, frigo, librerie). Porte e varchi sono considerati **aperti**. La copertura è in pianta (2D): non tiene conto dell'inclinazione verso il basso della telecamera.

## 12. Mappa per Home Assistant

Trasforma la casa in una mappa interattiva per la dashboard di [Home Assistant](https://www.home-assistant.io/), con la card [ha-floorplan](https://experiencelovelace.github.io/ha-floorplan/).

**Collega le entità**
1. **💡 Luce** (tasto **L**): clicca dove si trova la luce (di solito al centro della stanza). A destra scrivi la sua **entità HA** (es. `light.cucina`, va bene anche `switch.luce_bagno`), l'altezza, l'intensità e il colore (calda, neutra, fredda).
2. **🌡 Sensore**: clicca dove vuoi vedere il valore, scegli il tipo e scrivi l'entità:
   - *Temperatura*, *Umidità*, *Altro* (es. `sensor.temperatura_salotto`): mostra il valore;
   - *Qualità aria (eCO2 / CO2)* (es. `sensor.salotto_eco2`): valore in ppm su sfondo verde (sotto 800), giallo (fino a 1200) o rosso lampeggiante (oltre);
   - *Porta* / *Finestra aperta/chiusa* (es. `binary_sensor.finestra_cucina`): scrive «Aperta» su sfondo rosso o «Chiusa» su verde.
3. **Porte e finestre**: selezionale e scrivi il loro sensore di apertura (es. `binary_sensor.porta_ingresso`).
4. **Telecamere**: selezionale e scrivi l'entità (es. `camera.ingresso`).

L'entità la trovi in Home Assistant in *Impostazioni → Dispositivi e servizi → Entità*. Il riquadro **🏠 Home Assistant** del pannello *Progetto* riassume cosa è collegato.

**Crea la mappa**: menu **File → Mappa per Home Assistant…** e scegli:
- la **vista**: *3D dall'alto*, *3D isometrica*, *3D prospettica* o *Pianta 2D* (vettoriale, leggerissima);
- **da dove guardarla**: nelle viste 3D **trascina la casa** nel riquadro di anteprima finché ti piace (nella vista dall'alto giri la pianta); **↺ Reimposta** torna alla vista di partenza. La mappa usa esattamente quella visuale;
- il **formato** dell'immagine: *Forma della casa* (lato lungo 1024/1600/2048 px) oppure la misura di uno schermo (Fire HD 10 1920×1200 orizzontale o verticale, Full HD, tablet 2K, iPad…) o **X × Y a scelta** (⇄ scambia orizzontale/verticale): la casa sta al centro e riempie lo schermo;
- i **muri bassi** e l'**immagine di giorno** (compare quando il sole è sopra l'orizzonte, entità `sun.sun`);
- il nome della **cartella**.

Premi **✨ Crea mappa**: nelle viste 3D il programma fa un render della casa al buio e **uno per ogni luce accesa**, che contiene solo la luce della lampada e si somma all'immagine sotto, quindi si vede sia di notte sia sull'immagine di giorno (con le ombre dei muri, la luce passa solo da porte e varchi). Nell'anteprima puoi provare: clicca una stanza per accenderne la luce. Poi **⬇ Scarica ZIP**.

**Installa in Home Assistant**
1. Installa la card **[ha-floorplan](https://github.com/ExperienceLovelace/ha-floorplan)** da HACS (*Frontend*, cerca «floorplan»). Documentazione: [experiencelovelace.github.io/ha-floorplan](https://experiencelovelace.github.io/ha-floorplan/).
2. Copia la cartella `floorplan` dello ZIP dentro `/config/www/` (risulta `/config/www/floorplan/<nome>/`).
3. Dashboard → *Modifica* → *Aggiungi card* → *Manuale*, e incolla il file `<nome>.yaml` (o usa **📋 Copia YAML**).

Sulla mappa: toccando una stanza o il pallino giallo accendi e spegni la luce, i sensori mostrano il valore, porte e finestre aperte lampeggiano in rosso, le telecamere aprono le immagini. Gli id degli elementi SVG sono gli entity_id, quindi puoi anche ritoccare a mano SVG, CSS e YAML. Se un'entità ha un nome diverso, correggila nel planner e riesporta.

## Card 3D per Home Assistant

Invece di un'immagine, la casa in **3D da girare con le dita** dentro Home Assistant: si entra nelle stanze, si accendono le luci, si vedono sensori e porte aperte. Usa una card nostra (`sp-3d-card`), senza HACS e senza ha-floorplan; le entità si collegano come spiegato qui sopra e le due mappe possono stare insieme.

1. Menu **File → Card 3D per Home Assistant…**: prova la card con la tua casa e stati finti, scegli lo **stile** (normale, realistico, tramonto, plastico, disegno, blueprint), muri, aspetto, mobili, nomi, sfondo e risoluzione. Gira la casa come ti piace e premi **📌 Usa questa vista come iniziale**.
2. **⬇ Scarica ZIP** e copia la cartella `sp-3d-card` in `/config/www/`.
3. Aggiungi la risorsa della card (tipo *Modulo JavaScript*) e incolla lo YAML in una card *Manuale*, in una vista *Pannello*.

Quando cambi mobili o entità basta **🏠 Aggiorna casa**, quando esce una nuova versione della card **🧩 Aggiorna card**, quando cambi le opzioni **📋 Copia YAML**. I primi due scrivono direttamente nella cartella di Home Assistant collegata al computer con Samba (Chrome o Edge; [come collegarla](docs/card-3d.md#con-un-clic--aggiorna-casa-e--aggiorna-card)). Se su Home Assistant hai OpenCode, **🤖 Copia prompt per OpenCode** gli fa fare installazione e aggiornamenti. In alternativa **⬇ Scarica solo la casa** e sostituisci quel file. Guida completa: [`docs/card-3d.md`](docs/card-3d.md).

## 13. Simulazione colori delle pareti

Menu **Vista → 🎨 Simulazione colori pareti…**, oppure seleziona una stanza e premi **🎨 Prova i colori delle pareti**.

1. Parte dal progetto aperto. Con **📂 Carica JSON…** provi un'altra casa: la mappa scritta da Claude o un progetto salvato (`.sp3d.json`).
2. Scegli la **stanza**, poi clicca una **parete** nel 3D o nell'elenco. **Tutte le pareti** le mostra insieme dall'alto, **Da fuori** rende trasparenti quelle davanti, **Da dentro** ti mette in piedi nella stanza.
3. Scegli la **tinta** dalla mazzetta, per famiglia di colore o cercando il codice (es. `E8.10`). Ogni parete ha la sua; **Stessa tinta in tutta la stanza** la dà a tutte.
4. **Applica al progetto** porta le tinte nella casa (si vedono anche nel 3D). **💾 Salva JSON** scarica una copia con le tinte.

Un muro tra due stanze ha una tinta per lato. Per ora c'è solo la mazzetta **Sikkens 5051 Color Concept** (2077 tinte, con i valori a schermo pubblicati su sikkens.it). I colori a schermo sono indicativi: prima di comprare confronta la mazzetta vera.

## Scorciatoie da tastiera

| Tasti | Azione |
|---|---|
| **⌘S** / **⇧⌘S** / **⌘O** | Salva su PC / Salva con nome / Apri da PC |
| **⌘Z** / **⇧⌘Z** (o **⌘Y**) | Annulla / Ripeti |
| **V** / **W** / **P** / **F** / **B** / **T** / **L** | Seleziona / Muro / Porta / Finestra / Portafinestra / Telecamera / Luce |
| **Esc** | termina il muro, torna a *Seleziona*, deseleziona |
| **Canc** o **⌫** | elimina la selezione (abbatte il muro) |
| **R** / **Shift+R** | ruota il mobile di 90° / 15°; la telecamera di 15° in un verso o nell'altro |
| **⌘D** | duplica il mobile o la telecamera |
| **doppio clic** su una porta | la apre o la chiude (porte a battente e a scomparsa) |
| **Shift** (tenuto) | disegna/sposta senza agganci |
| **spazio** + trascina | sposta la vista della pianta |
| numeri + **Invio** | lunghezza esatta mentre disegni un muro |
| **W A S D**, frecce, **Shift**, rotellina, **Esc** | nella passeggiata: cammina, corri, campo visivo, esci |

Su Windows e Linux usa **Ctrl** al posto di **⌘**.

## Domande frequenti

**Claude ha sbagliato qualche muro o porta.** Correggi a mano (Muro, Porta, Canc), oppure chiedi a Claude di correggere la mappa indicando cosa manca e incollala di nuovo in *Nuovo progetto*.

**Le misure non tornano con la pianta.** Seleziona un muro: nel pannello vedi le misure interne dei lati delle stanze (le stesse della pianta) e puoi scrivere quella giusta.

**Ho perso il progetto.** Guarda in **🕘 Recenti** e in **🕘 Versioni precedenti**. Per non rischiare usa sempre **💾 Salva su PC**: il file sul computer è il salvataggio sicuro.

**Non trovo un mobile IKEA.** Usa **➕ Mobile su misura** con nome e misure dal sito IKEA.

**Non riesco a selezionare una porta.** Se due aperture sono sovrapposte, clicca più volte nello stesso punto (passa all'altra) oppure seleziona il muro e usa l'elenco *Porte e finestre su questo muro*.

**La passeggiata non risponde al mouse.** Dopo *Passeggiata* bisogna **cliccare nella vista 3D**. Per uscire premi **Esc**.

**Col pennino sposto le cose per sbaglio.** Premi **🔓 Blocca**: puoi selezionare e modificare dal pannello, ma niente si sposta finché non sblocchi.

**Funziona su tablet o telefono?** La pianta e il 3D si vedono, ma l'app è pensata per computer con mouse e tastiera. Col pennino usa **🔒 Blocca** per non spostare le cose toccandole.

## Privacy

- Non c'è nessun server: il sito è fatto di file statici e **tutto succede nel tuo browser**.
- I progetti stanno **sul tuo computer** (file salvati e memoria del browser). Nessuno li vede.
- La pianta la mandi tu a Claude su claude.ai, con il tuo account: il programma non invia niente a nessuno.

## Formato della mappa

La mappa è un file JSON (quello che Claude prepara, ma puoi scriverlo anche a mano). Misure in **centimetri**, origine **in alto a sinistra**, **x verso destra**, **y verso il basso**.

```json
{
  "nome": "Casa",
  "altezza_muri": 280,
  "muri": [{ "da": [0, 0], "a": [1200, 0], "spessore": 30 }],
  "porte": [{ "pos": [400, 600], "larghezza": 80, "tipo": "porta" }],
  "finestre": [{ "pos": [200, 0], "larghezza": 120, "davanzale": 95, "altezza": 140 }],
  "stanze": [{ "nome": "Cucina", "pos": [900, 300] }]
}
```

| Campo | Significato |
|---|---|
| `muri[].da`, `muri[].a` | estremi del muro sulla sua **linea centrale**; agli angoli gli estremi coincidono, nei T l'estremo cade sulla linea centrale dell'altro muro |
| `muri[].spessore` | spessore in cm (esterni tipici 30, tramezzi 8–12) |
| `muri[].altezza` | facoltativa, per il singolo muro (es. `100` per un parapetto); altrimenti vale `altezza_muri` |
| `porte[].pos` | punto sulla linea centrale del muro, al centro dell'apertura |
| `porte[].tipo` | `porta`, `portafinestra`, `varco` o `scorrevole` |
| `finestre[]` | `pos`, `larghezza`, `davanzale` (da terra) e `altezza` in cm |
| `stanze[]` | `nome` e un punto `pos` dentro la stanza |

Un esempio completo è [`docs/esempio-appartamento.json`](docs/esempio-appartamento.json). Le istruzioni date a Claude sono in [`src/import/claudePrompt.ts`](src/import/claudePrompt.ts).

I progetti salvati (`.sp3d.json`) sono un formato diverso, più completo (contengono anche mobili, colori e tutte le modifiche): si aprono con **📂 Apri da PC**.

## Per sviluppatori

Serve [Node.js](https://nodejs.org) 22 o più recente.

```bash
git clone https://github.com/procolo75/sp-3d-planner.git
cd sp-3d-planner
npm install
npm run dev      # http://localhost:5173
npm test         # test (geometria, stanze, distanze, import della mappa)
npm run build    # versione pubblicabile in dist/
```

Tecnologie: React + TypeScript + Vite, three.js con react-three-fiber, zustand (con undo), pdf.js.

A ogni push su `main` il workflow [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) esegue i test, compila e pubblica il sito su GitHub Pages.

### Struttura

| Cartella | Contenuto |
|---|---|
| `src/model/` | modello dati (nodi, muri, aperture, mobili, stanze), operazioni sul grafo dei muri, undo, salvataggio nel browser e su PC |
| `src/editor2d/` | pianta (SVG), agganci, distanze dai muri |
| `src/three/` | scena 3D: muri con i fori, aperture, mobili, inquadratura, passeggiata |
| `src/catalog/` | catalogo mobili parametrico (generici e IKEA) |
| `src/colors/` | mazzette di colori per le pareti (Sikkens 5051) |
| `src/import/` | import della mappa JSON, istruzioni per Claude, lettura PDF |
| `src/ha/` | mappa per Home Assistant: entità, render 3D, SVG/CSS/YAML per ha-floorplan, ZIP |
| `src/ha3d/` | card 3D per Home Assistant (`sp-3d-card`): casa three.js senza React, file dello ZIP, pagina di prova |
| `src/ui/` | barra, pannelli, procedura *Nuovo progetto*, recenti |

## Note

IKEA e i nomi dei prodotti IKEA sono marchi di Inter IKEA Systems B.V.: questo progetto non è affiliato né approvato da IKEA. I mobili sono rappresentazioni semplificate con le misure di ingombro.

Sikkens e Color Concept sono marchi di AkzoNobel: questo progetto non è affiliato né approvato da AkzoNobel.

## Licenza

[MIT](LICENSE) © 2026 Procolo Carannante
