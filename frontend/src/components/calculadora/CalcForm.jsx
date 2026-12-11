import { useRef, useEffect, useLayoutEffect } from 'react';
import { GoalTile } from './GoalTile';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import styles from './Calculadora.module.css';

// ── Opciones de cada control (chips de selección única) ───────────────
const AGE_RANGE_OPTS = [
  { id: '18-24', label: '18–24' },
  { id: '25-34', label: '25–34' },
  { id: '35-44', label: '35–44' },
  { id: '45-54', label: '45–54' },
  { id: '55-64', label: '55–64' },
  { id: '65+',   label: '65+' },
];

const TRAINING_OPTS = [
  { id: 'none',          label: 'Todavía no' },
  { id: 'strength_some', label: '1–2 veces / sem' },
  { id: 'strength_high', label: '3+ veces / sem' },
];

const STEPS = [
  { kicker: 'Paso 1 de 2', title: '¿Qué quieres lograr?' },
  { kicker: 'Paso 2 de 2', title: 'Un poco sobre ti' },
];

// Fuente única del conteo de pasos (la página deriva su LAST_STEP de acá).
export const STEP_COUNT = STEPS.length;
const LAST_STEP = STEPS.length - 1;

function sliderPct(val, min, max) {
  return `${Math.round(((val - min) / (max - min)) * 100)}%`;
}

