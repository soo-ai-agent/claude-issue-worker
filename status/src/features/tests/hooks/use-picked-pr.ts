import { useSearchParams, type SetURLSearchParams } from "react-router";

export type PrChoice = { kind: "none" } | { kind: "picked"; pr: number } | { kind: "missing"; pr: number };

export interface PickedPr {
  choice: PrChoice;
  pick: (pr: number) => void;
}

export function usePickedPr(prs: readonly number[]): PickedPr {
  const [searchParams, setSearchParams]: [URLSearchParams, SetURLSearchParams] = useSearchParams();
  const prInAddress: number = Number(searchParams.get("pr"));
  const isPrNumber: boolean = Number.isInteger(prInAddress) && prInAddress > 0;

  function pick(pr: number): void {
    setSearchParams({ pr: String(pr) }, { replace: true });
  }

  return { choice: choosePr(), pick };

  function choosePr(): PrChoice {
    if (prs.length === 0) {
      return { kind: "none" };
    }
    if (!isPrNumber) {
      return { kind: "picked", pr: prs[0] };
    }
    // 다른 PR 을 대신 고르면 남의 기록을 이 PR 의 것으로 알게 된다
    return { kind: prs.includes(prInAddress) ? "picked" : "missing", pr: prInAddress };
  }
}
