import { useSearchParams } from "react-router-dom";

export interface PickedPr {
  picked: number | null;
  missing: number | null;
  pick: (pr: number) => void;
}

export function usePickedPr(prs: readonly number[]): PickedPr {
  const [searchParams, setSearchParams] = useSearchParams();
  const prInAddress: number | null = readPr(searchParams.get("pr"));

  function pick(pr: number): void {
    setSearchParams({ pr: String(pr) }, { replace: true });
  }

  if (prInAddress === null || prs.length === 0) {
    return { picked: prs[0] ?? null, missing: null, pick };
  }
  if (prs.includes(prInAddress)) {
    return { picked: prInAddress, missing: null, pick };
  }
  // 다른 PR 을 대신 고르면 남의 기록을 이 PR 의 것으로 알게 된다
  return { picked: null, missing: prInAddress, pick };
}

function readPr(text: string | null): number | null {
  const pr: number = Number(text);
  const isPrNumber: boolean = Number.isInteger(pr) && pr > 0;
  return isPrNumber ? pr : null;
}
