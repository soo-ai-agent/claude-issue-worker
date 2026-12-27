import { useSearchParams } from "react-router-dom";

export interface PickedPr {
  readonly picked: number | null;
  readonly pick: (pr: number) => void;
}

export function usePickedPr(prs: readonly number[]): PickedPr {
  const [searchParams, setSearchParams] = useSearchParams();
  const asked = Number(searchParams.get("pr"));
  const picked = prs.includes(asked) ? asked : prs[0] ?? null;

  function pick(pr: number) {
    setSearchParams({ pr: String(pr) }, { replace: true });
  }

  return { picked: picked, pick: pick };
}
