import styles from './Calculadora.module.css';
import logo from '../../assets/vaggo/logo-green.svg';
import figure from '../../assets/vaggo/isotipo-green.svg';
import star from '../../assets/vaggo/star-orange.svg';

// Intro en el lenguaje de las piezas de promo del brandbook: bloque de color pleno,
// Poppins en mayúsculas y la cápsula delineada como palabra de acento.
export function CalcIntro({ onStart }) {
  return (
    <div className={`${styles.calcStage} ${styles.vgStageSky}`}>
      <div className={`${styles.calcScroll} ${styles.calcIntroScroll}`}>
        <div className={styles.vgBrandRow}>
          <img src={logo} alt="VAGGO" className={styles.vgLogo} />
          <span className={styles.vgEyebrow}>Calculadora de proteína</span>
        </div>

        <div className={styles.vgIntroHero}>
          <h1 className={styles.vgDisplay}>
            ¿Cuánta proteína necesitas? <span className={styles.vgPill}>sin drama</span>
          </h1>
          <div className={styles.vgIntroArt} aria-hidden="true">
            <img src={star} alt="" className={styles.vgStar} />
            <img src={figure} alt="" className={styles.vgFigure} />
          </div>
        </div>

        <p className={styles.vgLead}>
          Tu número diario según tu objetivo y tu edad. Con la cuenta y los estudios a la vista.
        </p>

        <p className={styles.vgMeta}>2 pasos · 1 minuto · sin registro</p>

        <button type="button" className={styles.calcCta} onClick={onStart}>
          Calcular mi número <span aria-hidden="true">→</span>
        </button>
      </div>
    </div>
  );
}
