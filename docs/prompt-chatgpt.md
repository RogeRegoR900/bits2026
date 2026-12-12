# Prompt para ChatGPT (Investigación profunda)

Cómo usarlo: en ChatGPT activa **Investigación profunda** (Deep research) y pega todo lo que hay debajo de la línea. Si hace preguntas antes de empezar, contesta: "Sigue el prompt y usa tus mejores supuestos, indicándolos".

---

## Quién soy y qué necesito

Participo en una hackatón de salud (Bits x La Marató 2026, Cataluña, ~24 h). Estamos haciendo una app web que ayuda a personas con **esclerosis múltiple (EM)** a anticipar cómo se van a encontrar, entender qué factores influyen en sus síntomas y ver el coste económico que asumen. No diagnostica ni sustituye al médico. No sé nada sobre la EM.

Necesito una investigación rigurosa que sirva para construir un **dataset sintético grande, calibrado con datos reales**, con el que entrenar y probar nuestro modelo de predicción.

## Reglas obligatorias

1. **No te inventes cifras, estudios ni enlaces.** Cada número lleva su fuente (autores, año, revista, DOI o PMID, URL) y el tamaño de la muestra. Si no existe dato, escribe `SIN DATOS`, propón un supuesto razonable y márcalo como `SUPUESTO`.
2. Indica el nivel de evidencia de cada cifra: `alta`, `media` o `baja`.
3. Los datos generados son **sintéticos**. No los presentes nunca como registros de pacientes reales.
4. Prioriza revisiones sistemáticas, metaanálisis, registros grandes (por ejemplo, suizo, TONiC, NARCOMS, MSBase) y estudios con wearables o diarios repetidos (datos intrapersona día a día).
5. Si un estudio dice que un efecto no existe o es débil, inclúyelo también.

## Qué predice la app

- **Mal día** = fatiga >= 7 (escala 0-10) **o** un episodio de síntomas de intensidad >= 3 (escala 1-5).
- **Pseudobrote** (fenómeno de Uhthoff): empeoramiento temporal, menos de 24 h, sin lesión nueva. Esto sí se predice.
- **Brote real**: más de 24 h, requiere médico. No se predice; los días de brote se excluyen del entrenamiento.

## Parte 1. Guía para alguien que no sabe nada (máximo 2 páginas)

Qué es la EM, tipos (RR, SP, PP) y su proporción, cómo evoluciona, diferencia entre brote y pseudobrote, síntomas principales con su frecuencia, cómo es un día o una semana típica, qué empeora y qué alivia los síntomas, y qué cosas una app **no** debe decir o prometer a un paciente.

## Parte 2. Parámetros con fuentes (tablas)

**Población:** edad, sexo, tipo de EM, años desde el diagnóstico, discapacidad (EDSS), tasa anual de brotes, duración de un brote.

**Síntomas.** Usa exactamente estas claves: `fatigue`, `weakness`, `gait`, `cognition`, `vision`, `pain`, `tingling`, `mood`. Para cada una: prevalencia, frecuencia en días, duración típica, intensidad, cuánto empeora con calor y con frío, y qué síntomas suelen aparecer juntos.

**Factores del modelo.** Para cada uno: dirección, tamaño del efecto (odds ratio o coeficiente, indicando por cuánta unidad), retardo (mismo día, 1 a 3 días después) y si hay umbral o efecto no lineal.

| Clave | Qué es |
|---|---|
| `tempMax` | temperatura máxima del día, °C |
| `coldMin` | grados por debajo de 12 °C de la mínima |
| `firstCold` | cuánto más frío hace que la media de los 14 días anteriores, °C |
| `tempDelta24h` | cambio absoluto de la temperatura media respecto a ayer, °C |
| `daylight` | horas de luz |
| `humidity` | humedad media, % |
| `pressureDrop24h` | bajada de presión en 24 h, hPa |
| `sleepHours` | horas dormidas |
| `stress` | estrés, 0-10 |
| `activity` | actividad física, 0-10 |
| `fatigue3d` | fatiga media de los 3 días anteriores, 0-10 |
| `daysSinceRelapse` | días desde el último brote (máximo 365) |
| `restingHrDelta` | pulso en reposo menos el habitual de la persona, lpm |

Añade otros factores que tengan evidencia y que no estén (fiebre o infección, menstruación, medicación, tabaco, etc.) en una tabla aparte.

**Diferencias entre personas:** qué proporción es sensible solo al calor, solo al frío, a ambos o a ninguno, y cuánto varían los efectos de una persona a otra. Define entre 5 y 8 **perfiles de paciente** con su porcentaje en la población.

