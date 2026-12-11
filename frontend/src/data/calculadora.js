// El prompt "Aprender a comer" vive como Markdown editable y se importa como texto
// crudo (?raw, feature de Vite) → se edita ahí sin tocar lógica.
import LEARN_TO_EAT_TEMPLATE from './aprenderAComerPrompt.md?raw';

// Coeficientes base g/kg por objetivo.
// muscle 1.6 (Morton et al. 2018); maintain 1.4 (Phillips et al. 2016);
// recomp/lose 1.3 — redondeo fiel al ~1.25 g/kg medido en recomposición corporal
// (Wycherley et al. 2012). Decisión de founder: recomp y lose comparten 1.3.
const BASE_COEF = { muscle: 1.6, recomp: 1.3, lose: 1.3, maintain: 1.4 };
const TRAINING_DELTA = { strength_high: 0.2, strength_some: 0, none: -0.2 };
// ACTIVITY_DELTA eliminado (T1.2): Newman et al. 2023 (Health ABC) — el nivel de
// actividad no cambia el requerimiento diario total, solo la eficiencia por comida.
// El campo `activity` se conserva en el formulario como dato de segmentación.

export function computeProtein(state) {
  // `activity` se conserva en el estado (segmentación/lead) pero ya no afecta el coef (T1.2).
  const { goal, weight, target, training, currentIntake, age } = state;

  let coef = BASE_COEF[goal] ?? 1.4;
  coef += TRAINING_DELTA[training] ?? 0;
  // Piso general defensivo por debajo de 1.2 (permite que un <65 recomp/lose sin
  // entreno llegue a 1.1); techo defensivo 2.0 (nunca alcanzado con las opciones).
  coef = Math.max(1.0, Math.min(2.0, coef));

  // T1.1 — adultos mayores: piso de 1.2 g/kg por resistencia anabólica
  // (Moore et al. 2015; Newman et al. 2023). coefFloorApplied indica que ese piso
  // fue el que fijó el coeficiente final (insumo para la cita en CalcResult).
  let coefFloorApplied = false;
  if (age === 'over65' && coef < 1.2) {
    coef = 1.2;
    coefFloorApplied = true;
  }

  let baseWeight;
  if (goal === 'lose' || goal === 'recomp') baseWeight = Math.min(weight, target);
  else if (goal === 'muscle') baseWeight = Math.max(weight, Math.min(target, weight + 5));
  else baseWeight = weight;

  const grams = Math.round(baseWeight * coef);
  // T1.5 — rda sobre la misma base de peso que grams (comparabilidad de las barras).
  const rda = Math.round(baseWeight * 0.8);
  const gap = Math.max(0, grams - currentIntake);

  let status;
  if (currentIntake >= grams) status = 'above';
  else if (currentIntake >= rda) status = 'between';
  else status = 'below';

  return {
    grams,
    rda,
    coef: +coef.toFixed(2),
    baseWeight,
    currentIntake,
    gap,
    status,
    goal,
    age,
    coefFloorApplied,
  };
}

export const CITATIONS = {
  morton:   { author: 'Morton et al.',               year: '2018', journal: 'Br. J. Sports Med., 52(6)',            note: '~1.6 g/kg maximiza la ganancia muscular (techo prudente 2.2).' },
  phillips: { author: 'Phillips, Chevalier & Leidy', year: '2016', journal: 'Appl. Physiol. Nutr. Metab., 41(5)',   note: 'La RDA de 0.8 g/kg está obsoleta; el óptimo de salud es 1.2–1.6.' },
  patrick:  { author: 'Patrick (FoundMyFitness)',    year: '2024', journal: 'The Science of Protein',              note: 'Rango óptimo 1.2–1.6 g/kg para salud general.' },
  moore:    { author: 'Moore et al.',                year: '2015', journal: 'J. Gerontol. A Biol. Sci. Med. Sci., 70(1)', note: 'Los adultos mayores requieren ~0.40 g/kg por comida (vs. 0.24 en jóvenes).' },
  newman:   { author: 'Newman et al.',               year: '2023', journal: 'J. Gerontol. A Biol. Sci. Med. Sci., 78(11)', note: 'En adultos mayores, ≥1.2 g/kg/día preserva músculo (Health ABC).' },
  wycherley:{ author: 'Wycherley et al.',            year: '2012', journal: 'Am. J. Clin. Nutr., 96(6)',            note: 'Recomposición: ~1.25 g/kg/día preserva masa magra en déficit.' },
  nunes:    { author: 'Nunes et al.',                year: '2022', journal: 'J. Cachexia Sarcopenia Muscle, 13(2)', note: '<65: ≥1.6 g/kg/día; ≥65: 1.2–1.59 g/kg/día (74 RCTs).' },
  elans:    { author: 'Herrera-Cuenca et al. (ELANS)', year: '2023', journal: 'Nutrients, 15, 669',                note: 'El consumo promedio en Perú (~1.1–1.2 g/kg) está en el borde inferior del óptimo.' },
  ipsos:    { author: 'Ipsos / Perú21',              year: '2024', journal: 'Situación Social — Alimentación',      note: 'Solo 1 de cada 3 peruanos come proteína animal a diario.' },
};

