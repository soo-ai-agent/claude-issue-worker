import { type Location, useLocation, useSearchParams } from "react-router-dom";

import { CodeView } from "@/features/editor/types/code-view";
import { parseView } from "@/features/editor/utils/code-path";
import { type LineRange, parseRangeParam } from "@/utils/line-range";

export interface FileAddress {
  readonly branchParam: string | null;
  readonly path: string | null;
  readonly view: CodeView;
  readonly isAllEdited: boolean;
  readonly range: LineRange | null;
  readonly jumpKey: string | undefined;
  readonly open: (path: string, view: CodeView, isAll: boolean) => void;
}

export function useFileAddress(): FileAddress {
  const [searchParams, setSearchParams]: ReturnType<typeof useSearchParams> = useSearchParams();
  const location: Location<{ readonly jump?: boolean } | null> = useLocation();
  const branchParam: string | null = searchParams.get("branch");

  function open(path: string, view: CodeView, isAllEdited: boolean): void {
    setSearchParams({
      ...(branchParam === null ? {} : { branch: branchParam }),
      path: path,
      ...(view === CodeView.CODE ? {} : { view: view }),
      ...(isAllEdited ? { scope: "all" } : {}),
    });
  }

  return {
    branchParam: branchParam,
    path: searchParams.get("path"),
    view: parseView(searchParams.get("view")),
    isAllEdited: searchParams.get("scope") === "all",
    range: parseRangeParam(searchParams.get("lines")),
    jumpKey: location.state?.jump === true ? location.key : undefined,
    open: open,
  };
}
