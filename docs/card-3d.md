# SP 3D Card per Home Assistant (prova 0.1)

La casa di SP 3D Planner in 3D dentro Home Assistant: si gira, si zooma e si tocca. Legge direttamente il progetto salvato dal planner (`.sp3d.json`): entità, posizioni e azioni al tocco sono quelle già impostate lì.

## 1. Prova senza toccare Home Assistant

Apri `prova.html` con un doppio clic sul computer, premi **Apri il mio progetto** e scegli il tuo file `.sp3d.json`. Le luci e i sensori sono finti. In basso a sinistra c'è il contatore dei fotogrammi: si aggiorna mentre giri la casa.

## 2. Copia i file in Home Assistant

1. Nel planner salva il progetto su PC e chiamalo `casa.sp3d.json`.
2. Mettilo nella cartella `sp-3d-card`, accanto a `sp-3d-card.js`.
3. Collega la condivisione `config` nel Finder, poi dal Terminale (con la cartella in Download):

```
xattr -cr ~/Downloads/sp-3d-card
cp -R -X ~/Downloads/sp-3d-card /Volumes/config/www/
```

La cartella `floorplan` che usi adesso non viene toccata.

> I file in `www` si aprono senza password da chiunque raggiunga Home Assistant e ne conosca l'indirizzo. Vale anche per il progetto della casa, come già per le immagini di ha-floorplan.

## 3. Misura la fluidità sul Fire

Sul Fire apri `http://<indirizzo-HA>:8123/local/sp-3d-card/prova.html`, meglio se dentro SP HA Kiosk. Gira la casa per qualche secondo e leggi gli **fps**: sopra 30 è fluida, tra 20 e 30 è usabile.

## 4. Aggiungi la card

1. **Impostazioni → Dashboard → ⋮ → Risorse → + Aggiungi risorsa**: `/local/sp-3d-card/sp-3d-card.js?v=1`, tipo **Modulo JavaScript**.
2. Crea una vista di tipo **Pannello (1 card)** in una dashboard di prova.
3. **+ Aggiungi card → Manuale** e incolla:

```yaml
type: custom:sp-3d-card
file: /local/sp-3d-card/casa.sp3d.json
aspetto: giorno_notte
ritorno: 60
fps: true
```

Quando aggiorni `sp-3d-card.js`, cambia `?v=1` in `?v=2` nella risorsa. Quando cambi la casa basta ricopiare `casa.sp3d.json` e ricaricare la pagina.

## Gesti

| Gesto | Cosa fa |
|---|---|
| Trascina con un dito | gira la casa |
| Due dita | zoom e spostamento |
| Tocca una stanza | ci vola dentro |
| Tocca di nuovo la stanza, oppure tienila premuta dalla casa | accende o spegne tutte le sue luci |
| Tocca un simbolo, una porta o una finestra collegata | l'azione scelta nel planner |
| Tieni premuto un simbolo | info e storico |
| Pulsante in alto a destra | muri bassi / alti |

## Opzioni

| Opzione | Valori | Se manca |
|---|---|---|
| `file` | indirizzo del progetto | obbligatoria |
| `muri` | `bassi`, `alti` | `bassi` |
| `aspetto` | `chiara`, `giorno_notte` (segue `sun.sun`) | `chiara` |
| `angolo` | rotazione iniziale in gradi | 25 |
| `inclinazione` | gradi sopra l'orizzonte (88 = dall'alto) | 52 |
| `ritorno` | secondi senza tocchi prima di tornare alla vista iniziale, 0 = mai | 60 |
| `risoluzione` | da 0.5 a 2: più bassa è più veloce | 1.5 |
| `mobili` | `true`, `false` | `true` |
| `nomi` | nomi delle stanze | `true` |
| `altezza` | es. `600px` | riempie il pannello, altrimenti 480px |
| `sfondo` | colore CSS | quello del tema |
| `fps` | contatore dei fotogrammi | `false` |

## Se il Fire è lento

Prova nell'ordine: `risoluzione: 1`, poi `risoluzione: 0.75`, poi `mobili: false`.

## Per sviluppatori

Codice in `src/ha3d/`. `npm run build:card` crea `public/ha/sp-3d-card.js` e `public/ha/prova.html`.
