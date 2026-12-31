import { useLocation, useSearchParams } from "react-router";

import { CodeView } from "@/features/editor/types/code-view";
import { makeFileParams } from "@/features/editor/utils/code-path";
import { parseRangeParam } from "@/utils/line-range";

export function useFileAddress() {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const branch: string | null = searchParams.get("branch");
  const viewParam: string | null = searchParams.get("view");
  const jumpKey: string | undefined = location.state?.jump === true ? location.key : undefined;

  function open(path: string, view: CodeView, isAllEdited: boolean): void {
    const fileParams: Record<string, string> = makeFileParams(path, null, view, isAllEdited);
    setSearchParams(branch === null ? fileParams : { branch, ...fileParams });
  }

  return {
    branch,
    path: searchParams.get("path"),
    view: Object.values(CodeView).find((view: CodeView): boolean => view === viewParam) ?? CodeView.CODE,
    isAllEdited: searchParams.get("scope") === "all",
    range: parseRangeParam(searchParams.get("lines")),
    jumpKey,
    open,
  };
}
