import { useState, useRef, useEffect, useLayoutEffect } from 'react';
import { explainProtein, buildLearnToEatPrompt } from '../../data/calculadora';
import { CopyIcon, CheckIcon } from '../ui/icons';
import { DISCOUNT_CODE } from '../../data/promo';
import figure from '../../assets/vaggo/isotipo-green.svg';
import star from '../../assets/vaggo/star-orange.svg';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import styles from './Calculadora.module.css';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// ── count-up ease-out cúbico (M2). Con reduced-motion salta al final ──
function useCountUp(target, { duration = 900, reduce = false } = {}) {
  const [value, setValue] = useState(reduce ? target : 0);
  useEffect(() => {
    if (reduce) return undefined;
    let raf = 0;
    let start = null;
    const step = ts => {
      if (start === null) start = ts;
      const p = Math.min((ts - start) / duration, 1);
      setValue(Math.round((1 - Math.pow(1 - p, 3)) * target));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, duration, reduce]);
  return reduce ? target : value;
}

// ── Número hero: SVG que escala al ancho por viewBox del bbox real ──
function DoseHero({ grams, reduce }) {
  const svgRef = useRef(null);
  const textRef = useRef(null);
  const numRef = useRef(null);
  const display = useCountUp(grams, { reduce });

  // Mide con el valor final (el más ancho → a prueba de 2/3 dígitos) y fija el
  // viewBox al bbox real, con recorte superior intencional del 10%.
  useLayoutEffect(() => {
    const svg = svgRef.current;
    const textEl = textRef.current;
    const numEl = numRef.current;
    if (!svg || !textEl || !numEl) return undefined;

    const fit = () => {
      const prev = numEl.textContent;
      numEl.textContent = String(grams);
      let bb;
      try {
        bb = textEl.getBBox();
      } catch {
        numEl.textContent = prev;
        return;
      }
      numEl.textContent = prev;
      if (!bb.width || !bb.height) return;
      const clip = 0.1;
      const padX = bb.width * 0.01;
      svg.setAttribute(
        'viewBox',
        `${bb.x - padX} ${bb.y + bb.height * clip} ${bb.width + padX * 2} ${bb.height * (1 - clip)}`
      );
    };

    fit();
    window.addEventListener('resize', fit);
    // Refit tras cargar fuentes (por si el branding define otra display luego).
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit).catch(() => {});
    return () => window.removeEventListener('resize', fit);
  }, [grams]);

  return (
    <div className={styles.calcHeroClip}>
      <svg
        ref={svgRef}
        className={styles.calcDoseSvg}
        role="img"
        aria-label={`Tu proteína diaria: ${grams} gramos por día`}
        viewBox="0 0 300 120"
        preserveAspectRatio="xMinYMax meet"
      >
        <text ref={textRef} x="0" y="100">
          <tspan ref={numRef}>{display}</tspan>
          <tspan className={styles.calcUnit} dx="4"> g</tspan>
        </text>
      </svg>
    </div>
  );
}

const MEALS = ['Desayuno', 'Almuerzo', 'Cena'];

// Copia al portapapeles con confirmación breve (sin depender de toasts globales).
function useCopy(text) {
  const [done, setDone] = useState(false);
  const copy = () =>
    navigator.clipboard?.writeText(text).then(() => {
      setDone(true);
      setTimeout(() => setDone(false), 2000);
    }).catch(() => {});
  return [done, copy];
}

const citeShort = c => `${c.author} ${c.year}`;

// Email OPCIONAL al final: el resultado y el prompt nunca dependen de él.
function OptionalPerk({ onLead }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [copied, copyCode] = useCopy(DISCOUNT_CODE);
  const valid = name.trim().length > 1 && EMAIL_RE.test(email);

  if (sent) {
    return (
      <>
        <p className={styles.calcCardLbl}>Tu código</p>
        <div className={styles.calcCodeRow}>
          <div className={styles.calcCodeBox}>{DISCOUNT_CODE}</div>
          <button
            type="button"
            className={`${styles.calcCopyBtn} ${copied ? styles.calcCopyBtnDone : ''}`}
            onClick={copyCode}
          >
            {copied ? '✓ COPIADO' : 'COPIAR'}
          </button>
        </div>
        <p className={styles.calcConsent}>50% OFF en tu primer shake VAGGO. Gracias por quedarte cerca, {name.trim()}.</p>
      </>
    );
  }

  return (
    <form
      onSubmit={e => {
        e.preventDefault();
        if (!valid) return;
        onLead({ name: name.trim(), email });
        setSent(true);
      }}
    >
      <p className={styles.calcCardLbl}>Opcional</p>
      <p className={styles.calcPerkTitle}>50% OFF en tu primer shake</p>
      <p className={styles.calcFieldHint}>
        Un shake VAGGO suma ~30 g de proteína. Déjanos tu correo y te damos el código.
      </p>
      <div className={styles.calcField}>
        <label htmlFor="calc-name">Nombre</label>
        <input id="calc-name" type="text" placeholder="Tu nombre" autoComplete="name"
          value={name} onChange={e => setName(e.target.value)} />
      </div>
      <div className={styles.calcField}>
        <label htmlFor="calc-email">Email</label>
        <input id="calc-email" type="email" placeholder="tu@email.com" autoComplete="email"
          value={email} onChange={e => setEmail(e.target.value)} />
      </div>
      <button type="submit" className={styles.calcCtaGhost} disabled={!valid}>
        Quiero mi código
      </button>
      <p className={styles.calcConsent}>Sin spam. Te das de baja cuando quieras.</p>
    </form>
  );
}

