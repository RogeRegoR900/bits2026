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

## Decisions

Registre de decisions preses (afegiu-ne a mesura que es decideixin).

| # | Decisió | Estat |
|---|---------|-------|
| 1 | Web app instal·lable (PWA), mobile-first | ✅ Decidit |
| 2 | Funcionalitats principals | ⏳ Pendent |
| 3 | Stack frontend | ⏳ Pendent |
| 4 | Persistència / backend | ⏳ Pendent |
| 5 | Ús d'IA i on s'executa | ⏳ Pendent |
| 6 | Sistema de disseny (colors, tipografia) | ⏳ Pendent |
| 7 | Desplegament | ⏳ Pendent |

## Normes de treball

- Commits petits i descriptius. `main` sempre ha de funcionar (és el que es presenta).
- Cap dada sensible real al repo. Dades de demo inventades.
- Les dades de salut són privades: per defecte es guarden al dispositiu.
- Abans d'acabar una tasca de UI, comprovar-la en mòbil (≈ 390 px) i escriptori.
