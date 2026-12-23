import { useSearchParams } from "react-router-dom";

/** 주소의 ?pr= 로 고른 PR 입니다. 없거나 목록에 없으면 첫 PR 이에요. */
export function usePickedPr(prs: readonly number[]): [number | null, (pr: number) => void] {
  const [params, setParams] = useSearchParams();
  const asked: number = Number(params.get("pr"));
  const picked: number | null = prs.includes(asked) ? asked : prs[0] ?? null;
  return [picked, (pr: number): void => setParams({ pr: String(pr) }, { replace: true })];
}
