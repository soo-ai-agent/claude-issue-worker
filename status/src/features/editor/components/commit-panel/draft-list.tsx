import type { JSX } from "react";
import { Link } from "react-router-dom";

import { Button } from "@/components/ui/button";
import styles from "@/features/editor/components/commit-panel.module.css";

interface DraftListProps {
  readonly paths: readonly string[];
  readonly conflicts: readonly string[];
  readonly getHref: (path: string, isDiff: boolean) => string;
  readonly onRevert: (path: string) => void;
}

export function DraftList({paths, conflicts, getHref, onRevert}: DraftListProps): JSX.Element {
  return (
    <ul className={styles.files}>
      {paths.map((path: string): JSX.Element => (
        <li key={path}>
          <Link className={styles.file} to={getHref(path, false)}><code>{path}</code></Link>
          {conflicts.includes(path) ? <span className={styles.conflict}>그 사이 바뀜</span> : <></>}
          <Link className={styles.action} to={getHref(path, true)}>바뀐 곳 보기</Link>
          <Button className={styles.action} onClick={(): void => onRevert(path)}>
            되돌리기<span className="sr-only"> — {path}</span>
          </Button>
        </li>
      ))}
    </ul>
  );
}
