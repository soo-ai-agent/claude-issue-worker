import { type Location, useLocation, useSearchParams } from "react-router-dom";

import type { CodeView } from "@/features/editor/types/code-view";
import { makeFileParams, parseView } from "@/features/editor/utils/code-path";
import { type LineRange, parseRangeParam } from "@/utils/line-range";

export interface FileAddress {
  readonly branchParam: string | null;
  readonly path: string | null;
  readonly view: CodeView;
  readonly isAllEdited: boolean;
  readonly range: LineRange | null;
  readonly jumpKey: string | undefined;
  readonly open: (path: string, view: CodeView, isAllEdited: boolean) => void;
}

export function useFileAddress(): FileAddress {
  const [searchParams, setSearchParams]: ReturnType<typeof useSearchParams> = useSearchParams();
  const location: Location<{ readonly jump?: boolean } | null> = useLocation();
  const branchParam: string | null = searchParams.get("branch");

  function open(path: string, view: CodeView, isAllEdited: boolean): void {
    const branchParams: Record<string, string> = branchParam === null ? {} : { branch: branchParam };
    setSearchParams({ ...branchParams, ...makeFileParams(path, null, view, isAllEdited) });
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
