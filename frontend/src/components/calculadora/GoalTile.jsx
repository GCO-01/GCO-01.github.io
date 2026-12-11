import styles from './Calculadora.module.css';

// g/kg alineados con BASE_COEF (recomp/lose = 1.3, Wycherley 2012). El dato breve
// enseña algo en el mismo momento en que el usuario elige.
const TILE_META = {
  muscle:   { title: 'Ganar músculo',  desc: 'Más fuerza y más masa muscular', stat: '1.6 g/kg' },
  recomp:   { title: 'Recomposición',  desc: 'Menos grasa, más músculo',       stat: '1.3 g/kg' },
  lose:     { title: 'Perder grasa',   desc: 'Bajar sin perder músculo',       stat: '1.3 g/kg' },
  maintain: { title: 'Sentirme bien',  desc: 'Cuidar mi salud y energía',      stat: '1.4 g/kg' },
};

export function GoalTile({ id, active, onSelect }) {
  const meta = TILE_META[id];

  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      aria-pressed={active}
      className={[
        styles.calcGoalTile,
        active ? styles.calcGoalTileActive : '',
      ].join(' ')}
      onClick={() => onSelect(id)}
    >
      <span className={styles.calcGoalStat}>{meta.stat}</span>
      <p className={styles.calcGoalLabel}>{meta.title}</p>
      <p className={styles.calcGoalDesc}>{meta.desc}</p>
    </button>
  );
}
