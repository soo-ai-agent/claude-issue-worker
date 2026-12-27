import { type KeyboardEvent, type RefCallback, useRef } from "react";

import { RepoRow } from "@/features/skills/components/repo-row";
import type { RankedCandidate } from "@/features/skills/types/ranked-candidate";
import styles from "./source-picker.module.css";

interface RepoListProps {
  readonly rows: readonly RankedCandidate[];
  readonly onPick: (repo: string) => void;
}

export function RepoList({ rows, onPick }: RepoListProps) {
  const rowButtonsRef = useRef<Map<string, HTMLButtonElement>>(new Map());

  function saveRowButton(fullName: string): RefCallback<HTMLButtonElement> {
    return (button) => {
      if (button !== null) {
        rowButtonsRef.current.set(fullName, button);
      }
      return () => {
        rowButtonsRef.current.delete(fullName);
      };
    };
  }

  function moveFocus(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") {
      return;
    }
    const nextIndex = event.key === "ArrowDown" ? index + 1 : index - 1;
    const nextName = rows[nextIndex]?.fullName ?? "";
    const nextButton = rowButtonsRef.current.get(nextName);
    if (nextButton !== undefined) {
      event.preventDefault();
      nextButton.focus();
    }
  }

  return (
    <ul className={styles.repos} aria-label="고를 수 있는 저장소">
      {rows.map((candidate, index) => (
        <RepoRow
          key={candidate.fullName}
          candidate={candidate}
          buttonRef={saveRowButton(candidate.fullName)}
          onPick={onPick}
          onKeyDown={(event) => moveFocus(event, index)}
        />
      ))}
    </ul>
  );
}