// T1.4 — selección de cita según el resultado. Cada rama es alcanzable:
// newman (adulto mayor con piso 1.2), morton (coef ≥ 1.6), wycherley (recomp/lose),
// phillips (salud general 1.4–1.6), patrick (fallback < 1.4).
export function selectCitation({ coef, goal, age, coefFloorApplied }) {
  if (age === 'over65' && coefFloorApplied) return CITATIONS.newman;
  if (coef >= 1.6) return CITATIONS.morton;
  if (goal === 'recomp' || goal === 'lose') return CITATIONS.wycherley;
  if (coef >= 1.4) return CITATIONS.phillips;
  return CITATIONS.patrick;
}

// ── Etiquetas legibles (para el bloque de datos del prompt) ──────────────────
const GOAL_LABEL = {
  muscle:   'ganar masa muscular',
  recomp:   'recomposición corporal (perder grasa y ganar músculo)',
  lose:     'perder grasa preservando músculo',
  maintain: 'mantener masa muscular',
};
const TRAINING_LABEL = {
  strength_high: 'fuerza 3+ veces por semana',
  strength_some: 'fuerza 1–2 veces por semana',
  none:          'sin entrenamiento de fuerza',
};
// ── Explicación del número ("cómo llegamos") ─────────────────────────────────
// Desarma computeProtein en pasos legibles, cada uno con su fuente. Debe reproducir
// EXACTAMENTE el resultado: la fórmula visible es la misma cuenta que hace el cálculo.
const GOAL_CITE = { muscle: 'morton', recomp: 'wycherley', lose: 'wycherley', maintain: 'phillips' };
const GOAL_STEP_TEXT = {
  muscle:   'Para ganar músculo, la ganancia se estabiliza alrededor de 1.6 g/kg.',
  recomp:   'En recomposición, ~1.25 g/kg ayuda a perder grasa conservando músculo.',
  lose:     'Al perder grasa, ~1.25 g/kg ayuda a conservar tu músculo y te da saciedad.',
  maintain: 'Para salud general, la evidencia apunta a 1.2–1.6 g/kg.',
};
const TRAINING_STEP_TEXT = {
  strength_high: 'Entrenas fuerza seguido: tu músculo aprovecha un poco más.',
  none:          'Sin entrenamiento de fuerza, tu músculo pide un poco menos.',
};

function weightStepText({ goal, baseWeight }, { weight }) {
  if ((goal === 'lose' || goal === 'recomp') && baseWeight < weight) {
    return 'Usamos el peso que buscas: la grasa no necesita proteína para mantenerse.';
  }
  if (goal === 'muscle' && baseWeight > weight) {
    return 'Usamos tu peso más lo que quieres ganar (hasta 5 kg).';
  }
  return 'Usamos tu peso actual.';
}

const fmt = n => String(+n.toFixed(2));

export function explainProtein(result, formData) {
  const { goal, grams, coef, baseWeight, coefFloorApplied } = result;
  const steps = [
    { id: 'weight', label: 'Peso de referencia', value: `${baseWeight} kg`,
      text: weightStepText(result, formData), cite: CITATIONS.patrick },
    { id: 'goal', label: 'Base para tu objetivo', value: `${fmt(BASE_COEF[goal] ?? 1.4)} g/kg`,
      text: GOAL_STEP_TEXT[goal], cite: CITATIONS[GOAL_CITE[goal] ?? 'phillips'] },
  ];
  const delta = TRAINING_DELTA[formData.training] ?? 0;
  if (delta !== 0) {
    steps.push({ id: 'training', label: 'Ajuste por entrenamiento',
      value: `${delta > 0 ? '+' : '−'}${fmt(Math.abs(delta))} g/kg`,
      text: TRAINING_STEP_TEXT[formData.training], cite: CITATIONS.morton });
  }
  if (coefFloorApplied) {
    steps.push({ id: 'age', label: 'Mínimo a partir de los 65', value: `${fmt(coef)} g/kg`,
      text: 'Con los años el músculo responde menos a cada comida; 1.2 g/kg ayuda a conservarlo.',
      cite: CITATIONS.newman });
  }
  return {
    formula: `${baseWeight} kg × ${fmt(coef)} g/kg = ${grams} g`,
    perMeal: Math.round(grams / 3 / 5) * 5,
    steps,
    sources: [...new Set(steps.map(s => s.cite))],
  };
}

// ── Prompt "Aprender a comer" ────────────────────────────────────────────────
// El texto vive en aprenderAComerPrompt.md. Aquí solo se rellenan los datos que el
// usuario ya dio, para que el asistente no los vuelva a preguntar. El usuario lo
// copia y lo pega en su propio asistente IA (no consume tokens de VAGGO).
export function buildLearnToEatPrompt({ result, formData }) {
  const { perMeal } = explainProtein(result, formData);
  const values = {
    OBJETIVO:       GOAL_LABEL[formData.goal] ?? formData.goal,
    PROTEINA:       `${result.grams} g`,
    POR_COMIDA:     `${perMeal} g`,
    PESO:           `${formData.weight} kg`,
    PESO_OBJETIVO:  `${formData.target} kg`,
    EDAD:           formData.age_range || 'sin especificar',
    ENTRENAMIENTO:  TRAINING_LABEL[formData.training] ?? 'sin especificar',
  };
  return LEARN_TO_EAT_TEMPLATE.replace(/\{([A-Z_]+)\}/g, (m, key) => values[key] ?? m);
}
