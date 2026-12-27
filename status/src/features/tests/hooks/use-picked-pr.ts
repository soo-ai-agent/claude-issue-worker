import { useSearchParams } from "react-router-dom";

interface PickedPr {
  picked: number | null;
  pick: (pr: number) => void;
}

// 고른 PR 은 주소에 적는다. 예: /tests/captures?pr=12
export function usePickedPr(prs: number[]): PickedPr {
  const [searchParams, setSearchParams] = useSearchParams();
  const prInAddress = Number(searchParams.get("pr"));

  function pick(pr: number) {
    setSearchParams({ pr: String(pr) }, { replace: true });
  }

  if (prs.includes(prInAddress)) {
    return { picked: prInAddress, pick };
  }
  // 주소에 없거나 목록에 없는 PR 이면 맨 앞의 PR 을 고른다
  return { picked: prs[0] ?? null, pick };
}