// Selección única con semántica de radiogroup (chips como <button aria-pressed>).
function ChipGroup({ label, options, value, onSelect }) {
  return (
    <div className={styles.calcChips} role="radiogroup" aria-label={label}>
      {options.map(o => {
        const active = value === o.id;
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={active}
            aria-pressed={active}
            className={styles.calcChip}
            onClick={() => onSelect(o.id)}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function isStepValid(step, formData) {
  if (step === 0) return !!formData.goal;
  if (step === 1) {
    return formData.weight > 0 && formData.target > 0 && !!formData.age_range && !!formData.training;
  }
  return false;
}

export function CalcForm({ step, formData, onChange, onNext, onBack }) {
  const reduce = usePrefersReducedMotion();
  const scrollRef = useRef(null);
  const titleRef = useRef(null);

  const set = (key, val) => onChange({ ...formData, [key]: val });
  // El peso que buscas sigue al peso actual hasta que el usuario lo mueve.
  const setWeight = w =>
    onChange({ ...formData, weight: w, target: formData.targetTouched ? formData.target : w });
  const setTarget = t => onChange({ ...formData, target: t, targetTouched: true });
  // Mantener no usa el peso objetivo en el cálculo → no lo preguntamos.
  const asksTarget = formData.goal !== 'maintain';
  const valid = isStepValid(step, formData);
  const meta = STEPS[step];

  // Al setear el rango de edad derivamos `age` en paralelo → el cálculo
  // (computeProtein, que lee `age`) queda intacto; `age_range` es segmentación.
  const setAgeRange = id =>
    onChange({ ...formData, age_range: id, age: id === '65+' ? 'over65' : 'under65' });

  // A11y — mover el foco al título del paso al avanzar/retroceder. El header es
  // aria-live: al cambiar kicker+título el lector anuncia el nuevo paso.
  useEffect(() => {
    const t = titleRef.current;
    if (t) t.focus({ preventScroll: true });
  }, [step]);

  // Entrada ADITIVA de tarjetas: visibles por defecto; solo el JS agrega
  // .calcAnim (que las oculta) y luego escalona .calcIn. Sin JS o con
  // prefers-reduced-motion las tarjetas se ven completas.
  useLayoutEffect(() => {
    const scroll = scrollRef.current;
    if (!scroll || reduce) return undefined;

    scroll.classList.add(styles.calcAnim);
    const cards = scroll.querySelectorAll('[data-card]');
    cards.forEach(c => c.classList.remove(styles.calcIn));
    void scroll.offsetWidth; // fuerza reflow para comprometer el estado oculto

    const timers = [];
    cards.forEach((c, i) =>
      timers.push(window.setTimeout(() => c.classList.add(styles.calcIn), 80 * i))
    );
    return () => timers.forEach(clearTimeout);
  }, [step, reduce]);

  return (
    <div className={styles.calcStage}>
      <div
        ref={scrollRef}
        className={`${styles.calcScroll} ${styles.calcHasBar} ${styles.calcFormScroll} ${
          step === 1 ? styles.calcFormPerfil : ''
        }`}
      >
        <div className={styles.calcHead} aria-live="polite">
          <span className={styles.calcHeadKicker}>{meta.kicker}</span>
          <h2 ref={titleRef} tabIndex={-1} className={`${styles.calcHeadTitle} ${styles.calcStepTitle}`}>
            {meta.title}
          </h2>
        </div>

        {/* ── Paso 1: Objetivo ── */}
        {step === 0 && (
          <div data-card className={`${styles.calcCard} ${styles.vgFlat}`}>
            <div className={styles.calcGoalGrid} role="radiogroup" aria-label="Objetivo">
              {['muscle', 'recomp', 'lose', 'maintain'].map(id => (
                <GoalTile key={id} id={id} active={formData.goal === id} onSelect={g => set('goal', g)} />
              ))}
            </div>
            <p className={styles.calcFieldHint}>Puedes cambiarlo cuando quieras.</p>
          </div>
        )}

        {/* ── Paso 2: Sobre ti ── */}
        {step === 1 && (
          <div data-card className={`${styles.calcCard} ${styles.calcFormPesoCard} ${styles.vgFlat}`}>
            <p className={styles.calcCardLbl}>Tu peso</p>

            <div className={styles.calcWeightGroup}>
              <div className={styles.calcWeightRow}>
                <span className={styles.calcWeightLbl}>Hoy</span>
                <span className={styles.calcWeightVal}>
                  {formData.weight}<span> kg</span>
                </span>
              </div>
              <input
                type="range" min={35} max={180} value={formData.weight}
                className={styles.calcSlider}
                aria-label="Peso actual en kilogramos"
                style={{ '--pct': sliderPct(formData.weight, 35, 180) }}
                onChange={e => setWeight(Number(e.target.value))}
              />
            </div>

            {asksTarget && (
              <div className={styles.calcWeightGroup}>
                <div className={styles.calcWeightRow}>
                  <span className={styles.calcWeightLbl}>El que buscas <small>(opcional)</small></span>
                  <span className={styles.calcWeightVal}>
                    {formData.target}<span> kg</span>
                  </span>
                </div>
                <input
                  type="range" min={35} max={180} value={formData.target}
                  className={styles.calcSlider}
                  aria-label="Peso que buscas en kilogramos"
                  style={{ '--pct': sliderPct(formData.target, 35, 180) }}
                  onChange={e => setTarget(Number(e.target.value))}
                />
              </div>
            )}

            <p className={styles.calcFieldHint}>
              Calculamos sobre el peso que quieres sostener: la grasa no necesita proteína.
            </p>
          </div>
        )}

        {step === 1 && (
          <>
            <div data-card className={`${styles.calcCard} ${styles.vgFlat}`}>
              <p className={styles.calcCardLbl}>Tu edad</p>
              <ChipGroup
                label="Edad"
                options={AGE_RANGE_OPTS}
                value={formData.age_range}
                onSelect={setAgeRange}
              />
              <p className={styles.calcFieldHint}>
                Desde los 65, el músculo pide un poco más.
              </p>
            </div>

            <div data-card className={`${styles.calcCard} ${styles.vgFlat}`}>
              <p className={styles.calcCardLbl}>¿Haces ejercicios de fuerza?</p>
              <ChipGroup
                label="Entrenamiento de fuerza"
                options={TRAINING_OPTS}
                value={formData.training}
                onSelect={t => set('training', t)}
              />
              <p className={styles.calcFieldHint}>
                Pesas, calistenia o bandas.
              </p>
            </div>
          </>
        )}
      </div>

      {/* Barra persistente — SOLO navegación del formulario */}
      <div className={styles.calcNavbar}>
        <button
          type="button"
          className={styles.calcFab}
          aria-label={step === 0 ? 'Volver a la introducción' : 'Paso anterior'}
          onClick={onBack}
        >
          <span aria-hidden="true">←</span>
        </button>

        <div className={styles.calcNavDots} aria-hidden="true">
          {STEPS.map((s, i) => (
            <span
              key={s.kicker}
              className={[
                styles.calcNavDot,
                i === step ? styles.calcNavDotOn : '',
                i < step ? styles.calcNavDotDone : '',
              ].join(' ')}
            />
          ))}
        </div>

        <button
          type="button"
          className={styles.calcNavCta}
          disabled={!valid}
          onClick={onNext}
        >
          {step < LAST_STEP ? 'Continuar' : 'Ver mi número'} <span aria-hidden="true">→</span>
        </button>
      </div>
    </div>
  );
}
