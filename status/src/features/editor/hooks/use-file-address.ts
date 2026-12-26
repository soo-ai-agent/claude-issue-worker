import { type Location, useLocation, useSearchParams } from "react-router-dom";

import { CodeView } from "@/features/editor/types/code-view";
import { parseView } from "@/features/editor/utils/code-path";
import { type LineRange, parseRangeParam } from "@/utils/line-range";

/** 「파일」 화면의 주소가 가리키는 파일과 보는 방식입니다. */
export interface FileAddress {
  // 주소에 적힌 브랜치. 파일을 바꿔도 주소에 그대로 남긴다. 적혀 있지 않으면 null
  readonly branchParam: string | null;
  readonly path: string | null;
  readonly view: CodeView;
  // 「영향 범위」의 가운데에 내가 고친 파일을 모두 둘지
  readonly isAll: boolean;
  readonly range: LineRange | null;
  // 주소가 지금과 같아도 그 줄로 화면을 옮기라는 표시(「보낸 수정 요청」의 링크가 붙인다). 없으면 undefined
  readonly jumpKey: string | undefined;
  readonly open: (path: string, view: CodeView, isAll: boolean) => void;
}

export function useFileAddress(): FileAddress {
  const [searchParams, setSearchParams]: ReturnType<typeof useSearchParams> = useSearchParams();
  const location: Location<{ readonly jump?: boolean } | null> = useLocation();
  const branchParam: string | null = searchParams.get("branch");

  function open(path: string, view: CodeView, isAll: boolean): void {
    setSearchParams({
      ...(branchParam === null ? {} : { branch: branchParam }),
      path: path,
      ...(view === CodeView.CODE ? {} : { view: view }),
      ...(isAll ? { scope: "all" } : {}),
    });
  }

  return {
    branchParam: branchParam,
    path: searchParams.get("path"),
    view: parseView(searchParams.get("view")),
    isAll: searchParams.get("scope") === "all",
    range: parseRangeParam(searchParams.get("lines")),
    jumpKey: location.state?.jump === true ? location.key : undefined,
    open: open,
  };
}
