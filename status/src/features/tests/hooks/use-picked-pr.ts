import { useSearchParams } from "react-router-dom";

interface PickedPr {
  // 지금 보는 PR. 볼 PR 이 없으면 null
  picked: number | null;
  // 주소에 적힌 PR 이 목록에 없을 때 그 번호. 이때 picked 는 null 이다
  missing: number | null;
  pick: (pr: number) => void;
}

// 고른 PR 은 주소에 적는다. 예: /tests/captures?pr=12
export function usePickedPr(prs: number[]): PickedPr {
  const [searchParams, setSearchParams] = useSearchParams();
  const prInAddress = readPr(searchParams.get("pr"));

  function pick(pr: number) {
    setSearchParams({ pr: String(pr) }, { replace: true });
  }

  // 주소에 PR 이 없으면 맨 앞의 PR 을 고른다. 목록이 비었으면 화면이 「아직 하나도 없어요」를 알리므로 따로 알리지 않는다
  if (prInAddress === null || prs.length === 0) {
    return { picked: prs[0] ?? null, missing: null, pick };
  }
  if (prs.includes(prInAddress)) {
    return { picked: prInAddress, missing: null, pick };
  }
  // 다른 PR 을 대신 고르면 남의 기록을 이 PR 의 것으로 알게 된다. 고르지 않고 화면이 없다고 알리게 한다
  return { picked: null, missing: prInAddress, pick };
}

// 주소에 적힌 PR 번호. 적지 않았거나 번호가 아니면 null
function readPr(text: string | null): number | null {
  const pr = Number(text);
  const isPrNumber = Number.isInteger(pr) && pr > 0;
  return isPrNumber ? pr : null;
}
