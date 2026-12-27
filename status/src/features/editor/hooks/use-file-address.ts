import { useLocation, useSearchParams } from "react-router-dom";

import { CodeView } from "@/features/editor/types";
import { makeFileParams } from "@/features/editor/utils/code-path";
import { parseRangeParam } from "@/utils/line-range";

// 「파일」 화면의 주소를 읽는다. 예: /files?branch=develop&path=src/cart.js&lines=3-5&view=diff
export function useFileAddress() {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const branch = searchParams.get("branch");
  const viewParam = searchParams.get("view");
  // 줄로 바로 가는 링크를 눌렀을 때만 값이 있고, 누를 때마다 달라진다
  const jumpKey: string | undefined = location.state?.jump === true ? location.key : undefined;

  function open(path: string, view: CodeView, isAllEdited: boolean) {
    const fileParams = makeFileParams(path, null, view, isAllEdited);
    setSearchParams(branch === null ? fileParams : { branch, ...fileParams });
  }

  return {
    branch,
    path: searchParams.get("path"),
    view: Object.values(CodeView).find((view) => view === viewParam) ?? CodeView.CODE,
    // 영향 범위의 가운데에 내가 고친 파일을 모두 둔다
    isAllEdited: searchParams.get("scope") === "all",
    range: parseRangeParam(searchParams.get("lines")),
    jumpKey,
    open,
  };
}
