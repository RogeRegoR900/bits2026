/** Escala de 5 nivells en llenguatge senzill. Per sota es guarda 0-10 (1, 3, 5, 7, 9): és el que entén el metge i el model. */
export interface Level {
  value: number
  face: string
  label: string
}

export const FATIGUE_LEVELS: Level[] = [
  { value: 1, face: '😄', label: 'Gens de fatiga' },
  { value: 3, face: '🙂', label: 'Poca fatiga' },
  { value: 5, face: '😐', label: 'Fatiga moderada' },
  { value: 7, face: '😟', label: 'Molta fatiga' },
  { value: 9, face: '😣', label: 'Fatiga extrema' },
]

export const STRESS_LEVELS: Level[] = [
  { value: 1, face: '😌', label: 'Calma' },
  { value: 3, face: '🙂', label: 'Una mica' },
  { value: 5, face: '😐', label: 'Moderat' },
  { value: 7, face: '😟', label: 'Alt' },
  { value: 9, face: '😣', label: 'Molt alt' },
]

export const levelLabel = (levels: Level[], value: number) =>
  levels.reduce((best, l) => (Math.abs(l.value - value) < Math.abs(best.value - value) ? l : best)).label

export const SLEEP_PRESETS = [5, 6, 7, 8, 9]
export const SLEEP_QUALITY = [
  { value: 'descansat', face: '😊', label: 'He descansat' },
  { value: 'normal', face: '😐', label: 'Normal' },
  { value: 'cansat', face: '🥱', label: 'No he descansat' },
]

export const ACTIVITY_TYPES = ['Caminar', 'Gimnàs', 'Bici o córrer', 'Natació', 'Ioga o estiraments', 'Altres']
export const ACTIVITY_MINUTES = [10, 20, 30, 45, 60, 90]
export const ACTIVITY_INTENSITY = [
  { value: 1, label: 'Suau', hint: 'Podia parlar sense problema' },
  { value: 2, label: 'Normal', hint: 'Em costava una mica parlar' },
  { value: 3, label: 'Intens', hint: 'Em faltava l’aire' },
  { value: 4, label: "M'he passat", hint: "Després m'he sentit molt cansat o amb símptomes" },
]

export const SYMPTOMS = ['Fatiga', 'Formigueig', 'Visió borrosa', 'Visió doble', 'Equilibri', 'Dolor', 'Boira mental', 'Rigidesa', 'Debilitat']
export const EPISODE_INTENSITY = [
  { value: 2, label: 'Lleu' },
  { value: 3, label: 'Moderat' },
  { value: 4, label: 'Fort' },
]
export const STARTED_AGO = [
  { minutes: 0, label: 'Ara mateix' },
  { minutes: 60, label: 'Fa 1 h' },
  { minutes: 180, label: 'Fa 3 h' },
  { minutes: 720, label: 'Fa 12 h' },
  { minutes: 1560, label: 'Fa més d’un dia' },
]
