# AGENTS.md

Guia per a qualsevol agent de codi (Claude, Copilot, Cursor...) i per a l'equip que treballi en aquest repo.

## Context

- Hackató **Bits x La Marató 2026**, repte **"Demà millor"**.
- Objectiu: app per ajudar persones amb **esclerosi múltiple (EM)**.
- Format: **web app instal·lable (PWA)** que funcioni a tots els dispositius.
- El jurat valora **tecnologia** (dificultat, enginy, efecte wow) i **resolució del repte** (utilitat real).
- Prioritat absoluta: **ha d'entrar pels ulls**. UI polida, animacions suaus, res que sembli una plantilla.

## Usuaris i restriccions de disseny

Les persones amb EM poden tenir, de forma variable:

- **Fatiga** → poques accions per tasca, res de formularis llargs; registrar el dia en < 30 s.
- **Problemes de visió** (neuritis òptica, visió doble) → text gran, alt contrast, mode fosc, no dependre només del color.
- **Tremolor / poca destresa** → objectius tàctils grans (≥ 48 px), sense gestos precisos, opció de veu.
- **Boira cognitiva** → llenguatge senzill, una cosa per pantalla, sempre clar on ets.
- **Sensibilitat a la calor** (fenomen d'Uhthoff) → rellevant per a funcionalitats de context/clima.

Accessibilitat mínima: WCAG 2.2 AA, suport a `prefers-reduced-motion`, `prefers-color-scheme` i zoom fins a 200 %.

## Idioma

- UI en **català** per defecte (preparada per a castellà/anglès si dona temps).
- Codi, noms de variables i commits en anglès; comentaris en català o anglès.

## El repte (proposat per l'Hospital del Mar)

Crear una solució digital que ajudi les persones amb EM (i potencialment altres malalties neurodegeneratives com l'ELA) a **anticipar com es trobaran**, **entendre els factors** que influeixen en els seus símptomes i **fer visible el cost real** que assumeixen. No substitueix el diagnòstic: reforça l'autoconeixement, l'autonomia i la presa de decisions compartida, i genera evidència per a la recerca.

Requisits tècnics del repte (cal complir-los tots):

1. **Registre àgil i accessible**: símptomes, fatiga, son, estrès i activitat física en **< 30 s**, amb **gamificació** per afavorir l'adherència.
2. **Dades ambientals automàtiques**: temperatura, humitat, pressió atmosfèrica i **variacions brusques de temperatura**.
3. **Predicció personalitzada i interpretable**: aprèn patrons individuals, estima el risc de símptomes i **mostra els factors que hi contribueixen**.
4. **Mòdul de cost ocult**: despeses associades a la malaltia, **dates de sol·licitud i resolució dels ajuts** i **càlcul del cost assumit abans de rebre'ls**.
5. **Privacitat i ús responsable**: **consentiment explícit i granular**, protecció de dades de salut i disseny orientat a la recerca.

Es pot desenvolupar amb **dades sintètiques calibrades amb la literatura**, i explorar Floodlight Open i dades meteorològiques històriques.

## Funcionalitats de l'app

| Funcionalitat | Requisit del repte |
|---|---|
| Registre ràpid d'episodis i check-in diari (3 tocs, icones, ratxes i fites) | 1 |
| Meteo automàtica (actual, previsió i històric) amb detecció de canvis bruscos | 2 |
| Dades de rellotge intel·ligent (pols, son, passos): **simulades** per a la demo, preparades per connectar-ne un de real | 2, 3 |
| Predicció de les pròximes hores i de l'endemà, amb els factors que hi contribueixen | 3 |
| Costos de la malaltia + seguiment d'ajuts i beques (sol·licitud, resolució, cost avançat) | 4 |
| Guia d'ajuts i beques | 4 |
| Informe visual per al metge (atacs dels últims mesos + predicció), exportable | Salut |
| Enllaç per compartir l'estat de les pròximes hores amb amics i família | Salut |
| Opcions d'accessibilitat | 1 |
| Consentiment granular i exportació anònima per a recerca | 5 |

## Predicció

- Ara **no fem servir IA generativa**. Comencem amb un model **interpretable** (contribució de cada factor visible) entrenat amb dades sintètiques i amb l'historial de la persona.
- Ha d'estar darrere d'una **interfície `Predictor`** perquè el model que entrenarà l'equip més endavant el pugui substituir sense tocar la UI.
- Cal un **generador de dades sintètiques** calibrat amb la literatura (Uhthoff/calor, son, estrès, cicle de brots) per a la demo i per entrenar.

## Decisions

Registre de decisions preses (afegiu-ne a mesura que es decideixin).

| # | Decisió | Estat |
|---|---------|-------|
| 1 | Web app instal·lable (PWA), mobile-first | ✅ Decidit |
| 2 | Funcionalitats principals (vegeu la taula de dalt) | ✅ Decidit |
| 3 | Sense IA generativa; model interpretable substituïble | ✅ Decidit |
| 4 | Rellotge intel·ligent simulat per a la demo | ✅ Decidit |
| 5 | Equip de 3-4 persones, ~24 h | ✅ Decidit |
| 6 | Stack frontend | ⏳ Pendent |
| 7 | Persistència / backend / enllaç per compartir | ⏳ Pendent |
| 8 | Sistema de disseny (colors, tipografia) | ⏳ Pendent |
| 9 | Desplegament | ⏳ Pendent |

## Normes de treball

- Commits petits i descriptius. `main` sempre ha de funcionar (és el que es presenta).
- Cap dada sensible real al repo. Dades de demo inventades.
- Les dades de salut són privades: per defecte es guarden al dispositiu.
- Abans d'acabar una tasca de UI, comprovar-la en mòbil (≈ 390 px) i escriptori.
