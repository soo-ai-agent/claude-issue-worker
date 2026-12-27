import { useSearchParams } from "react-router-dom";

export interface PickedPr {
  picked: number | null;
  pick: (pr: number) => void;
}

export function usePickedPr(prs: number[]): PickedPr {
  const [searchParams, setSearchParams] = useSearchParams();
  const asked = Number(searchParams.get("pr"));
  const picked = prs.includes(asked) ? asked : (prs[0] ?? null);

  function pick(pr: number) {
    setSearchParams({ pr: String(pr) }, { replace: true });
  }

  return { picked, pick };
}
