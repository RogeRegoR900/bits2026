# Disseny de Clariana

Decisions de disseny preses amb l'equip. **Qualsevol pantalla nova les ha de seguir.**
Prototip al llenç de disseny de Claude (privat del Roger; demaneu-li accés si cal).

## Revisió del 12 de desembre (mana sobre tota la resta)

Comentaris de l'usuari sobre [prototip/vistes.html](prototip/vistes.html). On aquesta secció contradigui el document o els prototips, **mana aquesta**.

### Principis
- **El text és l'enemic.** Si cal text, és que el dibuix no s'entén prou. Fora frases que no aporten res a la persona (exemple de què NO fer: «Millor dia: divendres. Matí més suau, sense canvis bruscos»). Cada element ha de servir per decidir alguna cosa. Res d'aspecte «slop».
- **Icones a tot arreu** (o gairebé): ajuden molt. Si no n'hi ha cap de clara, se n'inventa una. Dues accions diferents **mai** poden tenir icones semblants.
- **La frase de consell no és imprescindible.** Pot desaparèixer si l'espai serveix per a una altra cosa.
- **Colors**: es queden de moment (potser se'n traurà algun).
- **Formes**: arrodonides, com ara.

### Lletra
- **Fora Fredoka**: massa amigable, poc professional per a una app de salut. **Per defecte, la lletra del sistema**, i a Ajustos se'n pot triar una altra: Atkinson Hyperlegible Next (baixa visió), Lexend o OpenDyslexic. Títols en 700, números amb `font-variant-numeric: tabular-nums`.
- **Mida del text ajustable a Ajustos amb un selector de tres: Petita · Mitjana · Gran** (per exemple 0,9 · 1 · 1,2 de la mida base). Totes les vistes s'han de revisar en les tres mides.

### Pronòstic
- **Data**: no cal si és Avui o Demà (ja ho diu el selector). Només es mostra quan s'obre un altre dia (per exemple des de la Setmana).
- **Gràfic molt fàcil de llegir i interpretar**: les variables (temperatura, canvis bruscos, son…) **normalitzades** i dibuixades sobre el gràfic de manera que es vegi **com afecten** la corba d'energia. Cada capa es pot **activar i desactivar**, **també la mateixa predicció**, per poder veure cada cosa neta.
- **Número de benestar actual**: en algun lloc ben visible, un número amb l'estat d'ara (per exemple «7,2» sobre 10).
- En baixar: es manté la capçalera compacta (M2) i la llista «Què m'afecta ara» amb números dins la barra (N2).

### Decisions del Pronòstic (12 de desembre, ja validades)
Referència visual: [prototip/pronostic-punts.html](prototip/pronostic-punts.html) (variant «P1 + registres», la que surt per defecte).
- **Capçalera**: a dalt la barra amb ajustos, selector **Avui · Demà · Setmana** i compartir; **a sota, el número de benestar** gran. El número canvia amb el selector (a Demà és la previsió de demà).
- **Número de benestar**: **sobre 100, enter, sense «/100» ni «%»**, dins d'un **semicercle** que s'omple fins al valor (una C sobre 10 també agradava; es tria 100). Color del número i de l'arc segons l'estat: verd ≥ 65, groc 40–64, vermell < 40.
- **Corba neutra** (gris verdós fosc, `#3E5C4B`), no verda: el color del gràfic queda per a les icones dels factors, la franja suau del millor moment i l'arc del número.
- **Punts al gràfic**: fins a l'hora actual, **punts petits amb les dades mesurades** (rellotge); des d'ara, **previsió en línia discontínua amb la banda de marge**. Dona credibilitat: es veu què és dada i què és previsió.
- **Fora** els 3 cercles grans de factors (ja surten com a icones sobre el gràfic) i la frase de consell.
- En baixar: llista «Què m'afecta ara» (N2) amb icones als pols.

### Més decisions (12 de desembre)
- **Diari, en tocar un dia**: la **línia del dia amb registres i despeses** al seu moment (D2 + costos), i al peu el que ha costat el dia i quant espera un ajut. Referència: pantalla 6 de [prototip/vistes.html](prototip/vistes.html).
- **Registres i factors no es confonen**: al gràfic, el que has anotat (episodis) són **quadrats arrodonits** i els factors, **rodons**. La capa Registres porta el llapis d'«Anota».
- **Capes del gràfic**: **qualsevol element del gràfic s'ha de poder activar i desactivar**: previsió (línia i marge), els teus registres (punts del rellotge), temperatura, dia/nit, millor moment i icones de factors. Totes en un sol full de capes (botó a la cantonada del gràfic), amb icona per a cada una. Per defecte actives: previsió, registres, icones i millor moment; temperatura desactivada.
- **Compartir** (full del botó de dalt a la dreta), tot amb valors per defecte perquè n'hi hagi prou amb un toc:
  - **Vista prèvia a dalt**, sempre de la mateixa alçada: nom de l'enllaç com a títol (buit si no n'hi ha), full de calendari amb el mes i els **dies que es veuen** («12», «12–13», «12–18»), número, corba amb les causes a sobre i dues dades, cadascuna en una línia: **Què veu** i **Fins**.
  - **El dia a dia**: qui l'obre veu el dia que és en aquell moment (avui, avui i demà, o la setmana). La durada és **un sol selector − i +**, d'1 hora a 12 mesos o sense fi, que canvia d'unitat tot sol (per defecte 24 h).
  - **Un dia concret**: **calendari del mes** (només es poden tocar els 14 dies amb previsió, amb el seu color), sempre el mateix dia; **caduca quan s'acaba el dia**, no es pregunta fins quan.
  - En canviar entre les dues maneres **el full i el botó no es mouen**: les opcions ocupen el mateix lloc.
  - **Només l'estat · Amb les causes** i el **nom**, cadascun a tota l'amplada.
  - **Nou · Actius** a dalt del full: els actius s'editen o es treuen. Canviar el nom no demana res més; canviar la vista genera un enllaç que cal tornar a enviar.
  - **Nom i gènere**: el nom de qui comparteix (opcional) es posa a la Benvinguda o a Ajustos → Perfil. No sabem el gènere de ningú: el nom va sol, sense frase ni article («Marta», no «Com està la Marta»), i els textos eviten adjectius i pronoms amb gènere.
  - **Consentiment**: tocar «Comparteix» ja és el permís explícit. No hi ha pregunta abans ni interruptor «Amics i família» a Ajustos (decisió de Roger, 12/12); els enllaços es controlen a la pestanya Actius.
  - **Límit**: sense servidor, l'enllaç porta 14 dies de previsió, no s'actualitza i no es pot revocar a qui ja el té. La pestanya Actius avisa que treure'l no el revoca; el límit de 14 dies no surt al full (decisió de Roger).
  - L'**informe del metge ja no s'obre des d'aquí**, sinó des del Diari (la pàgina és `/informe`).

