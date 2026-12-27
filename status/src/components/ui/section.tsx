import { type ReactNode, useId } from "react";

import styles from "./section.module.css";

interface SectionProps {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  card?: boolean;
  divided?: boolean;
  headingLevel?: 3 | 4;
  id?: string;
  hideTitle?: boolean;
  children: ReactNode;
}

export function Section({
  title,
  description,
  actions,
  card = true,
  divided = false,
  headingLevel = 3,
  id,
  hideTitle = false,
  children,
}: SectionProps) {
  const titleId = useId();
  const Heading = headingLevel === 4 ? "h4" : "h3";
  return (
    <section
      id={id}
      className={styles.section}
      aria-labelledby={titleId}
      data-card={card ? "" : undefined}
      data-divided={!card && divided ? "" : undefined}
      data-level={headingLevel}
    >
      <header className={styles.header}>
        <div className={styles.heading}>
          <Heading id={titleId} className={hideTitle ? "sr-only" : styles.title}>
            {title}
          </Heading>
          {description === undefined ? null : <p className={styles.description}>{description}</p>}
        </div>
        {actions === undefined ? null : <div className={styles.actions}>{actions}</div>}
      </header>
      {children}
    </section>
  );
}
