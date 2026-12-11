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

És el que surt només obrir l'app.

1. **Selector a dalt**: **Avui · Demà · Setmana** (control segmentat).
2. **Titular d'una línia** ("Tarda més pesada") i una pastilla amb el **millor moment** ("Millor: 9 – 12 h").
3. **Corba d'energia per hores**: una forma verda que puja i baixa, amb la marca **"Ara"**. Sobre la corba hi ha **icones dels factors** a l'hora on actuen, pintades amb el color del seu estat (per exemple, un termòmetre vermell a la tarda).
4. **Factors (diagnòstic)**: cercles amb una icona (calor, fred, son, estrès, activitat...) pintats amb el **color d'estat**, amb l'etiqueta a sota.
5. **Recomanació de prevenció**: **una sola frase molt breu** a la part de baix, que diu què fer. Per exemple: *"Surt abans de les 12 h i beu aigua fresca."*

Vista **Setmana**: 7 càpsules verticals que s'omplen segons l'energia de cada dia, amb la icona del factor principal a sobre.

## Pendent

- [ ] Icona de l'app (variants al llenç: anell d'arbres, clariana amb llum, capçades)
- [ ] Pantalla Diari
- [ ] Fluxos del menú + (check-in en < 30 s, episodi, despesa, pla, ajut)
