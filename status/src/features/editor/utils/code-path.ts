import { CodeView } from "@/features/editor/types";
import { getRangeParam, type LineRange } from "@/utils/line-range";

export function makeFileParams(path: string, range: LineRange | null, view: CodeView, isAllEdited: boolean): Record<string, string> {
  const params: Record<string, string> = { path };
  if (range !== null) {
    params.lines = getRangeParam(range);
  }
  if (view !== CodeView.CODE) {
    params.view = view;
  }
  if (isAllEdited) {
    params.scope = "all";
  }
  return params;
}

export function getCodePath(branch: string | null, path: string, range: LineRange | null, view: CodeView = CodeView.CODE, isAllEdited: boolean = false): string {
  const query: URLSearchParams = new URLSearchParams(makeFileParams(path, range, view, isAllEdited));
  if (branch !== null) {
    query.set("branch", branch);
  }
  return `/files?${query}`;
}
