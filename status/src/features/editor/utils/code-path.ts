import { CodeView } from "@/features/editor/types";
import { getRangeParam, type LineRange } from "@/utils/line-range";

export function makeFileParams(branch: string, path: string, view: CodeView, isAllEdited: boolean): URLSearchParams {
  const params: URLSearchParams = new URLSearchParams({ path });
  if (view !== CodeView.CODE) {
    params.set("view", view);
  }
  if (isAllEdited) {
    params.set("scope", "all");
  }
  if (branch !== "") {
    params.set("branch", branch);
  }
  return params;
}

export function getCodePath(branch: string, path: string, view: CodeView = CodeView.CODE, isAllEdited: boolean = false): string {
  return `/files?${makeFileParams(branch, path, view, isAllEdited)}`;
}

export function getCodeRangePath(branch: string, path: string, range: LineRange): string {
  return `${getCodePath(branch, path)}&lines=${getRangeParam(range)}`;
}
