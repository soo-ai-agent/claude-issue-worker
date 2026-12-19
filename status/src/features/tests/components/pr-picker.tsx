import type { JSX } from "react";
import { useSearchParams } from "react-router-dom";

import styles from "@styles/app/routes/tests/tests.module.css";

/** 주소의 ?pr= 로 고른 PR 입니다. 없거나 목록에 없으면 첫 PR 이에요. */
export function usePickedPr(prs: readonly number[]): [number | null, (pr: number) => void] {
  const [params, setParams] = useSearchParams();
  const asked: number = Number(params.get("pr"));
  const picked: number | null = prs.includes(asked) ? asked : prs[0] ?? null;
  return [picked, (pr: number): void => setParams({ pr: String(pr) }, { replace: true })];
}

export function PrPicker(
  { prs, picked, onPick }: { readonly prs: readonly number[]; readonly picked: number | null; readonly onPick: (pr: number) => void },
): JSX.Element {
  return (
    <label className={styles.picker}>
      PR
      <select value={picked ?? ""} onChange={(event): void => onPick(Number(event.target.value))}>
        {prs.map((pr: number) => <option key={pr} value={pr}>#{pr}</option>)}
      </select>
    </label>
  );
}
