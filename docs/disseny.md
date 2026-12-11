# Disseny de Clariana

Decisions de disseny preses amb l'equip. **Qualsevol pantalla nova les ha de seguir.**
Prototip al llenç de disseny de Claude (privat del Roger; demaneu-li accés si cal).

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

- **Fredoka** (600) per a títols i xifres grans: arrodonida i amable.
- **Atkinson Hyperlegible Next** per a tot el text: dissenyada per a persones amb baixa visió.
- Text mínim de 15 px. Res de text en majúscules llarg.

## Formes

- **Tot arrodonit**: targetes de 24 a 28 px de radi, botons en forma de pastilla, cercles.
- Botons i zones tàctils de **44 px com a mínim**, i 48 px o més si es pot (tremolor).
- Ombres molt suaus i cap degradat.

## Navegació

- **Barra inferior amb només dues pestanyes**: **Pronòstic** (esquerra) i **Diari** (dreta).
- Al centre, un **botó + gran** (verd, 70 px) dins d'un **semicercle** retallat a la barra.
- En prémer el +, s'obre un **menú en semicercle** amb aquestes opcions: **Com estic** (check-in), **Episodi**, **Pla**, **Despesa** i **Ajut**. El + gira i es converteix en ×.
- **A dalt a l'esquerra**: configuració. **A dalt a la dreta**: compartir / exportar.

## Pantalla principal: Pronòstic

És el que surt només obrir l'app. Referència exacta: [prototip/Pronostic.dc.html](prototip/Pronostic.dc.html).

1. **Selector a dalt**: **Avui · Demà · Setmana** (control segmentat).
2. **Titular d'una línia** ("Energia més baixa a la tarda") i una pastilla amb el **millor moment** ("Millor moment: 9 – 13 h").
3. **Gràfic d'energia per hores**: corba verda amb la marca **"Ara"**.
   - **Icones dels factors** sobre la corba, a l'hora on actuen, amb el color del seu estat. En tocar-les s'obre el seu detall.
   - **Zoom** amb dos botons (+ i −): 6–24 h, 7–22 h (per defecte) i 9–15 h.
   - **Capes** que s'activen i desactiven amb **4 pastilles de la mateixa mida en una graella**: Dia/nit (per defecte activada), Temperatura, Humitat i Marge d'incertesa.
   - **Dia/nit**: franges blavoses amb **transició difuminada** a la sortida i la posta del sol (res de talls bruscos).
4. **"Et convé"**: tres escales amb una bola que indica on et convé estar avui: **Fred – Calor**, **Estrès – Calma**, **Activitat – Repòs**.
5. **Factors**: tres cercles amb icona i color d'estat. **En tocar-ne un** s'obre una targeta amb **"Per què?"** i **"Què pots fer:"**.
6. **Recomanació de prevenció**: una sola frase a la part de baixa (quan no hi ha cap factor obert).

Vista **Setmana**: 7 càpsules verticals que s'omplen segons l'energia del dia, amb la icona del factor principal a sobre. **En tocar un dia s'obre aquell dia per hores.**

## Textos

- **Han d'entendre'ls tothom**: infants, adults i gent gran. Frases curtes i paraules comunes, sense deixar de ser precisos ("els canvis bruscos de temperatura poden augmentar el cansament").
- **Genèrics**: no sabem els hàbits de la persona. **No recomanem activitats concretes** (fer la compra, quedar amb algú...). Recomanem **quan** estarà millor ("Fes les activitats que costen més esforç abans de les 13 h").
- L'única excepció és l'activitat física, que sí que registrem.
- **Res d'emojis**, ni a la UI ni al codi ni als documents. Les icones són de `lucide-react`.
- To seriós i proper: ni alarmista ni infantil.

## Pendent

- [ ] Icona de l'app (variants al llenç: anell d'arbres, clariana amb llum, capçades)
- [ ] Pantalla Diari
- [ ] Fluxos del menú + (check-in en < 30 s, episodi, despesa, pla, ajut)
