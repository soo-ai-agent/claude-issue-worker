import { filesPath } from "@/config/paths";
import { CodeView } from "@/features/editor/types/code-view";
import { type LineRange, rangeParam } from "@/utils/line-range";

/** 주소의 view 값을 읽습니다. 예전 주소의 view=read, view=edit 과 view 없는 주소는 모두 「코드」로 열어요. */
export function parseView(value: string | null): CodeView {
  return Object.values(CodeView).find((view: CodeView): boolean => view === value) ?? CodeView.CODE;
}

/**
 * 「파일」 화면에서 파일 하나를 여는 주소입니다.
 *
 * @param branch - 주소에 적힌 브랜치 그대로. 기본 브랜치를 주소 없이 보고 있으면 null.
 * @param range - 가리킬 줄. 없으면 null.
 * @param isAll - 「영향 범위」의 가운데에 내가 고친 파일을 모두 둘지.
 */
export function codePath(branch: string | null, path: string, range: LineRange | null, view: CodeView = CodeView.CODE, isAll: boolean = false): string {
  return filesPath(branch, {
    path: path,
    ...(range === null ? {} : { lines: rangeParam(range) }),
    ...(view === CodeView.CODE ? {} : { view: view }),
    ...(isAll ? { scope: "all" } : {}),
  });
}
