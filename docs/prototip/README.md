# Prototip de la UI (font de veritat visual)

Aquests fitxers són el prototip dissenyat al llenç de disseny. **L'app ha de quedar igual.**

- `vistes.html`: **referència principal** de totes les pantalles i de l'estil comú (Pronòstic que es compacta en baixar, detall de factor, Setmana, menú +, Diari en calendari, fitxa del dia amb despeses, Compartir, vista de l'amic i Ajustos). Obre-la al navegador; té prioritat sobre `Pronostic.dc.html` quan no coincideixin.
- `Pronostic.dc.html`: pantalla principal (Avui, Demà, Setmana, botó + obert). Format `.dc.html`: HTML amb estils en línia i una classe `Component` amb la lògica (`renderVals()` calcula tot el que es pinta).
- `IconaClariana.dc.html`: primeres variants de la icona (descartades). La icona final és `public/favicon.svg`.

Com llegir-lo per implementar-lo a React:

- Els estils en línia són els valors exactes: mides, radis, colors i espais. Passeu-los als tokens de Tailwind de `src/index.css` (vegeu [../disseny.md](../disseny.md)).
- `{{nom}}` és un valor que calcula `renderVals()`. `<sc-for>` és un `.map()` i `<sc-if>` és un condicional.
- Les icones són camins SVG en línia. A l'app feu servir les icones de `lucide-react` definides a `src/core/catalog.ts`.
- Les dades del prototip (corbes, textos) són d'exemple. A l'app surten del model (`usePrediction`) i de la meteo.

No es pot obrir directament al navegador: necessita l'editor del llenç. És per llegir-lo.
