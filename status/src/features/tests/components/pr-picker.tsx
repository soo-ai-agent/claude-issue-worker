import type { ChangeEvent, JSX } from "react";

import type { IssueOfPull } from "@/features/logs/types";
import type { PrChoice } from "@/features/tests/hooks/use-picked-pr";
import styles from "./tests.module.css";

interface PrPickerProps {
  prs: number[];
  choice: PrChoice;
  findIssueOfPull: IssueOfPull;
  onPick: (pr: number) => void;
}

export function PrPicker({ prs, choice, findIssueOfPull, onPick }: PrPickerProps): JSX.Element {
  const pickedValue: string = choice.kind === "picked" ? String(choice.pr) : "";
  return (
    <label className={styles.picker}>
      PR
      <select value={pickedValue} onChange={(event: ChangeEvent<HTMLSelectElement, HTMLSelectElement>): void => onPick(Number(event.target.value))}>
        {pickedValue === "" ? (
          <option value="" disabled>
            고르기
          </option>
        ) : (
          <></>
        )}
        {prs.map(
          (pr: number): JSX.Element => (
            <option key={pr} value={pr}>
              {makeOptionText(pr, findIssueOfPull(pr))}
            </option>
          ),
        )}
      </select>
    </label>
  );
}

function makeOptionText(pr: number, issue: number | null): string {
  return issue === null ? `#${pr}` : `#${pr} · 이슈 #${issue}`;
}