export function CalcResult({ result, formData, onLead, onRestart }) {
  const reduce = usePrefersReducedMotion();
  const scrollRef = useRef(null);
  const heroRef = useRef(null);

  const { grams } = result;
  const explain = explainProtein(result, formData);
  const prompt = buildLearnToEatPrompt({ result, formData });
  const [promptCopied, copyPrompt] = useCopy(prompt);

  // Montaje "vivo": sheen del hero + entrada escalonada de tarjetas. ADITIVA —
  // sin JS o con reduced-motion las tarjetas se ven completas.
  useLayoutEffect(() => {
    const hero = heroRef.current;
    if (hero) hero.classList.add(styles.calcPlay);

    const scroll = scrollRef.current;
    if (!scroll || reduce) return undefined;

    scroll.classList.add(styles.calcAnim);
    const cards = scroll.querySelectorAll('[data-card]');
    void scroll.offsetWidth;

    const timers = [];
    cards.forEach((c, i) => timers.push(window.setTimeout(() => c.classList.add(styles.calcIn), 90 * i)));
    return () => timers.forEach(clearTimeout);
  }, [reduce]);

  return (
    <div className={styles.calcStage}>
      <div ref={scrollRef} className={`${styles.calcScroll} ${styles.calcResultScroll}`}>
        <div className={styles.calcHead}>
          <span className={styles.calcHeadKicker}>Tu punto de partida</span>
          <h2 className={styles.calcHeadTitle}>Tu proteína diaria</h2>
        </div>

        {/* Tarjeta 1 — el número (en desktop: columna izquierda sticky) */}
        <div ref={heroRef} data-card className={`${styles.calcCard} ${styles.calcHeroCard}`}>
          <div className={styles.vgHeroTop}>
            <p className={styles.calcCardLbl}>Tu número</p>
            <span className={styles.vgHeroDeco} aria-hidden="true">
              <img src={star} alt="" className={styles.vgStar} />
              <img src={figure} alt="" className={styles.vgFigure} />
            </span>
          </div>
          <DoseHero grams={grams} reduce={reduce} />
          <p className={styles.calcHeroLbl}>Al día · aproximado</p>

          <ul className={styles.calcMeals} aria-label="Cómo repartirlo en el día">
            {MEALS.map(m => (
              <li key={m}>
                <span>{m}</span>
                <b>~{explain.perMeal} g</b>
              </li>
            ))}
          </ul>

          <p className={styles.vgSticky}>Un número, no una dieta.</p>
        </div>

        <div className={styles.calcResultAside}>
          {/* Tarjeta 2 — cómo llegamos (fórmula visible + pasos con fuente) */}
          <div data-card className={`${styles.calcCard} ${styles.vgFlat}`}>
            <p className={styles.calcCardLbl}>Cómo llegamos a este número</p>
            <p className={styles.calcFormula}>{explain.formula}</p>

            <ol className={styles.calcSteps}>
              {explain.steps.map(s => (
                <li key={s.id} className={styles.calcStep}>
                  <div className={styles.calcStepHead}>
                    <span>{s.label}</span>
                    <b>{s.value}</b>
                  </div>
                  <p>{s.text}</p>
                  <span className={styles.calcStepCite}>{citeShort(s.cite)}</span>
                </li>
              ))}
            </ol>

            <details className={styles.calcSources}>
              <summary>Ver fuentes</summary>
              <ul>
                {explain.sources.map(c => (
                  <li key={citeShort(c)}>
                    <b>{c.author} ({c.year}).</b> <i>{c.journal}</i>. {c.note}
                  </li>
                ))}
              </ul>
            </details>
          </div>

          {/* Tarjeta 3 — Aprender a comer (prompt con los datos del usuario) */}
          <div data-card className={`${styles.calcCard} ${styles.calcPromptCard} ${styles.calcCardDark}`}>
            <p className={styles.calcCardLbl}>Siguiente paso</p>
            <p className={styles.calcPerkTitle}>Aprende a comer para llegar a tu número</p>
            <p className={styles.calcFieldHint}>
              Pégalo en ChatGPT, Claude o Gemini. Ya lleva tus datos: arranca desde lo que comes hoy.
            </p>
            <button
              type="button"
              className={`${styles.calcCta} ${styles.calcCtaBlock} ${styles.calcPromptBtn}`}
              onClick={copyPrompt}
              aria-label="Copiar el prompt Aprender a comer con tus datos"
            >
              {promptCopied ? <CheckIcon size={18} /> : <CopyIcon size={18} />}
              {promptCopied ? 'Copiado' : 'Copiar mi prompt'}
            </button>
          </div>

          {/* Tarjeta 4 — email opcional */}
          <div data-card className={`${styles.calcCard} ${styles.vgOutline}`}>
            <OptionalPerk onLead={onLead} />
          </div>

          <p className={styles.calcNote}>
            ¿Tienes una enfermedad renal diagnosticada? Consulta con tu médico antes de cambiar cuánta proteína comes.
          </p>
          <button type="button" className={styles.calcRestart} onClick={onRestart}>
            ← Volver a calcular
          </button>
        </div>
      </div>
    </div>
  );
}
