# Model de pesos oberts: evidència i proposta

Base per preparar el model que prediu els mals dies i els pseudobrots. Cada pes inicial ha de tenir una font o dir clarament que no en té.
Icones i textos de cada símptoma i factor: [`src/core/catalog.ts`](../src/core/catalog.ts) (icones de [Lucide](https://lucide.dev)).

> Fonts: resums de PubMed/Europe PMC i la presentació del repte. Els PMID permeten trobar cada article. Hi ha xifres que vénen d'estudis petits, i s'indica.

## Què predim (i què no)

- **Sí**: mals dies de fatiga i **pseudobrots** (fenomen d'Uhthoff). Són temporals, cedeixen quan el cos es refreda i es poden anticipar amb l'entorn.
- **No**: brots reals (més de 24 h, lesió nova). L'app avisa i deriva a l'equip clínic.

## Símptomes més freqüents

| # | Símptoma | Icona | Xifra | Font |
|---|---|---|---|---|
| 1 | **Fatiga** | `Tired` (pròpia, `src/core/icons.ts`) | 56,5 % té fatiga moderada o greu. És el símptoma que més empitjora amb la temperatura (70,2 %). | TONiC, N=6.356, PMID 41825388 · Registre suís, N=760, PMID 42501584 |
| 2 | **Debilitat muscular** | `BicepsFlexed` | 48,7 % dels sensibles a la temperatura l'empitjoren | Registre suís, PMID 42501584 |
| 3 | **Caminar i equilibri** | `Footprints` | 38,6 % l'empitjoren amb la temperatura | Registre suís, PMID 42501584 |
| 4 | **Boira mental** (concentració) | `Brain` | La fatiga per temperatura afecta la concentració; la funció cognitiva s'associa a més fatiga | Enquesta N=757, PMID 35963205 · TONiC |
| 5 | **Visió** | `EyeOff` | Símptoma clàssic de l'Uhthoff: una pujada de 0,6 °C de temperatura interna ja l'empitjora | Experimental, n=13, PMID 40500533 |
| 6 | **Dolor i rigidesa** (espasticitat) | `Bandage` | Associat a més fatiga | TONiC |
| 7 | **Formigueig** | `Hand` | Freqüent, però **no tenim xifra** de les fonts consultades | Pendent |
| 8 | **Ànim / ansietat** | `Frown` | 23,1 % amb ansietat, molt associada a la fatiga | N=260, PMID 39174771 |

## Factors (variables del model)

| Factor | Icona | Evidència | Què en sabem |
|---|---|---|---|
| **Calor** | `ThermometerSun` | Alta | Entre el 60 % i el 80 % tenen Uhthoff (Davis 2018, PMID 30459034). El 58 % és sensible només a la calor i el 29 % a la calor i al fred (PMID 35963205). Una revisió sistemàtica troba efecte en 16 de 24 estudis (PMID 40359743). |
| **Fred** | `Snowflake` | Mitjana | El 13 % és sensible només al fred, i el 29 % al fred i a la calor (PMID 35963205). La presentació hi inclou els "primers freds". |
| **Canvi brusc de temperatura** | `ArrowDownUp` | Mitjana | Els dies calorosos i els freds són els desencadenants principals (PMID 35963205), i la presentació en destaca els canvis bruscos. |
| **Humitat** | `Droplets` | Baixa | Surt a la presentació; no tenim efecte quantificat. |
| **Pressió** | `Gauge` | Baixa | Surt a la presentació; no tenim efecte quantificat. |
| **Hores de llum** | `Sunset` | Baixa | Surt a la presentació; no tenim efecte quantificat. |
| **Son** | `Moon` | Mitjana | El son no reparador s'associa a més fatiga (TONiC). |
| **Estrès** | `Stressed` (pròpia, `src/core/icons.ts`) | Baixa | Més contratemps diaris durant les exacerbacions (n=61, PMID 10335516). |
| **Activitat física** | `PersonStanding` | Mitjana | Més activitat i més pols s'associen a la fatiga percebuda al llarg del dia (n=51, wearable, PMID 38362266). |
| **Pols en repòs** | `HeartPulse` | Mitjana | Mateix estudi de wearables: el pols i l'activitat simpàtica s'associen a la fatiga. |
| **Cansament acumulat** | `Hourglass` | Alta | La fatiga és persistent: el 28,9 % té fatiga greu continuada (TONiC). |
| **Brot recent** | `CalendarClock` | Mitjana | Context clínic; no es prediu, però condiciona els dies posteriors. |
| **Febre o infecció** | `Thermometer` | Mitjana | Puja la temperatura interna (mecanisme de l'Uhthoff). **Falta una font concreta.** |

### Un avís que el model ha de respectar

Un estudi amb dades de rellotge (85 persones amb EM i 255 controls, 12.317 dies) **no troba** que la calor ambiental regional redueixi l'activitat diària més en l'EM que en la resta (PMID 43151335). La presentació ja avisa que la temperatura ambient només és un indicador aproximat de la corporal.

**Conclusió**: a nivell de població l'efecte és feble i variable, i **la sensibilitat canvia molt d'una persona a una altra** (només calor 58 %, calor i fred 29 %, només fred 13 %). Per això el model ha de ser **personal** i aprendre els pesos de cada persona. És just el que fa el nostre model: parteix dels pesos de la població i s'ajusta a cada persona.

## Recomanacions de prevenció (amb font quan n'hi ha)

- **Calor**: dutxes fredes (les fa servir el 48,7 % de qui es refreda), ventiladors (46,1 %), draps freds (33,8 %) (PMID 42501584); aire condicionat i roba adequada (PMID 35963205); prerefredament (Davis 2018).
- **Fred**: més capes de roba (PMID 35963205).
- **Ull**: beure aigua freda redueix la sensació de calor però **no** els símptomes en un estudi petit (n=13, PMID 40186657). No ho prometem com a solució.

## Proposta de canvis al model

1. **Separar calor i fred** en dues variables, en lloc d'una sola temperatura. Hi ha persones sensibles a una, a l'altra o a les dues.
2. ~~Afegir les hores de llum~~: provades i descartades (vegeu «Base de coneixement i regles»).
3. **Un cap per símptoma**: una regressió logística per a fatiga, debilitat, marxa, visió i boira mental, amb les mateixes variables. La UI mostra la icona del símptoma amb més risc i els seus factors.
4. **Pesos inicials segons l'evidència**: alta, pes inicial gran; baixa, pes petit i que el decideixin les dades de la persona.
5. **Pregunta inicial**: "La calor o el fred t'afecten?" (calor / fred / tots dos / no ho sé). Ajusta els pesos inicials amb les proporcions 58/29/13.
6. **Confirmació al vespre**: "Com ha anat el dia?" (un toc). Dona etiquetes al model, fa que la gent continuï registrant (gamificació) i permet mesurar quantes vegades encerta.

## Com està fet ara (12/12) i com canviar-lo

Tot el model viu a `src/core/predictor/` i la UI només hi entra per **`src/core/predictor/index.ts`**. Es pot treballar el model en paral·lel sense tocar cap pantalla.

| Fitxer | Què fa |
|---|---|
| `types.ts` | Llista de variables (`FEATURES`) i contracte `Predictor`. |
| `features.ts` | Calcula les variables d'un dia a partir de meteo, rellotge i registres. |
| `population-weights.json` | Pesos poblacionals, mitjanes i desviacions (pesos oberts). |
| `prior.ts` | Ajusta els pesos inicials segons «Què del clima t’afecta?» (calor / fred / calor i fred / canvis bruscos / humitat / no m’afecta). |
| `logistic.ts` | Regressió logística personalitzada (L2 cap als pesos poblacionals); els dies recents pesen més. |
| `similar.ts` | Dies semblants: corregeix el risc amb el que et va passar en dies com aquest. |
| `pattern.ts` | El teu patró d'episodis: si després d'un en sol venir un altre el mateix dia. |
| `nowcast.ts` | Ajust d'avui amb el que ja ha passat: episodis, risc que es repeteixin i «Com estic». |
| `energy.ts` | Del risc del dia a la corba d'energia per hores, el benestar sobre 100 i els punts de cada factor. |
| `index.ts` | Entrada única: `createModel(sensitivity)` i la resta d'utilitats. |

**Variables actuals** (les d'esdeveniment només compten quan passen, `scale.ts`): calor (`tempMax`, per sobre de 20 °C), fred (`coldMin` = graus per sota de 12 °C a la mínima), primers freds (`firstCold` = baixada respecte la mitjana de les 2 setmanes anteriors), canvi brusc (`tempDelta24h`), humitat, baixada de pressió, son, estrès o ànim, activitat, fatiga dels 3 dies anteriors, dies des del brot, pols en repòs i febre (regla).

El **son** és el de la nit anterior (registre del mateix dia; si falta, 7 h). L'**estrès** i l'**activitat** són els de l'últim registre **anterior** al dia: els del mateix dia no se saben quan es fa la previsió. Per això el que s'anota avui compta a partir de la previsió de demà.

**Canviar el model** (p. ex. un ONNX entrenat amb el dataset de l'organització): implementeu `Predictor` de `types.ts` i torneu-lo a `createModel` d'`index.ts`. Si canvieu variables, actualitzeu `FEATURES`, `labels.ts`, `population-weights.json` i el mapa de textos de `src/features/today/forecast.ts` (`explainFactor`).

**Comprovar-lo**: `npm run check-model [llavors] [dies]` genera els quatre perfils demo (Marta: calor; Jordi: fred, primers freds i canvis bruscos; Núria: EM avançada, cansament acumulat; Laia: tot el clima, son i estrès) i mostra la mitjana i la desviació dels pesos personals al costat dels reals. **No us fieu d'una sola llavor**: amb el pes del recent, un any compta com uns 85 dies i un pes pot variar ±0,2. Resultat del 12/12 amb 10 llavors: Marta calor 1,02 (real 1,1), son −0,56 (−0,7); Jordi fred 0,72 (0,8), primers freds 0,73 (0,7), canvi brusc 0,66 (0,6); Núria fatiga acumulada 0,67 (0,9). Amb 3000 dies i sense regularització els pesos convergeixen als reals.

**Benestar sobre 100** (`energy.ts`): `0,2 + 0,68 · (1 − risc)` + ritme del dia (millor al matí, baixada cap a les 16 h) − calor per sobre de 27 °C. Punts d'un factor = −impacte × risc·(1−risc) × 100.

## El dia per hores (13/12)

El model prediu el risc del **dia**; la corba el reparteix per hores amb els mateixos pesos oberts (`hourShift` a `energy.ts`):

- **Temps de cada hora**: la calor, el fred i la humitat es tornen a calcular amb el valor d'aquella hora. Una glaçada a les 8 h i 12 °C a les 16 h fan un matí dolent i una tarda bona per a qui és sensible al fred.
- **Quan es nota cada factor personal** (`PERSONAL_PEAK`): el son curt i el pols, al matí (9 h); l'activitat, al migdia; l'estrès o l'ànim, a la tarda (16 h); el cansament acumulat, al vespre (17 h). Pesen més a prop de la seva hora, i la mitjana de 9 a 21 h no canvia.
- Els **punts** de «Què m'afecta» són exactes: l'energia que hi hauria sense aquell factor, a aquella hora.
- Els pesos de les variables d'esdeveniment del clima (calor, fred, humitat...) no poden ser negatius a l'entrenament: un pes negatiu només voldria dir que s'han confós amb una altra variable de la mateixa estació.

Perfils demo (`src/core/synthetic/profiles.ts`): tres anys de dades amb meteo real i un guió per al dia d'avui. Jordi (EM secundària progressiva, Vic, fred): matí glaçat, tarda bona. Marta (EM remitent-recurrent, Barcelona, estrès): bon matí, tarda difícil. Núria (EM primària progressiva, Girona, humitat i son): només el migdia és bo. `npx tsx scripts/demo-day.ts [perfil] [HH:MM]` imprimeix la corba de cada un.

## Base de coneixement i regles (12/12, vespre)

El model és un sistema basat en coneixement que aprèn: els pesos inicials són la base de coneixement (cada un amb la seva font a `population-weights.json` → `sources`) i la regressió els ajusta a cada persona.

- **Calor amb llindar** (`scale.ts`): l'Uhthoff és un llindar, no una recta. Abans un dia fresc restava risc («bona temperatura») i l'hivern sortia massa bo per a qui només és sensible a la calor; ara la calor no compta per sota de 20 °C, i el fred ja té les seves variables.
- **Estrès o ànim**: el registre pregunta «Calma · Normal · Estrès o ànim baix». És la variable amb més evidència per a la fatiga en el paper EM2 (Berrigan 2016, N=949: depressió → fatiga β=0,45, ansietat → fatiga β=0,18). Pes inicial 0,4 → 0,5.
- **Febre o infecció**: botó al full d'episodi (+ → Episodi). Compta avui i demà amb un pes fix d'1,2 (gairebé triplica les odds). És una regla: els dies amb febre no s'usen per entrenar, així que el pes no es mou.
- **Més de 24 h**: `LongSymptomAlert` avisa que pot ser un brot i deriva a l'equip clínic (ja existia).
- **Papers EM1-EM3 (Neurology)**: EM1 parla del diagnòstic diferencial i no ens serveix. EM3 (comorbiditats → +0,18 EDSS per malaltia, en anys) és progressió a llarg termini, no el dia a dia. Tots comparen persones entre si, no dies de la mateixa persona: donen el signe i l'ordre, no pesos diaris.
- **Datasets**: BRAINTEASER (723 persones amb EM) és per visita i amb contaminació, i Floodlight ja no és accessible. No n'hi ha cap de diari; seguim amb el sintètic.
- **Hores de llum: fora del model.** Les demana la presentació, però cap estudi en quantifica l'efecte en la fatiga diària i a l'hivern es confon amb el fred. Decisió de Roger (12/12): no les fem servir.
- **Només esdeveniments** (`scale.ts`): calor, fred, primers freds, canvi brusc, humitat, baixada de pressió, pols alt i brot recent només compten quan passen (z tallat a 0). Que no faci fred no «ajuda»: no surt. El son, l'estrès o ànim, l'activitat i la fatiga sí que poden sumar o restar.
- **Text de l'estat** (`stateText` a `forecast.ts`): el títol (`dayTitle`) compara matí, tarda i vespre i en diu la causa («Bon matí, vigila a la tarda per l'estrès»); si tot el dia és igual, «Bon dia · Dia fluix · Dia difícil». No canvia amb l'hora, només quan s'anota alguna cosa. A sota, la frase del factor que més pesa i, curt, el de l'altre costat.
- **Avís d'episodi** (`alert.ts`): si la probabilitat d'episodi del dia (`episodeChance`) arriba al 20 %, es marquen les 3 hores seguides de menys energia (9-21 h, avui només les que queden). Hi compta el temps de cada hora respecte del dia, perquè la corba només porta la calor: a qui li afecta el fred, l'avís li cau al matí. Franja groga al gràfic i targeta «Compte de 8 a 11 h» amb el factor i el consell.
- **Límit honest**: el pacient sintètic es genera amb la mateixa forma de model, així que `check-model` prova que el model *aprèn*, no que l'estructura sigui la real.

## Adaptar-se al que acaba de passar (12/12, tarda)

El model logístic dona la previsió del dia **abans** de saber com t'ha anat. A sobre hi ha tres capes, totes interpretables (cada una surt com una fila amb punts a «Què m'afecta»):

1. **El recent pesa més** (`logistic.ts`). Cada dia d'entrenament pesa `0,5^(antiguitat / 60 dies)`: un dia de fa dos mesos compta la meitat que el d'ahir. La regularització cap a la població es fa amb la mida efectiva, així que amb poques dades recents el model és prudent.
2. **Dies semblants** (`similar.ts`). Es busquen els 12 dies de l'historial més propers a aquest (distància ponderada pels |pesos| de la persona, de manera que «semblant» vol dir semblant en el que li importa), amb més valor als propers i recents. El risc s'hi acosta en log-odds, com a molt un 40 %. Fila «Dies semblants» (`Prediction.similar`).
3. **Ajust d'avui** (`nowcast.ts`), com la previsió del temps quan arriba una observació:
   - **Episodi declarat**: treu energia des de la seva hora (lleu 0,15 · moderat 0,28 · fort o brot 0,40) mentre dura (si està en curs, la durada típica de la persona) i es recupera en ~1,5 h.
   - **Que torni avui** (`pattern.ts`): probabilitat de repetició apresa de l'historial amb un prior Beta (0,4, força 5) i l'interval típic entre episodis. A cada hora es resta el valor esperat, **condicionat a no haver-lo tingut fins ara** (com més estona passa, menys risc).
   - **«Com estic»**: la corba passa pel valor dit i el seu pes baixa com e^(−h/12): 85 % al cap de 2 h, 60 % a les 6 h, 37 % a les 12 h.

**Comprovar-ho**: `npm run check-model` també mostra el patró après (el sintètic té una repetició real de 0,5: surt 0,52 / 0,48 / 0,50 de mitjana) i el Brier dels últims 60 dies sense entrenar-los: freqüència 0,218 · model 0,189 · model + dies semblants 0,189 (Marta, 10 llavors). Amb aquest pacient sintètic els dies semblants no milloren res perquè les dades s'han generat amb un model logístic; serviran quan les dades reals tinguin interaccions que el model lineal no capta.

## El futur no se sap (branca `model-incertesa`)

Ni el temps ni com estaràs són segurs. El que se sap ara serveix per a les pròximes hores, i cada cop menys com més lluny. El risc d'un dia futur és la **mitjana sobre el que no se sap**, i la franja creix sense interrupció des d'ara fins al final de la setmana (`uncertainty.ts`).

1. **Com estaràs** (son, estrès, activitat, fatiga): previsió AR(1) apresa dels últims 90 dies. Demà s'assembla a avui; després, cada cop més al teu dia habitual. Error σ·√(1 − ρ^2h). La fatiga dels 3 dies anteriors només és incerta en els dies que encara no s'han registrat.
2. **El temps**: error de 1,2 °C avui i 0,35 °C més cada dia, fins a 4,5 °C. **És una suposició**, no surt de cap font citada.
3. **Risc esperat** (`expectedRisk`): E[σ(z)] ≈ σ(μ / √(1 + πv/8)). Com més incert, més a prop del 50 %: baixen els dies bons i pugen una mica els dolents. Fila «Incertesa».
4. **Imprevistos** (`nowcast.ts`, `pattern.ts`): un episodi que encara no ha arribat baixa les hores que vénen pel valor esperat. Probabilitat 1 − (1 − pDay)^(risc / risc habitual), condicionada a no haver-lo tingut fins ara. Fila «Imprevistos».
5. **Franja** (`horizonMargin`): √(ara² + estat² · (1 − e^(−2h/12)) + variables²).
   - *estat*: quant s'ha separat la teva fatiga anotada del que deia el model els últims dies (après de cada persona).
   - Les hores de l'*estat* es compten des de l'última vegada que has dit com estàs (si avui no ho has dit, des de les 6 h): si no respons, la franja ja és ampla ara mateix.
   - *variables*: la incertesa dels punts 1 i 2, interpolada entre dies.
   - La memòria de 12 h **és una suposició**: els registres són diaris i no permeten aprendre-la.
   - El marge no s'estreny mai amb el temps. Prop del 0 i del 100 es dibuixa arrodonit (`bandEdges`), i per això es pot veure més estret en un dia molt bo.

| | ara | 1 h | 3 h | 6 h | 12 h | 1 dia | 3 dies | 7 dies |
|---|---|---|---|---|---|---|---|---|
| Marta (± punts) | 2 | 8 | 12 | 15 | 18 | 21 | 24 | 26 |

**L'app t'ho demana** (`src/core/diary/ask.ts`): si fa més de 2 h que no dius com estàs (cap «Com estic» ni episodi), el Pronòstic d'avui obre «Com estàs ara?» al mateix full que el +, amb la previsió visible al darrere; en desar, la previsió canvia. El primer cop del dia és el registre sencer; després, només fatiga i estrès (el son i l'activitat no es repeteixen si ja hi són, tampoc des del +). Tocant el punt al gràfic es pot esborrar el que s'ha dit, i llavors es torna a preguntar. La fatiga surt sense triar perquè la dada sigui d'ara. Es pot ometre, i llavors no torna a sortir fins al cap de 2 h. De matinada (0-6 h) no pregunta. Així també hi ha dades de quan s'està bé.

**El pacient sintètic** ara té memòria d'un dia a l'altre (son 0,35; estrès 0,65; passos i pols 0,5); abans cada dia era independent i l'estat d'avui no deia res de demà.

**Comprovar-ho** (`npm run check-model`, mitjana de 10 llavors, 60 dies sense entrenar, amb error de meteo simulat igual al que suposa el model, cosa que l'afavoreix):

| | Brier copiant l'últim registre a 1 / 3 / 7 dies | amb incertesa | Dies reals dins la franja |
|---|---|---|---|
| Marta | 0,188 / 0,200 / 0,228 | 0,185 / 0,197 / 0,213 | 68 / 73 / 78 % |
| Jordi | 0,152 / 0,181 / 0,224 | 0,151 / 0,182 / 0,205 | 77 / 79 / 85 % |
| Núria | 0,217 / 0,230 / 0,276 | 0,217 / 0,229 / 0,248 | 69 / 70 / 74 % |

A 1 i 3 dies gairebé no hi ha diferència; a 7 dies, la incertesa encerta més. L'objectiu de la franja és un 68 %: a 7 dies és una mica massa ampla. Probabilitat d'episodi, prevista / real: 12 / 13 %, 14 / 14 % i 16 / 17 %.
