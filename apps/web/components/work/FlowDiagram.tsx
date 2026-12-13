import styles from "./FlowDiagram.module.css";

/** Data-flow diagram rendered from the project's recorded architecture stages. */
export function FlowDiagram({ steps, label }: { steps: string[]; label: string }) {
  return (
    <figure className={styles.figure}>
      <ol className={styles.flow} aria-label={label}>
        {steps.map((s, i) => (
          <li key={s} className={styles.step}>
            <span className={styles.n}>{i + 1}</span>
            <span>{s}</span>
          </li>
        ))}
      </ol>
      <figcaption className={styles.caption}>{label}</figcaption>
    </figure>
  );
}