### Decisions delegades a Claude (12 de desembre)
L'usuari ha dit que confia en aquestes propostes; si alguna no convenç en veure-la feta, es canvia.
- **Setmana, dies passats**: apagats i ratllats; **en tocar-los s'obre la fitxa del Diari** d'aquell dia (línia del dia amb despeses).
- **Ajustos en pestanyes**, cadascuna amb icona (vegeu «Ajustos, benvinguda i avisos»).
- **Mode fosc**: interruptor a Ajustos → Accés → Veure i tocar. **Per defecte, clar**; no segueix l'aspecte del mòbil. Els tokens són a `src/index.css`; l'informe del metge surt sempre en clar.
- **Benvinguda**: vegeu «Ajustos, benvinguda i avisos».

- **Ajust de Roger (12/12, nit)**: fora la franja del **millor moment**; les **capes no van en un full**, sinó com a botons amb icona i nom **sempre visibles** sota el gràfic (Previsió, Registres, Factors, Temperatura); l'**àrea sota la corba es pinta de verd**; fora l'etiqueta «+4° en 3 h»; a «Què m'afecta ara» cada fila porta el **nom del factor**.
- **Ajust de Roger (12/12, migdia)**: fora el **dia/nit** i les escales **«Et convé»** (queda només «Què m'afecta»). La **temperatura es dibuixa per sobre** de la corba. **Botons de capes** sota el gràfic **en una sola línia, tots de la mateixa amplada i amb la mateixa mida de lletra** (la que fa cabre «Temperatura»; icona a sobre, nom a sota), i en 2 × 2 amb text gran o mòbil estret: Previsió, Registres, Factors i Temperatura; la temperatura, activada per defecte. Les icones dels factors surten **totes alhora**. Els **episodis** registrats aquell dia surten a la línia del temps a la seva hora (capa Registres); si coincideixen, dos s'apilen i amb tres o més surt el primer i una bola «+N» que obre la llista. **«Què m'afecta» segueix l'hora triada** al gràfic: calor, fred i humitat es recalculen amb el temps d'aquella hora. Fora **Planifica demà**; el + només té **Com estic, Episodi i Despesa** (els ajuts es demanen des de Costos).
- **Setmana**: sota les barres, **resum de la setmana** en targetes: dies registrats, son mitjà (amb la diferència respecte la setmana anterior), episodis, despesa i el millor dia.

### Setmana
- La vista de barres agrada. **Fora** la targeta de millor/pitjor dia i la frase de consell: no aporten res.

### Compartir
- No es tria entre «amic» i «metge». **Compartir és compartir una vista**, amb opcions de **privadesa**:
  - què es comparteix: **només l'estat** del dia o **també les causes** (factors);
  - **durant quin interval** de temps es comparteix (en directe mentre duri).
- L'**informe per al metge** és una cosa a part, més tècnica i amb més dades:
  - els **pesos del model** (què afecta aquest pacient);
  - la **diferència entre el model estàndard (població) i aquest pacient** (la comparació «tu i la majoria», P2);
  - un **gràfic dels mesos passats** (com ha anat) i un **pronòstic dels mesos vinents**.

### Ajustos, benvinguda i avisos (fet el 12 de desembre)
- **Benvinguda** (`src/features/welcome/`), 3 pantalles animades i saltables. Surt només la primera vegada (`prefs.onboarded`); qui ja té registres no la veu, i tampoc l'amic que obre un enllaç compartit.
  1. Icona, «Clariana», tres targetes (Com estaràs · Què t'afecta · Què et costa) i la promesa «Al teu mòbil, xifrat». Botons **Comença** i **Prova un perfil demo** (Marta, Jordi, Núria i Laia, la demo completa, com a targetes grans; en tocar-ne una es generen tres anys de dades i s'entra a l'app).
  2. **El teu nom** (opcional) i **«Què del clima t’afecta?»** (desplegable, el mateix que a Ajustos): calor · fred · calor i fred · canvis bruscos · humitat · no m’afecta (per defecte), que ajusta els pesos inicials del model (`prior.ts`).
  3. **On vius?**: cerca de ciutat (geocodificació d'Open-Meteo) o ubicació del mòbil arrodonida a 2 decimals; **rellotge** (Apple Health, Health Connect, Garmin, Fitbit; simulat); permís de meteo activat per defecte. La recerca es decideix a Ajustos.
- **Ajustos**: 4 pestanyes amb icona i nom (control segmentat), en aquest ordre: **Perfil** (el teu nom, què et va pitjor, quins avisos vols i hores de silenci) · **Dades** (PIN, permisos amb historial, exportar per a recerca, esborrar-ho tot) · **Accés** (mida del text, lletra, contrast alt, botons grans, menys animacions, veu) · **App** (instal·lar, actualitzar, QR, tornar a la benvinguda, ciutat i rellotge, permís de notificacions i prova, perfils demo). L'URL recorda la pestanya (`/ajustos?tab=dades`).
- **Veu** (desactivada per defecte, `src/core/speech/`): llegir la pantalla amb la veu del dispositiu i respondre el «Com estàs?» parlant. Només surt si el navegador ho permet. Si no pot entendre la veu dins del dispositiu, l'àudio passa pel servei de veu del navegador, i Ajustos ho avisa.
- Interruptors de debò (no caselles), i les mateixes peces per triar a la Benvinguda i a Ajustos (`welcome/pickers.tsx`).
- **Botons grans**: fa créixer un 16 % totes les mides de Tailwind (`--spacing`).
- **Avisos**: matí (millor moment), calor o canvi brusc d'aquí a 2 h, demà pot costar (benestar < 40), vespre «Com ha anat el dia?», ratxa i terminis dels ajuts. Cada un amb interruptor, exemple de com es veurà i «Prova-la» (avís real del sistema amb la icona de l'app). Hores de silenci (per defecte de 22 a 8 h). Com a molt un avís de cada tipus al dia.
- **Limitació honesta**: els avisos els programa l'app mateixa (`src/core/notify/scheduler.ts`, cada minut) i només arriben **mentre l'app és oberta o en segon pla**. Perquè arribin amb l'app tancada cal **Web Push amb un servidor** que els enviï a l'hora (feina futura; el servidor no necessitaria dades de salut si l'app li passa només l'hora i el text genèric).

### Tutorial (refet el 12 de desembre: s'aprèn fent)
- En acabar la Benvinguda (també amb un perfil demo) es pregunta «Vols aprendre com funciona?»: **Sí** o **Ara no**. Es torna a veure a **Ajustos → App → Tutorial**.
- Ha de servir igual per a una persona de 75 anys i una de 16: **una sola instrucció per pantalla**, es fa amb el dit, i en fer-ho surt «Molt bé!» amb què vol dir. Una anella marca què cal tocar. Mai no obliga: **Salta** i × sempre hi són.
- En fer l'exercici (o amb **Explica-m'ho**) surt **Què més has de saber**: el detall de la funció, una idea per línia amb icona.
- Orientació: cada apartat diu **On és** (amb un mòbil en petit que ho marca) i **Quan** es fa servir. El primer pas és el **mapa** dels cinc botons i l'últim del bàsic, **què fer cada dia**.
- **El bàsic** (10 passos): el mapa, mida del text, el número, el gràfic, les icones, la targeta del dia, Com estic, Episodi, Diari i Cada dia. Després, una graella amb **la resta** (Setmana, Què m'afecta, Capes, Gràfic gran, Despesa, Costos, Informe, Compartir, Avisos, Ajustos, Privadesa), en qualsevol ordre.
- **Escolta-ho**: llegeix el pas amb la veu del dispositiu, encara que la veu no estigui activada a Ajustos.
- Els exercicis (`src/features/tutorial/practice.tsx`) són de mostra: no llegeixen ni desen dades de salut. Només la mida del text i els interruptors d'Ajustos canvien l'app de debò. Si canvia una funció, s'ha d'actualitzar el seu exercici.

## Nom i to

- L'app es diu **Clariana**: un clar entre els arbres, on entra la llum. Calma, i mirar endavant.
- To **friendly**: proper, tranquil, mai alarmista. Frases curtes, en "tu".
- **Com menys text, millor.** Primer figures, formes i colors; el text només per confirmar.

## Colors

Verd com a color principal, perquè es relaciona amb la salut i la calma.

| Token | Hex | Ús |
|---|---|---|
| `bg` | `#F3F7F2` | Fons de l'app |
| `surface` | `#FFFFFF` | Targetes |
| `ink` | `#14301F` | Text principal |
| `muted` | `#4F6B5A` | Text secundari (contrast ≥ 4.5:1 sobre `bg`) |
| `primary` | `#2F7A4F` | Botó +, pestanya activa, corba d'energia |
| `primary-soft` | `#D5EEDC` | Àrea sota la corba, fons suaus |

### Colors d'estat dels factors (semàfor)

Cada factor del pronòstic es pinta **segons el seu estat**, no segons la mida:

| Estat | Color | Fons | Exemple |
|---|---|---|---|
| **Bé / t'ajuda** | verd `#1F7A45` | `#D5EEDC` | Has dormit bé |
| **Compte** | groc `#8A6100` | `#FCEFC4` | L'estrès és alt |
| **Perill** | vermell `#B3261E` | `#FADBD8` | Calor forta o canvi brusc de temperatura |

Accessibilitat (molta gent no distingeix el vermell del verd):
- El color **mai va sol**: sempre hi ha una icona del factor i una etiqueta curta.
- Els tres colors tenen lluminositats diferents, de manera que es distingeixen també en gris.

## Tipografia

- **Lletra del sistema** per defecte, a títols i text. A Ajustos → Accés es pot canviar per **Atkinson Hyperlegible Next**, **Lexend** o **OpenDyslexic** (aquesta al 90 %, perquè és molt més ampla).
- Cap text s'ha de tallar amb cap lletra ni mida: les xifres i etiquetes curtes fan servir `Fit` (`src/ui/kit.tsx`) i la resta passa a la línia següent.
- Text mínim de 15 px. Res de text en majúscules llarg.

## Formes

- **Tot arrodonit**: targetes de 24 a 28 px de radi, botons en forma de pastilla, cercles.
- Botons i zones tàctils de **44 px com a mínim**, i 48 px o més si es pot (tremolor).
- Ombres molt suaus i cap degradat.

## Navegació

- **Barra inferior amb només dues pestanyes**: **Pronòstic** (esquerra) i **Diari** (dreta).
- Al centre, un **botó + gran** (verd, 72 px) **dins la barra i sobresortint-ne** 24 px, amb **«Afegeix»** a sota, alineat amb els noms de les pestanyes («Tanca» quan és obert).
- En prémer el +, s'obre un **menú en semicercle** amb aquestes opcions: **Com estic** (check-in), **Episodi** i **Despesa**. Els ajuts es demanen des de Costos. El + gira i es converteix en ×.
- **A dalt a l'esquerra**: configuració; si ja hi ets, el mateix botó (marcat en fosc) en surt i torna on eres. **A dalt a la dreta**: compartir, **només al Pronòstic**. El full s'obre amb els dies que s'estan mirant: Avui → «Avui», Demà → «Demà», Setmana → «La setmana» amb «7 dies».

## Totes les vistes (versió vigent)

Referència: [prototip/vistes.html](prototip/vistes.html). Quan contradigui seccions anteriors, mana aquesta.

- **Pronòstic, part de dalt neta**: selector Avui · Demà · Setmana i la data. El **millor moment** és una franja verda dins el gràfic (ja no és una pastilla) i les **capes** s'obren amb un botó a la cantonada del gràfic.
- **En baixar** (variant M2): la capçalera queda fixa i compacta, amb la data petita i una minicorba amb «Ara: energia alta». A sota apareixen, separats per una línia amb nom: **Què m'afecta ara** (tots els factors, números dins la barra, N2) i **Et convé**.
- **Detall d'un factor**: full que puja des de baix, amb el número, «Per què?» i «Què pots fer».
- **Setmana**: barres amb bigoti i color, dies passats ratllats, i a sota el millor dia i el més difícil.
- **Diari** (fet; a la capçalera, selector **Diari · Costos**): calendari del mes amb cada dia pintat segons com va anar (verd, groc, vermell; mateix criteri que l'etiqueta del model). El color no va sol: **el cercle s'omple segons l'energia** (ple, 2/3, 1/3). Punt per als episodis, avui amb anella, fletxes o lliscar per canviar de mes. Dues xifres: **dies seguits** i **despeses** del mes (porta a `/costos`). A sota, el botó **Informe per al metge** (targetes i PDF, `/informe`). L'**encert** de la previsió només surt a l'Informe. Ajuts i cost avançat viuen a `/costos`.
- **Un dia** (`/diari?dia=AAAA-MM-DD`, també des de la Setmana): pastilla de com va anar, sis fitxes amb icona (son, fatiga, estrès, activitat o passos, màxima/mínima, despeses), la línia del dia amb registres, episodis amb durada i despeses (marca «Ajut» si l'espera un ajut pendent), i al peu «ha costat» i «pendent d'ajut». Dies futurs: previsió, temperatura, plans i despeses recurrents previstes. Fletxes o lliscar per anar al dia anterior o següent; tocar un registre mostra «Esborra».
- **Com estic** (fet): una sola pantalla amb valors ja posats (son del rellotge si n'hi ha, i si no l'últim registre): hores dormides amb + i −, fatiga de l’1 al 10 en dues files de 5, «En quin estat estàs?» en 3 opcions (Calma, Normal, Estrès) i minuts d'activitat (0, 15, 30, 60, 90+). Un toc a «Desa» si tot quadra. En desar: foc, ratxa i fites de 3, 7 i 30 dies; es tanca sola als 3 s, excepte si hi ha una fita. Un dia passat s'anota i es corregeix amb el mateix full, en passat.
- **Paraules i escala**: els dies són **bon dia · dia regular · dia difícil** a tot arreu. La fatiga es tradueix a benestar amb una sola escala (`fatigueScore`): verd fins a 4, groc 5 i 6, vermell des de 7.
- **Compartir**: full del botó de dalt a la dreta (vegeu «Més decisions»): vista prèvia, què es veu, quins dies, fins quan, nom opcional, enllaços actius amb «Atura», QR.
- **Estil comú**: cada pantalla segueix l'ordre títol → peça principal → com a molt tres destacats → una frase de consell → detall en baixar.

## Pantalla principal: Pronòstic

És el que surt només obrir l'app. Referència exacta: [prototip/Pronostic.dc.html](prototip/Pronostic.dc.html).
**Tot ha de cabre en una sola pantalla de mòbil, sense desplaçar-se cap avall.**

1. **Selector a dalt**: **Avui · Demà · Setmana** (control segmentat).
2. **Data** com a títol ("Dijous, 11 de desembre") i, a la mateixa línia, la pastilla del **millor moment** ("Millor: 9 – 13 h").
3. **Capes** just a sota, **abans del gràfic**: 4 pastilles de la mateixa mida en una graella. Són Dia/nit (activada per defecte), Temperatura, Canvis bruscos i Marge d'incertesa.
4. **Gràfic d'energia per hores** (per defecte, de 6 a 24 h):
   - Corba verda amb l'àrea a sota.
   - **Ara**: línia vertical fosca, un punt sobre la corba i una etiqueta amb l'hora ("Ara · 11:30"). Ha de destacar.
   - **Hores**: números ben llegibles (14 px, en negreta) amb **línies verticals discontínues** a cada marca (cada 3 h; cada hora quan s'amplia).
   - **Dia/nit**: franges blavoses de nit, amb una **vora difuminada** a la sortida i la posta del sol, i una **icona de sol o lluna** de fons, suau, a cada zona.
   - **Temperatura** i **Canvis bruscos**: dades **normalitzades** a l'alçada del gràfic i dibuixades **per sobre** de la corba, semitransparents. La temperatura és una línia blava amb la màxima i la mínima. Els canvis bruscos són barres taronges amb una etiqueta ("−7° en 3 h").
   - **Icones dels factors** sobre la corba, a l'hora on actuen. En tocar-les s'obre el detall.
   - El gràfic petit ensenya d'entrada **12 h** i **s'amplia o es redueix amb dos dits** (de 4 h al dia sencer); fora d'aquesta vista, una icona discreta hi torna. Una altra icona discreta a dalt a la dreta obre el **dia sencer a pantalla completa**, en horitzontal. Un mateix tipus d'episodi **no es repeteix en 10 minuts**: tornar-lo a registrar actualitza l'anterior (intensitat i nota). **Un dit al gràfic mira l'hora** (toc o arrossegar); **a la fila d'hores de sota, mou el dia**.
5. **"Et convé"**: tres escales amb una bola que indica on et convé estar: **Fred – Calor**, **Estrès – Calma**, **Activitat – Repòs**.
6. **Factors**: tres cercles amb icona i color d'estat. **En tocar-ne un**, la seva targeta **"Per què?" / "Què pots fer:"** ocupa el lloc de "Et convé" (així no cal desplaçar-se).
7. **Recomanació de prevenció**: una frase a la part de baix.

Vista **Setmana**: títol amb el rang de dates, 7 càpsules que s'omplen segons l'energia del dia i la icona del factor principal a sobre. **En tocar un dia s'obre aquell dia per hores.**

**Incertesa** (decidit, proves a l'artefacte «Clariana · proves d'incertesa»):
- Gràfic per hores: **banda només on cal** (variant B). La franja al voltant de la corba només apareix als trams on la incertesa és gran, amb més opacitat com més incert.
- Setmana: **barres verticals amb bigoti i color d'estat**. La barra arriba al valor probable i es pinta verda, groga o vermella segons el dia; un bigoti fosc marca el mínim i el màxim. Els **dies passats** es veuen **apagats amb ratlles en diagonal** (com mostrar-ne el resultat real encara està per decidir).

**«Què m'afecta ara»** (pesos oberts, variant C1): mostra l'efecte de **cada factor en aquest moment** (pes × valor actual), no el pes general. Al mig, la icona del factor; a l'esquerra, en verd, el que t'ajuda, amb el nom del pol positiu a la punta («Dormir bé») i un número **positiu** («+0,9»); a la dreta, en vermell, el que et pesa («Calor», «−1,2»). El número són punts d'energia sobre 10. Ordenat pel que més compta ara, i a sota el total. A Pronòstic, sota els 3 cercles de factors hi ha una **línia divisòria**; en lliscar cap avall apareix la llista completa de «Què m'afecta ara» (és l'única part de la pantalla que demana desplaçar-se). El text dels pols va sempre a les puntes (verd a l'esquerra, vermell a la dreta); la posició dels números està en proves (N1–N3).

**Enllaç per a amics** (`/compartit`): mostra **el mateix gràfic i el mateix número** del Pronòstic, només dels **dies compartits** (pastilles Avui · Demà · dies de la setmana), amb la marca d'**ara** que es mou sola. Els factors només hi surten si s'han compartit les causes (icones al gràfic i llista amb «li va bé» / «compte» / «li pesa»). A sota, **Preguntes freqüents** per a la família: què és, per què hi ha dies pitjors, brot o pseudobrot, com es llegeix el gràfic, com ajudar i què no dir.
- Sense servidor: l'estat (corbes, confiança i factors) va dins del fragment `#` de l'URL, amb un identificador i la caducitat. «Aturar» treu l'enllaç de la llista local; qui ja el té el veu fins que caduca (ho diu una línia al full). «Fins que l'aturi» porta la previsió de 7 dies.

**Informe per al metge** (`/informe`, «Desa en PDF» amb el diàleg d'imprimir, A4): resum del període (6 mesos), avís de brots i símptomes de més de 24 h, mals dies per setmana (26 observades + 12 previstes; després de la previsió meteo, clima de l'any passat), resum mensual, pesos del model **pacient contra majoria** (punt contra anella), desencadenants principals i cost ocult (avançat esperant ajuts i esperes).


La comparació **tu i la majoria** (punt de la població contra punt personal) es reserva per a l'**informe del metge**.

Idees aprovades per a més endavant: percentatge d'encert de la previsió com a gamificació; enllaç per a amics que segueix en temps real l'estat durant el període que la persona triï; notificació al vespre si demà ve un dia difícil, com a opció a Ajustos.

Capes descartades: **Humitat** (no hi ha evidència que afecti prou) i **Plans** (no coneixem l'agenda de la persona).

## Textos

- **Han d'entendre'ls tothom**: infants, adults i gent gran. Frases curtes i paraules comunes, sense deixar de ser precisos ("els canvis bruscos de temperatura poden augmentar el cansament").
- **Genèrics**: no sabem els hàbits de la persona. **No recomanem activitats concretes** (fer la compra, quedar amb algú...). Recomanem **quan** estarà millor ("Fes les activitats que costen més esforç abans de les 13 h").
- L'única excepció és l'activitat física, que sí que registrem.
- **Res d'emojis**, ni a la UI ni al codi ni als documents. Les icones són de `lucide-react`.
- To seriós i proper: ni alarmista ni infantil.

## Icona

Un sol amb 12 raigs que es van **carregant**: comencen en verd menta a dalt i, en sentit horari, s'intensifiquen cap al groc del sol. Uneix tres idees: el sol (demà, la predicció), la càrrega d'energia i la feina de cada dia per estar millor.

| Element | Color |
|---|---|
| Fons | `#F3F7F2` (`bg`, el fons de l'app) |
| Raigs | degradat `#5FB884` → `#ADD683` → `#FFB347` |
| Sol | `#FFB347` (groc càlid) |

- Fons **`bg`** de l'app: la icona i la pantalla d'arrencada de la PWA són del mateix color. És el fons clar on el sol té més contrast (1,65:1), perquè és el més lluminós.
- Sol **càlid** (cap al taronja) per separar-lo per to dels raigs groc-verdosos.
- Els fons verds mitjans no serveixen: tenen la mateixa llum que el sol i els raigs (contrast ≈ 1:1). Els fons bons són als extrems: molt clars o prou foscos (eucaliptus `#477A6E`, 2,8:1), i el fosc es va trobar massa pesat.
- Contrapartida: sobre fons de mòbil blancs la vora de la icona és subtil; sobre fons foscos destaca molt.
- Formes arrodonides (raigs amb puntes rodones), sense contorns ni ombres.
- Font: `public/favicon.svg`. PNG: `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` (dibuix reduït al 84 % per a la zona segura) i `apple-touch-icon.png` (180 px, sense transparència).

## Pendent

- [x] Icona de l'app: vegeu la secció **Icona**.
- [x] Pantalla Diari
- [x] Check-in en < 30 s
- [ ] Fluxos del menú + (episodi, pla)

## Llenguatge comú (12/12, migdia)

Decisió de Roger: res de peces fetes a mida per a cada pantalla. Tot surt de `src/ui/kit.tsx` i dels tokens de `src/index.css`.

- **Text** (en rem, segueix la mida triada a Ajustos): `micro` 13 (eixos dels gràfics) · `caption` 15 (text secundari) · `body` 17 · `title` 20 (títols de secció) · `headline` 28 (xifres, títols de full) · `display` 48.
- **Radis**: `rounded-full` per a botons, xips i icones · `rounded-card` (24 px) per a targetes · `rounded-inner` (16 px) per a peces dins d'una targeta.
- **Icones**: 16 dins de text, 22 per defecte, 28 destacades. Bombolla d'icona sempre de 48 px.
- **Tocs**: 48 px; acció principal, 56 px.
- **Cada cosa al seu lloc**: les files fan 64 px amb el control a la dreta; les targetes de xifra (`StatTile`) tenen alçada fixa, la xifra i una línia de nom, i el que sobra (una diferència, una fletxa) va a la cantonada. El text massa llarg es retalla, no fa créixer la peça.
- **Títol de secció**: `SECTION_TITLE`, el mateix a tot arreu.
- **Gràfic del Pronòstic**: un dit tria una hora i es pot arrossegar; el número de dalt passa a ser el d'aquella hora, amb «a les 17:30 ×» a sota per tornar a ara. Dos dits amplien; la fila d'hores mou el dia. El dia sencer també es veu a pantalla completa.

## Informe com a carrusel (12/12)

Decisió de Roger: l'informe no és un document professional llarg, sinó **7 targetes visuals en format 4:5** que es llisquen de costat, com un carrusel d'Instagram: portada (dies bons i setmanes en quadrats), mes a mes, què em fa mal (×N de dies difícils), jo i la majoria, episodis (avís de més de 24 h), què ve (setmanes previstes) i el cost avançat. Cada targeta es comparteix com a imatge (`html-to-image`, i `navigator.share` amb el fitxer o descàrrega); la impressora les desa totes en PDF, una per pàgina.

Altres ajustos del 12/12: el gràfic mostra el passat com una línia de punts i el futur només com la franja del marge; la Setmana es llisca cap a la setmana que ve (no cap al passat) i no mostra cap número de mitjana; a Compartir, «Avui · Demà · La setmana» i «24 h · 7 dies · Fins que l'aturi · Personalitzat».

### El PDF de l'informe és un document (12/12, tarda)

El carrusel es queda **a la pantalla** (i per compartir targetes com a imatge), però **«Desa en PDF» no imprimeix les targetes**: imprimeix un document A4 seguit (`src/features/report/PrintReport.tsx` i `print.css`). Ordre: resum en frases planes i avís de més de 24 h, gràfic de setmanes viscudes i previstes, mes a mes, com són els dies durs, situacions que hi coincideixen, jo i la majoria, episodis, cost i ajuts, i línies per apuntar dubtes per a la consulta.

Abans de fer el PDF **s'han de triar les dates** (des del / fins al, o 1, 3 o 6 mesos; res triat per defecte). El document només porta dades d'aquell període, també els pesos del model i el cost; la previsió només hi surt si el període arriba fins avui.
