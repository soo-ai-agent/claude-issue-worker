import { useLocation, useSearchParams } from "react-router";

import { CodeView } from "@/features/editor/types";
import { makeFileParams } from "@/features/editor/utils/code-path";
import { parseRangeParam } from "@/utils/line-range";

export function useFileAddress() {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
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
