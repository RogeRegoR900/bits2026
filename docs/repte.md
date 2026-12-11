# Notes de la presentació del repte

Font: [PropostaBitsEM.pdf](PropostaBitsEM.pdf) (Hospital del Mar · Bits x La Marató). Lema de l'exemple: **"El meu dia amb EM"**.

## El repte en tres verbs

**Anticipar, explicar i comptar.** Avui no hi ha cap eina que faci aquestes tres coses alhora:
1. **Creuar** els símptomes diaris amb l'entorn de cada persona, de forma sistemàtica.
2. **Aprendre** el patró individual de cada pacient.
3. **Quantificar** el cost real que assumeixen mentre esperen els ajuts.

Es comença per l'EM, però ha de poder escalar a l'**ELA**.

## Què ha de predir el model (i què no)

- **Pseudobrot (fenomen d'Uhthoff)**: dura **menys de 24 h**, cedeix quan el cos es refreda i no indica dany nou. **Es pot anticipar amb dades de l'entorn: és el que hem de predir.** El pateixen entre el 60 % i el 80 % de les persones amb EM.
- **Brot real**: dura **més de 24 h**, és una lesió inflamatòria nova i cal valoració clínica. **Queda fora de l'abast del model: l'app avisa i deriva a l'equip clínic.**
- Límit que cal respectar: la temperatura ambient és només un indicador aproximat de la corporal.

Factors esmentats:
- **Ambientals:** canvis bruscos de temperatura, onades de calor, **primers freds**, humitat, pressió i **hores de llum**.
- **Personals:** son, estrès i activitat física.

## Requisits (tal com els formula la presentació)

1. **Recollir el dia a dia sense esforç**: fatiga, son, estrès i activitat. Si costa més d'uns segons, la gent ho deixa.
2. **Creuar-lo amb l'entorn**: temperatura, canvis bruscos, humitat, pressió i hores de llum del lloc on viu.
3. **Aprendre el patró i explicar-lo**: risc de cada persona i els motius, sense caixes negres.
4. **Fer visible el cost ocult**: despeses i temps d'espera dels ajuts, és a dir, el que la família paga abans que arribin.

## Principis no negociables

- **Privacitat per disseny**: xifratge de les dades, consentiment explícit i granular per a recerca, i RGPD (les dades de salut són de categoria especial).
- **Models interpretables**: cada predicció mostra els factors que la causen, perquè el pacient i el professional entenguin l'avís.

## Cost ocult: una sola xifra

**"Cost assumit de la pròpia butxaca abans que arribi l'ajut"**. Surt de les despeses, la data de sol·licitud i la data de resolució. És una mètrica per persona que es pot agregar per a polítiques públiques.

- Espera mitjana de la dependència a Catalunya: **261 dies**. La llei en fixa 180 i el Pla Cura vol arribar a 60. L'app podria mesurar, persona a persona, si s'acompleix.
- La presentació proposa **escales validades** (EQ-5D-5L, Barthel adaptat) com a idea per ampliar, especialment per a l'ELA.

## Fonts de dades

| Font | Ús |
|---|---|
| **Dataset sintètic** que dona l'organització, calibrat amb la literatura i amb un pacient real | Repte principal |
| Floodlight Open (Roche) | Repte extra |
| Meteorologia històrica (temperatura, humitat, pressió, hores de llum) | Context ambiental |

## Altres formats que suggereixen

Assistent de veu o avís al rellotge (per a l'ELA, quan hi ha poca mobilitat a les mans), panell per a l'equip clínic i calculadora del cost ocult per a famílies i entitats.

## Xifres per al pitch

- **EM a Catalunya**: 11.736 persones (2024). 2 de cada 3 són dones. 417 diagnòstics nous el 2024.
- **ELA a Catalunya**: unes 800 persones i 140 diagnòstics nous cada any.
- **Brots**: abans n'hi havia un cada 2 anys, ara un cada 10. Per això el problema del dia a dia és la fatiga i els pseudobrots.
- **Cost de l'EM**: de 10.486 € a 27.217 € l'any per persona, segons la discapacitat. Les famílies en paguen entre 7.000 € i 18.000 € l'any.
- **Dependència a Catalunya**: 25 persones moren cada dia esperant l'ajut. Hi ha 80.827 persones en llista d'espera.
