import { Fragment, type JSX, type KeyboardEvent, type MouseEvent, type RefObject, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { CodeRequestForm, type FormFocus } from "@/features/dashboard/components/code-request-form";
import { type CodeRow, getCodeInRange, getPickedRange } from "@/features/dashboard/utils/code-request";
import { type LineRange, rangeLabel, rangeParam } from "@/utils/line-range";
import type { IssueDetail } from "@/types/issue-detail";
import styles from "@/components/ui/selectable-code.module.css";

export interface SelectableCodeProps {
  readonly detail: IssueDetail;
  readonly path: string;
  readonly base: string;
  readonly rows: readonly CodeRow[];
  readonly label: string;
  readonly range: LineRange | null;
  readonly onRangeChange: (range: LineRange | null) => void;
}

export function SelectableCode({ detail, path, base, rows, label, range, onRangeChange }: SelectableCodeProps): JSX.Element {
  const [text, setText] = useState<string>("");
  const [openedBy, setOpenedBy] = useState<FormFocus>("field");
  const numberRefs: RefObject<Map<number, HTMLButtonElement>> = useRef<Map<number, HTMLButtonElement>>(new Map());
  const canPick: boolean = detail.issue.state === "open";
  const hasLine = (line: number): boolean => rows.some((row: CodeRow): boolean => row.lineNumber === line);
  const shown: LineRange | null = range !== null && hasLine(range.start) && hasLine(range.end) ? range : null;
  const tabLine: number | null = shown?.start ?? rows.find((row: CodeRow): boolean => row.lineNumber !== null)?.lineNumber ?? null;

  function pick(event: MouseEvent<HTMLButtonElement>, line: number): void {
    setOpenedBy("field");
    onRangeChange(getPickedRange(shown, line, event.shiftKey));
  }

  function keepNumber(index: number, button: HTMLButtonElement | null): void {
    if (button === null) {
      numberRefs.current.delete(index);
    } else {
      numberRefs.current.set(index, button);
    }
  }

  function close(): void {
    const startIndex: number = rows.findIndex((row: CodeRow): boolean => row.lineNumber === shown?.start);
    onRangeChange(null);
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

  function moveByArrow(event: KeyboardEvent<HTMLButtonElement>, index: number): void {
    const step: number = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    if (step === 0) {
      return;
    }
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
        const isPicked: boolean = shown !== null && row.lineNumber !== null && row.lineNumber >= shown.start && row.lineNumber <= shown.end;
        return (
          <Fragment key={index}>
            <div className={styles.row} data-diff={row.kind} data-picked={isPicked ? "" : undefined}>
              {row.lineNumber === null || !canPick
                ? (
                  <span className={styles.number} data-line={row.lineNumber ?? undefined}>{row.lineNumber}</span>
                )
                : (
                  <Button
                    ref={(button: HTMLButtonElement | null): void => keepNumber(index, button)}
                    className={styles.number}
                    data-line={row.lineNumber}
                    tabIndex={row.lineNumber === tabLine ? 0 : -1}
                    aria-label={`${row.lineNumber}번째 줄 고르기`}
                    aria-pressed={isPicked}
                    onClick={(event: MouseEvent<HTMLButtonElement>): void => pick(event, row.lineNumber ?? 0)}
                    onKeyDown={(event: KeyboardEvent<HTMLButtonElement>): void => moveByArrow(event, index)}
                  >
                    {row.lineNumber}
                  </Button>
                )}
              <span className={styles.text}>{row.shownText}</span>
            </div>
            {shown !== null && row.lineNumber === shown.end
              ? (
                <CodeRequestForm
                  key={rangeParam(shown)}
                  detail={detail}
                  path={path}
                  range={shown}
                  base={base}
                  lines={getCodeInRange(rows, shown)}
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
