import { Fragment, type JSX, type KeyboardEvent, type MouseEvent, type RefObject, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { CodeRequestForm, type FormFocus } from "@/features/dashboard/components/code-request-form";
import { type CodeRow, codeOfRange, rangeAfterPick } from "@/features/dashboard/utils/code-request";
import { type LineRange, rangeLabel, rangeParam } from "@/utils/line-range";
import type { IssueDetail } from "@/types/issue-detail";
import styles from "@/components/ui/selectable-code.module.css";

export interface SelectableCodeProps {
  readonly detail: IssueDetail;
  readonly path: string;
  // 줄 번호를 센 기준. 커밋의 짧은 번호이거나 "기본 브랜치"
  readonly base: string;
  readonly rows: readonly CodeRow[];
  // 화면 낭독기가 읽을 이 코드의 이름. 예: "a.ts 바뀐 줄"
  readonly label: string;
  readonly range: LineRange | null;
  readonly onRangeChange: (range: LineRange | null) => void;
}

/**
 * 줄 번호를 눌러 고를 수 있는 코드입니다. 커밋 화면의 바뀐 줄에 써요(「파일」 화면은 편집 칸에서 글을 골라요). 고른 범위의 마지막 줄 아래에 요청 칸이 열려요.
 *
 * 코드는 글로만 그립니다. 줄 번호는 버튼이고 Tab 으로는 한 번만 멈춰요. 위아래 화살표로 줄을 옮기고,
 * Shift 를 누른 채 고르면 먼저 고른 줄부터 그 줄까지예요. 닫힌 이슈에서는 줄 번호가 글이라 고를 수 없어요.
 */
export function SelectableCode({ detail, path, base, rows, label, range, onRangeChange }: SelectableCodeProps): JSX.Element {
  const [text, setText] = useState<string>("");
  // 요청 칸이 무엇으로 열렸는지. 범위가 바뀌면 칸을 새로 그리는데, 그때 포커스를 어디에 둘지 정한다
  const [openedBy, setOpenedBy] = useState<FormFocus>("field");
  // 줄 번호 버튼을 줄의 자리(rows 의 index)로 찾는다. 포커스를 옮길 때만 쓰고 그리는 데는 쓰지 않는다
  const numberRefs: RefObject<Map<number, HTMLButtonElement>> = useRef<Map<number, HTMLButtonElement>>(new Map());
  const canPick: boolean = detail.issue.state === "open";
  const hasLine = (line: number): boolean => rows.some((row: CodeRow): boolean => row.line === line);
  // 범위의 끝 줄이 이 코드에 없으면(그 뒤로 코드가 바뀌어 줄 수가 줄었다) 요청 칸을 열 자리가 없다
  const shown: LineRange | null = range !== null && hasLine(range.start) && hasLine(range.end) ? range : null;
  // Tab 으로 들어오면 멈출 줄. 고른 줄이 있으면 그 줄, 없으면 첫 줄
  const tabLine: number | null = shown?.start ?? rows.find((row: CodeRow): boolean => row.line !== null)?.line ?? null;

  function pick(event: MouseEvent<HTMLButtonElement>, line: number): void {
    setOpenedBy("field");
    onRangeChange(rangeAfterPick(shown, line, event.shiftKey));
  }

  function keepNumber(index: number, button: HTMLButtonElement | null): void {
    if (button === null) {
      numberRefs.current.delete(index);
    } else {
      numberRefs.current.set(index, button);
    }
  }

  function close(): void {
    const startIndex: number = rows.findIndex((row: CodeRow): boolean => row.line === shown?.start);
    onRangeChange(null);
    // 칸이 사라지면 포커스가 갈 곳이 없어진다. 고른 줄의 번호로 돌려준다
    numberRefs.current.get(startIndex)?.focus();
  }

  function grow(to: LineRange, by: FormFocus): (() => void) | null {
    if (!hasLine(to.start) || !hasLine(to.end)) {
      return null;
    }
    return (): void => {
      setOpenedBy(by);
      onRangeChange(to);
    };
  }

  // 위아래 화살표로 앞뒤 줄 번호로 옮긴다. 줄 번호가 Tab 으로는 한 번만 멈추므로 줄 사이는 화살표로 다닌다
  function moveByArrow(event: KeyboardEvent<HTMLButtonElement>, index: number): void {
    const step: number = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    if (step === 0) {
      return;
    }
    // 번호 버튼이 있는 줄만 순서대로 센다. 지운 줄에는 번호 버튼이 없다
    const indexes: number[] = [...numberRefs.current.keys()].toSorted((a: number, b: number): number => a - b);
    const next: HTMLButtonElement | null = numberRefs.current.get(indexes[indexes.indexOf(index) + step] ?? -1) ?? null;
    if (next !== null) {
      event.preventDefault();
      next.focus();
    }
  }

  return (
    <div className={styles.code} role="group" aria-label={label}>
      <p className="sr-only" role="status">
        {shown === null ? "" : `${rangeLabel(shown)}을 골랐어요. 바로 아래 칸에 어떻게 고칠지 적어 주세요.`}
      </p>
      {range !== null && shown === null
        ? <p className={styles.missing} role="status">그 뒤로 코드가 바뀌어 {rangeLabel(range)}을 찾지 못했어요. 지금 코드에서 다시 골라 주세요.</p>
        : null}
      {rows.map((row: CodeRow, index: number): JSX.Element => {
        const isPicked: boolean = shown !== null && row.line !== null && row.line >= shown.start && row.line <= shown.end;
        return (
          // 줄에는 id 가 없다(지운 줄은 번호도 없다). 한 코드의 줄은 순서가 바뀌지 않아 자리를 key 로 쓴다
          <Fragment key={index}>
            <div className={styles.row} data-diff={row.kind} data-picked={isPicked ? "" : undefined}>
              {row.line === null || !canPick
                ? (
                  <span className={styles.number} data-line={row.line ?? undefined}>{row.line}</span>
                )
                : (
                  <Button
                    ref={(button: HTMLButtonElement | null): void => keepNumber(index, button)}
                    className={styles.number}
                    data-line={row.line}
                    tabIndex={row.line === tabLine ? 0 : -1}
                    aria-label={`${row.line}번째 줄 고르기`}
                    aria-pressed={isPicked}
                    onClick={(event: MouseEvent<HTMLButtonElement>): void => pick(event, row.line ?? 0)}
                    onKeyDown={(event: KeyboardEvent<HTMLButtonElement>): void => moveByArrow(event, index)}
                  >
                    {row.line}
                  </Button>
                )}
              <span className={styles.text}>{row.text}</span>
            </div>
            {shown !== null && row.line === shown.end
              ? (
                <CodeRequestForm
                  // 범위가 바뀌면 새 칸이다. 앞 범위로 보낸 결과 문장이 남지 않는다
                  key={rangeParam(shown)}
                  detail={detail}
                  path={path}
                  range={shown}
                  base={base}
                  lines={codeOfRange(rows, shown)}
                  text={text}
                  onTextChange={setText}
                  focus={openedBy}
                  onGrowUp={grow({ start: shown.start - 1, end: shown.end }, "up")}
                  onGrowDown={grow({ start: shown.start, end: shown.end + 1 }, "down")}
                  onClose={close}
                />
              )
              : null}
          </Fragment>
        );
      })}
    </div>
  );
}
