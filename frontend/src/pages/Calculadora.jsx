import { useState } from 'react';
import { computeProtein } from '../data/calculadora';
import { CalcIntro } from '../components/calculadora/CalcIntro';
import { CalcForm, STEP_COUNT } from '../components/calculadora/CalcForm';
import { CalcResult } from '../components/calculadora/CalcResult';
import styles from '../components/calculadora/Calculadora.module.css';
import { scrollToTop } from '../lib/scroll';
import { captureLead } from '../lib/leads';

const DEFAULT_STATE = {
  goal: '',
  weight: 70,
  target: 70,
  targetTouched: false, // el peso que buscas sigue al actual hasta que el usuario lo mueve
  age: 'under65',       // derivado de age_range → lo lee computeProtein
  age_range: '',
  training: '',
};

const LAST_STEP = STEP_COUNT - 1; // se deriva del conteo real de pasos del form

export function Calculadora() {
  const [phase, setPhase] = useState('intro');
  const [step, setStep]   = useState(0);
  const [formData, setFormData] = useState(DEFAULT_STATE);

  const result = phase === 'result' ? computeProtein(formData) : null;

  const goPhase = p => { setPhase(p); scrollToTop(); };

  const handleNext = () => {
    if (step < LAST_STEP) {
      setStep(s => s + 1);
      scrollToTop();
    } else {
      goPhase('result');
    }
  };

  const handleBack = () => {
    if (step > 0) {
      setStep(s => s - 1);
      scrollToTop();
    } else {
      goPhase('intro');
    }
  };

  // Captura no bloqueante y OPCIONAL: el resultado nunca depende del email.
  const handleLead = ({ name, email }) => {
    captureLead({
      name,
      email,
      grams: result.grams,
      goal: formData.goal,
      age: formData.age,
      age_range: formData.age_range,
      training: formData.training,
      client_ts: new Date().toISOString(),
    });
  };

  return (
    <div className={styles.page}>
      {phase === 'intro' && (
        <CalcIntro onStart={() => { setStep(0); goPhase('form'); }} />
      )}
      {phase === 'form' && (
        <CalcForm
          step={step}
          formData={formData}
          onChange={setFormData}
          onNext={handleNext}
          onBack={handleBack}
        />
      )}
      {phase === 'result' && result && (
        <CalcResult
          result={result}
          formData={formData}
          onLead={handleLead}
          onRestart={() => { setStep(0); goPhase('form'); }}
        />
      )}
    </div>
  );
}
