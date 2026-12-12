# Coordinació entre sessions

Diverses sessions (persones i agents) treballen a la mateixa carpeta i tot va a `main`.
Aquest és l'**únic** document de coordinació: s'actualitza, no s'hi afegeixen fitxers nous.

## Normes

- A cada commit, afegiu els fitxers **un per un** (res de `git add -A` ni `commit -a`).
- `git pull --rebase` abans de cada `push`. Push a `main` = producció: que el build passi.
- Documentació en pocs fitxers: `AGENTS.md` (índex i estat), `docs/disseny.md` (UI), `docs/model.md` (model), `docs/repte.md` (repte i xifres), aquest (qui fa què). Si una cosa queda superada, es reescriu.

## Qui fa què (nit del 12 al 13 de desembre)

**Sessió de nit (Claude, terminal de Roger)** toca:

| Àrea | Fitxers principals |
|---|---|
| Lletra única (Atkinson) i mida de text de 3 opcions | `src/index.css`, `src/core/prefs/` |
| Registre ràpid (+): check-in, episodi, despesa, cura | `src/app/RadialMenu.tsx`, `src/features/checkin/`, `src/features/costs/` |
| Cost ocult: despeses, ajuts i beques, guardiola, catàleg d'ajuts, «Tu i la resta», `/panell` | `src/core/costs/`, `src/features/costs/`, `src/features/panel/` |
| Benvinguda i desbloqueig local | `src/features/welcome/` |
| Xifratge de la base de dades i consentiments | `src/core/db/`, `src/core/crypto/` |
| Perfils demo amb meteo real | `src/core/synthetic/` |
| Model: calor/fred separats, hores de llum, primers freds | `src/core/predictor/`, `docs/model.md` |
| Pronòstic segons la revisió del 12/12 | `src/features/today/` |
| Diari (calendari, dia passat/futur) | `src/features/checkin/`, `src/features/diary/` |
| Compartir (vista amb privadesa + FAQ per a l'amic) i informe del metge | `src/features/share/`, `src/features/report/` |
| Ajustos en pestanyes i notificacions | `src/features/settings/`, `src/core/notify/` |

**Sessió de disseny («Hackathon Demà millor esclerosi múltiple»)**: decisions de UI a `docs/disseny.md` i prototips a `docs/prototip/`. Si decideix alguna cosa que afecti una pantalla de la llista, que ho escrigui a `docs/disseny.md` i la sessió de nit ho aplicarà.

Si algú altre (p. ex. l'Adrià) vol agafar una àrea, que l'apunti aquí abans de començar.

## Registre de la nit

Es va omplint a mesura que s'acaba cada bloc.

### Sessió de nit (terminal de Roger), fins a les 4:00

- Lletra única Atkinson, mida de text S/M/L, tokens de mode fosc i alt contrast (`src/index.css`, `src/core/prefs/prefs.ts`).
- **Model**: calor i fred separats, primers freds, hores de llum, pesos inicials segons sensibilitat, i tot darrere de `src/core/predictor/index.ts` (vegeu docs/model.md).
- **Xifratge**: dades de salut i econòmiques xifrades a IndexedDB (XSalsa20-Poly1305 amb `tweetnacl`, middleware de Dexie a `src/core/crypto/`), PIN opcional (PBKDF2) i porta d'entrada (`src/app/Gate.tsx`). Registre de consentiments (`db.consentLog`).
- **Cost ocult** (`/costos`): despesa en un pas (9 categories amb icona, teclat numèric, recurrent, cura familiar en euros, feina perduda amb el sou propi), ajuts i beques amb dates i documents, catàleg d'ajuts amb enllaç al tràmit oficial, guardiola animada, línia del temps amb 60/180/261 dies, «Tu i la resta» i aportació anònima.
- **Panell per a entitats** (`/panell`): comunitat simulada de 500 persones, esperes, cost avançat i CSV.
- **Perfils demo** amb meteo real d'Open-Meteo (Marta, Jordi, Núria).
- **Pronòstic** segons les decisions validades: número de benestar, corba neutra, punts del rellotge, previsió amb marge, full de capes, detall de factor, «Què m'afecta ara», setmana de dilluns a diumenge amb dies passats ratllats.

### Sessions al núvol llançades a les 3:10 (treballen a `main`)

| Sessió | Àrea |
|---|---|
| 1 | Benvinguda (3 pantalles), Ajustos en 5 pestanyes (Avisos a part), notificacions |
| 2 | Full de Compartir amb privadesa i enllaços actius, pàgina de l'amic amb FAQ, informe del metge |
| 3 | Diari (calendari, fitxa d'un dia passat, línia d'un dia futur), check-in en < 30 s amb gamificació |

**Sessió 3, fet:**

- **Diari** (`src/features/diary/`, substitueix `checkin/CheckinPage.tsx`): calendari del mes amb el cercle omplert segons el dia, punt d'episodi, xifres de ratxa, encert de la previsió (fora de mostra, últims 60 dies) i despeses del mes; vista d'un dia a `/diari?dia=` amb fitxes, línia del dia i cost. **Com estic** (`checkin/CheckinForm.tsx`): una pantalla amb valors per defecte i celebració amb fites 3/7/30 (`core/gamification.ts`). Revisat a 390 px i escriptori, clar i fosc, mides S/M/L.

**Sessió 1, fet:**

- **Benvinguda, Ajustos i avisos** (Claude): benvinguda de 3 pantalles amb perfils demo (`src/features/welcome/`), Ajustos en 5 pestanyes amb interruptors (`src/features/settings/`), avisos amb «Prova-la» i rellotge intern (`src/core/notify/`), `src/ui/Switch.tsx`. Tocs fora de l'àrea: `src/main.tsx` (WelcomeGate i avisos dins de Gate), `vite.config.ts` + `public/notify-sw.js` (en tocar un avís s'obre l'app), una regla a `src/index.css` (botons grans). Pendent: Web Push amb l'app tancada (cal servidor).

**Sessió 2, fet:**

- **Compartir i informe** (`src/features/share/`, `src/core/share/`, `src/features/report/`): el botó de dalt a la dreta obre un full amb valors per defecte (només l'estat · avui · fins a mitjanit), vista prèvia en directe i nom opcional. En crear-lo surten tres opcions (Comparteix · Codi QR · Copia); als actius, cadena per tornar-lo a compartir i llapis per editar-lo, i «Atura» és dins de l'edició i el revoca de debò: el Worker guarda l'id aturat (`/api/revoke` amb la clau secreta, l'id és el seu hash) i `/compartit` ho comprova. Un dia concret es pot triar fins a 3 mesos (més enllà de 14 dies, sense meteo). L'enllaç (format v2, lz-string al `#`) porta corbes, caducitat i id. La pàgina `/compartit` reutilitza `EnergyChart` i el número (ara a `src/ui/Gauge.tsx`, també el fa servir `TodayPage`) i afegeix les preguntes freqüents per a EM i ELA. L'informe del metge és nou i imprimible. Pendent: `/compartit` passa per `Gate` (main.tsx); si l'amic té PIN propi a l'app, el demanarà.
