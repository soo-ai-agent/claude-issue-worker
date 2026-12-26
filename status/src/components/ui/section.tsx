import { type JSX, type ReactNode, useId } from "react";

import styles from "./section.module.css";

interface SectionProps {
  readonly title: string;
  readonly description?: ReactNode;
  readonly actions?: ReactNode;
  readonly card?: boolean;
  readonly divided?: boolean;
  readonly headingLevel?: 3 | 4;
  readonly id?: string;
  readonly hideTitle?: boolean;
  readonly children: ReactNode;
}

export function Section({ title, description, actions, card = true, divided = false, headingLevel = 3, id, hideTitle = false, children }: SectionProps): JSX.Element {
  const titleId: string = useId();
  const Heading: "h3" | "h4" = headingLevel === 4 ? "h4" : "h3";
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
          <Heading id={titleId} className={hideTitle ? "sr-only" : styles.title}>{title}</Heading>
          {description === undefined ? null : <p className={styles.description}>{description}</p>}
        </div>
        {actions === undefined ? null : <div className={styles.actions}>{actions}</div>}
      </header>
      {children}
    </section>
  );
}
