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
| 1 | **Fatiga** | `BatteryLow` | 56,5 % té fatiga moderada o greu. És el símptoma que més empitjora amb la temperatura (70,2 %). | TONiC, N=6.356, PMID 41825388 · Registre suís, N=760, PMID 42501584 |
| 2 | **Debilitat muscular** | `BicepsFlexed` | 48,7 % dels sensibles a la temperatura l'empitjoren | Registre suís, PMID 42501584 |
| 3 | **Caminar i equilibri** | `Footprints` | 38,6 % l'empitjoren amb la temperatura | Registre suís, PMID 42501584 |
| 4 | **Boira mental** (concentració) | `Brain` | La fatiga per temperatura afecta la concentració; la funció cognitiva s'associa a més fatiga | Enquesta N=757, PMID 35963205 · TONiC |
| 5 | **Visió** | `EyeOff` | Símptoma clàssic de l'Uhthoff: una pujada de 0,6 °C de temperatura interna ja l'empitjora | Experimental, n=13, PMID 40500533 |
| 6 | **Dolor i rigidesa** (espasticitat) | `Zap` | Associat a més fatiga | TONiC |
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
| **Estrès** | `CloudLightning` | Baixa | Més contratemps diaris durant les exacerbacions (n=61, PMID 10335516). |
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
2. **Afegir les hores de llum** (Open-Meteo `daylight_duration`), perquè la presentació les demana.
3. **Un cap per símptoma**: una regressió logística per a fatiga, debilitat, marxa, visió i boira mental, amb les mateixes variables. La UI mostra la icona del símptoma amb més risc i els seus factors.
4. **Pesos inicials segons l'evidència**: alta, pes inicial gran; baixa, pes petit i que el decideixin les dades de la persona.
5. **Pregunta inicial**: "La calor o el fred t'afecten?" (calor / fred / tots dos / no ho sé). Ajusta els pesos inicials amb les proporcions 58/29/13.
6. **Confirmació al vespre**: "Com ha anat el dia?" (un toc). Dona etiquetes al model, fa que la gent continuï registrant (gamificació) i permet mesurar quantes vegades encerta.
