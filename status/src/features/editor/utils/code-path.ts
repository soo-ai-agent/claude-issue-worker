import { filesPath } from "@/config/paths";
import { CodeView } from "@/features/editor/types/code-view";
import { type LineRange, rangeParam } from "@/utils/line-range";

export function parseView(value: string | null): CodeView {
  return Object.values(CodeView).find((view: CodeView): boolean => view === value) ?? CodeView.CODE;
}

export function getCodePath(branch: string | null, path: string, range: LineRange | null, view: CodeView = CodeView.CODE, isAllEdited: boolean = false): string {
  return filesPath(branch, {
    path: path,
    ...(range === null ? {} : { lines: rangeParam(range) }),
    ...(view === CodeView.CODE ? {} : { view: view }),
    ...(isAllEdited ? { scope: "all" } : {}),
  });
}
