import { useSearchParams } from "react-router-dom";

export interface PickedPr {
  // 목록이 비었으면 null
  readonly picked: number | null;
  readonly pick: (pr: number) => void;
}

/** 주소의 ?pr= 로 고른 PR 입니다. 없거나 목록에 없으면 첫 PR 이에요. */
export function usePickedPr(prs: readonly number[]): PickedPr {
  const [searchParams, setSearchParams]: ReturnType<typeof useSearchParams> = useSearchParams();
  const asked: number = Number(searchParams.get("pr"));
  const picked: number | null = prs.includes(asked) ? asked : prs[0] ?? null;

  function pick(pr: number): void {
    setSearchParams({ pr: String(pr) }, { replace: true });
  }

  return { picked: picked, pick: pick };
}
