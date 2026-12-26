import { getFilesPath } from "@/config/paths";
import { CodeView } from "@/features/editor/types/code-view";
import { type LineRange, getRangeParam } from "@/utils/line-range";

export function parseView(value: string | null): CodeView {
  return Object.values(CodeView).find((view: CodeView): boolean => view === value) ?? CodeView.CODE;
}

export function makeFileParams(path: string, range: LineRange | null, view: CodeView, isAllEdited: boolean): Record<string, string> {
  const params: Record<string, string> = { path: path };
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
  return getFilesPath(branch, makeFileParams(path, range, view, isAllEdited));
}
