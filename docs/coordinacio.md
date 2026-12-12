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
