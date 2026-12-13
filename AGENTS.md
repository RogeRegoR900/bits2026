# AGENTS.md

Guia per a qualsevol agent de codi (Claude, Copilot, Cursor...) i per a l'equip que treballi en aquest repo.

## Context

- Hackató **Bits x La Marató 2026**, repte **"Demà millor"**.
- Objectiu: app per ajudar persones amb **esclerosi múltiple (EM)**.
- Format: **web app instal·lable (PWA)** que funcioni a tots els dispositius.
- El jurat valora **tecnologia** (dificultat, enginy, efecte wow) i **resolució del repte** (utilitat real).
- Prioritat absoluta: **ha d'entrar pels ulls**. UI polida, animacions suaus, res que sembli una plantilla.
- **Abans de tocar cap pantalla, llegiu [docs/disseny.md](docs/disseny.md)**: nom, colors, navegació i pantalla principal.
- **Abans de tocar el model, llegiu [docs/model.md](docs/model.md)**: símptomes, factors amb la seva evidència i icones (`src/core/catalog.ts`).

## Usuaris i restriccions de disseny

Les persones amb EM poden tenir, de forma variable:

- **Fatiga** → poques accions per tasca, res de formularis llargs; registrar el dia en < 30 s.
- **Problemes de visió** (neuritis òptica, visió doble) → text gran, alt contrast, mode fosc, no dependre només del color.
- **Tremolor / poca destresa** → objectius tàctils grans (≥ 48 px), sense gestos precisos, opció de veu.
- **Boira cognitiva** → llenguatge senzill, una cosa per pantalla, sempre clar on ets.
- **Sensibilitat a la calor** (fenomen d'Uhthoff) → rellevant per a funcionalitats de context/clima.

Accessibilitat mínima: WCAG 2.2 AA, suport a `prefers-reduced-motion`, `prefers-color-scheme`. Al mòbil **no hi ha zoom** de pantalla (ni pessic ni doble toc): el text es fa gran a Ajustos → Pantalla.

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

### Notes clau de la presentació (vegeu [docs/repte.md](docs/repte.md))

- **El model prediu pseudobrots i mals dies de fatiga, no brots reals.** Si els símptomes duren més de 24 h, l'app ha d'avisar que pot ser un brot i derivar a l'equip clínic.
- Cal afegir **primers freds** als factors. Les **hores de llum** les demana la presentació, però les hem descartades per falta d'evidència (docs/model.md).
- Privacitat: s'hi demana **xifratge de les dades**.
- La xifra estrella del cost ocult és el **cost assumit de la pròpia butxaca abans que arribi l'ajut**, que es pot agregar per a polítiques públiques.
- L'organització dona un **dataset sintètic**: quan el tinguem, el fem servir per entrenar els pesos poblacionals.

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

## Arquitectura

Web estàtica i instal·lable (PWA). **Les dades de salut no surten del dispositiu**: només surt el que la persona decideix compartir.

```
PWA (Chrome → "Instal·la l'aplicació")
 ├─ UI: React + Tailwind + Motion
 ├─ Dades: Dexie (IndexedDB), tot local
 ├─ Fonts: Open-Meteo (previsió + històric) · rellotge simulat · pacient sintètic
 ├─ Predictor: regressió logística de pesos oberts (personalitzada al dispositiu)
 └─ Compartir: estat dins del fragment (#) de l'URL → cap servidor el veu
Worker (worker/index.ts): només /api/*, la llista d'enllaços aturats (Durable Object, sense dades de salut)
Desplegament: Cloudflare Workers (static assets) via GitHub Actions
```

**Stack**: Vite + React 19 + TypeScript + Tailwind v4 + Motion + vite-plugin-pwa + Dexie + Recharts + React Router.

### Estructura

```
src/
  app/            layout i navegació
  features/       una carpeta per pantalla: today, checkin, prediction, costs, report, share, settings, tutorial
  core/
    db/           esquema Dexie i tipus
    predictor/    contracte Predictor, model logístic, features, pesos poblacionals (JSON)
    sources/      meteo (Open-Meteo), contracte de rellotge
    synthetic/    generador del pacient demo
    share/        codificació de l'enllaç per compartir
  ui/             components del sistema de disseny
scripts/          utilitats (check-model)
```

### Predicció (pesos oberts)

- Contracte a `src/core/predictor/types.ts`. Qualsevol model futur (p. ex. ONNX amb `onnxruntime-web`) l'ha d'implementar.
- Model actual: **regressió logística** sobre variables estandarditzades. Els pesos poblacionals són a `population-weights.json`, públics i llegibles.
- **Personalització** al dispositiu: descens de gradient amb regularització L2 cap als pesos poblacionals. Amb pocs dies s'assembla a la població; amb molts, aprèn la persona.
- **Explicació** exacta: impacte d'un factor = pes × valor estandarditzat. Es mostra a l'usuari i a l'informe del metge.
- Etiqueta: "mal dia" = fatiga ≥ 7 o episodi d'intensitat ≥ 3. Els dies dins d'un brot no s'usen per entrenar.
- `npm run check-model` genera el pacient demo i comprova que el model en recupera els pesos reals (calor ≈ 1,1, son ≈ −0,7).

### Publicar

- **Push a `main`** → producció. **Push a qualsevol altra branca** → URL de prova pròpia (surt al resum de l'execució a la pestanya Actions).
- Ho fa `.github/workflows/desplega.yml` amb el secret `CLOUDFLARE_API_TOKEN` del repo. **Mai credencials dins del repo.**
- Configuració a `wrangler.jsonc` (SPA: les rutes desconegudes serveixen `index.html`).

### Provar-ho

- `npm run dev` → també accessible des del mòbil a la mateixa wifi (`server.host`).
- Ajustos → **Perfils demo**: 3 anys de dades sintètiques amb meteo real en un toc (Jordi, Marta, Núria i Laia; vegeu `src/core/synthetic/profiles.ts`). `npx tsx scripts/demo-day.ts [perfil] [HH:MM]` diu com es veurà el dia; `npx tsx scripts/demo-weather.ts` actualitza la còpia de la meteo (cal el dia abans de presentar).
- Ajustos → codi QR per obrir l'app al mòbil.

## Decisions

| # | Decisió | Estat |
|---|---------|-------|
| 1 | Web app instal·lable (PWA), mobile-first, des de Chrome | Decidit |
| 2 | Funcionalitats: vegeu la taula de dalt | Decidit |
| 3 | Sense IA generativa; model interpretable de pesos oberts, substituïble | Decidit |
| 4 | Rellotge intel·ligent simulat per a la demo | Decidit |
| 5 | Equip de 3-4 persones, ~24 h | Decidit |
| 6 | Vite + React + TS + Tailwind + Motion + Dexie + lucide-react | Decidit |
| 7 | Dades al dispositiu; compartir amb l'estat dins de l'URL | Decidit |
| 8 | Disseny: [docs/disseny.md](docs/disseny.md) i [docs/prototip/](docs/prototip/) | Decidit |
| 9 | Publicació: Cloudflare Workers via GitHub Actions a `clariana.aularibit.cat` | Decidit (falta el token) |
| 10 | Nom de l'app: **Clariana** | Decidit |
| 11 | Dades demo amb un toc a Ajustos | Decidit |
| 12 | Model: base d'evidència a [docs/model.md](docs/model.md) | En curs |
| 13 | Res d'emojis a la UI, al codi ni als documents | Decidit |
| 14 | Fatiga de l'**1 al 10** (sense 0), en dues files de 5 | Decidit |
| 15 | Botons d'opcions d'un mateix grup **de la mateixa amplada i mida de lletra** (p. ex. capes Previsió · Registres · Factors · Clima); si no hi caben, 2 × 2. Pestanyes d'Ajustos: iguals; si no hi caben, files de tres amb la darrera centrada | Decidit |
| 16 | Aspecte **clar per defecte**, sense opció «Sistema»; el mode fosc és un interruptor a Accessibilitat | Decidit |
| 17 | «Quin clima t'afecta?» és un **desplegable de resposta múltiple** (benvinguda i Ajustos): calor, fred, canvis bruscos i humitat es combinen (quadrats); «No m'afecta» (per defecte) i «No ho sé» van sols (rodones) | Decidit |
| 18 | Abans de canviar una pantalla que Roger ha validat, preguntar-li: no desfer decisions d'aquesta taula | Decidit |
| 19 | Gràfic del Pronòstic: el petit ensenya d'entrada **12 h** (avui, 5 enrere i 7 endavant); **demà i els altres dies, el dia sencer**. **Un dit al gràfic mira l'hora** (toc o arrossegar); **a la fila d'hores de sota, mou el dia** (arrossegant o amb les **dues fletxes de les puntes**, 3 h per toc); **dos dits amplien o redueixen** (de 4 h al dia sencer). Una icona discreta a dalt a la dreta obre el **dia sencer a pantalla completa**, en horitzontal (gira sol), amb l'arc gran a dalt al mig; a l'esquerra, l'**estat d'ara o de l'hora triada** (cara, títol, el factor que més hi pesa i l'avís d'episodi), que en tocar-lo obre el detall; a sota del número, «ara» o l'hora triada, com a la vista normal; a la dreta, les quatre capes en una fila (botó rodó i el nom a sota) i, a la punta, la creu de tancar. El millor moment i els avisos van a la franja de dalt del gràfic. La capçalera i les hores de sota creixen amb la pantalla; les fitxes s'hi obren a dins, grans i també en horitzontal. Fins ara, la vora del verd és de **punts** (com has estat); des d'ara, la **franja** (el que es preveu). Es veuen també els graus de la punta dreta. Cap icona tapa la franja ni una altra icona i els tipus no es barregen. **Registres** (episodis i «Com estic») a la franja de dalt; l'etiqueta de l'hora (la d'ara i la triada amb el dit) va just a sota, sense tapar-los, per damunt de tot i sempre centrada a la seva línia, encara que surti per la vora. **Factors personals**: dins, a l'hora en què més es noten (son al llevar-se, estrès i cansament a la tarda...) i a prop de la franja de previsió. **Clima** (capa Clima): línia de temperatura amb els factors del temps petits, en blau, damunt de la línia i a la seva hora; la mínima i la màxima del que es veu surten sempre, al lloc lliure més proper. Les del mateix tipus que es trepitgen fan una bola (la que més pesa) amb «+N», les que hi ha amagades a sota | Decidit |
| 19b | **Gràfic, reorganitzat (12/12, nit)**: substitueix la part de les icones de la #19. **Fila de dalt = els esdeveniments**: episodis (vermell), **avís d'episodi** (groc, amb la franja groga al fons) i **millor moment** (verd, amb la franja verda al fons, només si aquelles hores són bones; en un mal dia no surt). Sota el gràfic, **una sola targeta de diagnòstic** del dia: estat, avís, millor moment i què fer; en tocar-la, el perquè de tot. **Dins**: la corba, el **«Com estic» sobre la corba**, al seu valor, i els **factors del clima petits i en blau damunt de la línia de temperatura**, a la seva hora (capa Clima). **Factors personals** (son, estrès o ànim, cansament): **tocant la corba** a l'hora en què més es noten, per sobre o per sota segons hi hagi lloc, perquè s'entengui per què puja o baixa. Els factors que expliquen l'avís es posen **dins de la franja groga**. En tocar l'avís, s'obre un full amb el que pesa cada factor i, a sota de cadascun, què fer-hi. Només surten esdeveniments que passen (res de «Temps estable» o «Estabilitat») | Decidit |
| 20 | Tocar un «Com estic» o un episodi obre la seva fitxa per editar-lo (no en crea un de nou). Símptomes registrats alhora són un sol episodi: una icona amb «+N» (els altres símptomes) i, a «Què m'afecta», hi surten tots | Decidit |
| 19 | Ajustos en 5 pestanyes: **Perfil** (nom, cognoms, clima) · **Pantalla** (text, lletra —sistema per defecte—, mode fosc i l'apartat Accessibilitat) · **Avisos** (un sol interruptor que demana el permís del mòbil; si es diu que no, es queda apagat) · **Privadesa** (ubicació del mòbil o ciutat, PIN, permisos, exportar i esborrar) · **App** (instal·lar, compartir amb QR, tutorial, rellotge, demo). L'app és només per a EM: sense selector de malaltia | Decidit |

## Normes de treball

- Commits petits i descriptius. `main` sempre ha de funcionar (és el que es presenta).
- Cap dada sensible real al repo. Dades de demo inventades.
- Les dades de salut són privades: per defecte es guarden al dispositiu.
- Abans d'acabar una tasca de UI, comprovar-la en mòbil (≈ 390 px) i escriptori.
