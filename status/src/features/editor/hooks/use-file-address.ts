import { useLocation, useSearchParams, type Location, type SetURLSearchParams } from "react-router";

import { CodeView } from "@/features/editor/types";
import { makeFileParams } from "@/features/editor/utils/code-path";
import { parseRangeParam, type LineRange } from "@/utils/line-range";

export interface FileAddress {
  branch: string;
  path: string;
  view: CodeView;
  isAllEdited: boolean;
  range: LineRange | null;
  jumpKey: string;
  open: (path: string, view: CodeView, isAllEdited: boolean) => void;
}

export function useFileAddress(): FileAddress {
  const [searchParams, setSearchParams]: [URLSearchParams, SetURLSearchParams] = useSearchParams();
  const location: Location = useLocation();
  const branch: string = searchParams.get("branch") ?? "";
  const viewParam: string = searchParams.get("view") ?? "";

  function open(path: string, view: CodeView, isAllEdited: boolean): void {
    setSearchParams(makeFileParams(branch, path, view, isAllEdited));
  }

  return {
    branch,
    path: searchParams.get("path") ?? "",
    view: Object.values(CodeView).find((view: CodeView): boolean => view === viewParam) ?? CodeView.CODE,
    isAllEdited: searchParams.get("scope") === "all",
    range: parseRangeParam(searchParams.get("lines") ?? ""),
    jumpKey: location.state?.jump === true ? location.key : "",
    open,
  };
}