**Wearable:** valores medios y variación diaria de pulso en reposo, HRV, pasos y minutos de sueño en personas con EM, y cómo cambian en un mal día y en un brote.

**Coste:** gastos anuales que paga la familia en España o Cataluña por categorías (`medicacio`, `terapia`, `transport`, `casa`, `material`, `cures`, `cuidador`, `feina`, `altres`), según nivel de discapacidad, y tiempos reales de resolución de las ayudas públicas.

**Datasets reales disponibles:** lista los que existan sobre EM (incluido Floodlight Open), con qué variables tienen, cómo se accede, licencia y si se pueden usar en una hackatón.

## Parte 3. Pesos del modelo

Nuestro modelo es una regresión logística sobre variables estandarizadas: `z = (x - mean) / std`. Propón `bias`, y para cada una de las 13 claves de la tabla un `weight` (log-odds por 1 desviación estándar), `mean` y `std`. Muestra cómo conviertes cada odds ratio a ese peso. Estos son los valores que usamos ahora (puestos a mano); corrígelos cuando la evidencia lo justifique y explica por qué:

```json
{
  "bias": -1.1,
  "weights": {"tempMax":0.55,"coldMin":0.15,"firstCold":0.2,"tempDelta24h":0.3,"daylight":-0.1,"humidity":0.12,"pressureDrop24h":0.15,"sleepHours":-0.45,"stress":0.4,"activity":-0.15,"fatigue3d":0.6,"daysSinceRelapse":-0.25,"restingHrDelta":0.2},
  "mean": {"tempMax":20,"coldMin":2,"firstCold":0.8,"tempDelta24h":2,"daylight":12.2,"humidity":65,"pressureDrop24h":0,"sleepHours":7,"stress":4,"activity":4,"fatigue3d":4.5,"daysSinceRelapse":120,"restingHrDelta":0},
  "std": {"tempMax":6,"coldMin":3,"firstCold":1.5,"tempDelta24h":1.8,"daylight":1.8,"humidity":12,"pressureDrop24h":4,"sleepHours":1.2,"stress":2.2,"activity":2.2,"fatigue3d":2,"daysSinceRelapse":90,"restingHrDelta":4}
}
```

## Parte 4. Entregables

1. `population-weights.json` con la misma estructura (`bias`, `weights`, `mean`, `std`).
2. `params.json` con todos los parámetros de la Parte 2, cada uno con `value`, `source`, `evidence` y `is_assumption`.
3. `generate.py`: script de Python 3 (solo librería estándar), con semilla fija, que lea `params.json` y genere **500 pacientes x 365 días**. Debe tener estacionalidad, días sin registrar (datos faltantes), diferencias entre personas, rachas (la fatiga de un día depende de los anteriores), brotes y episodios que a veces se repiten el mismo día. El tiempo lo descarga del archivo histórico de Open-Meteo para Barcelona, Girona, Lleida, Tarragona y Vic, con alternativa simulada si no hay conexión. Imprime un resumen de control (% de malos días, brotes por año, correlaciones) comparado con los valores de la literatura.
4. El script guarda estos CSV con estas columnas exactas:
   - `patients.csv`: patient_id, age, sex, ms_type, years_since_diagnosis, edss, city, profile, sensitivity (heat, cold, both, unknown), true_weights (JSON)
   - `checkins.csv`: patient_id, date (YYYY-MM-DD), fatigue (0-10), sleepHours, stress (0-10), activity (0-10), mood (0-10), symptoms (claves separadas por `|`)
   - `episodes.csv`: patient_id, start, end (YYYY-MM-DDTHH:00), type (clave de síntoma o `brot`), intensity (1-5)
   - `wearable.csv`: patient_id, date, restingHr, hrv, steps, sleepMin
   - `weather.csv`: city, hour (YYYY-MM-DDTHH:00), temp, humidity, pressure
   - `expenses.csv`: patient_id, date, amount (EUR), category, hours

Entrega el contenido completo de `params.json` y `generate.py` en bloques de código, sin omitir partes. **No escribas filas de datos a mano**: las genera el script.

## Parte 5. Límites

Termina con: qué no se sabe, qué supuestos pesan más en el resultado, sesgos de las fuentes y cómo comprobar que el dataset es realista.

## Formato

Explicaciones en español sencillo. Claves, código y nombres de columnas en inglés (salvo las categorías indicadas). Opcional y al final: una tabla breve con lo que cambiaría para la ELA (esclerosis lateral amiotrófica).
