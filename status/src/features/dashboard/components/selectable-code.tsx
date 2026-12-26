import { Fragment, type JSX, type KeyboardEvent, type MouseEvent, type RefObject, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { CodeRequestForm, type FormFocus } from "@/features/dashboard/components/code-request-form";
import { type CodeRow, getCodeInRange, getPickedRange } from "@/features/dashboard/utils/code-request";
import { type LineRange, getRangeLabel, getRangeParam } from "@/utils/line-range";
import type { IssueDetail } from "@/types/issue-detail";
import styles from "@/components/ui/selectable-code.module.css";

export interface SelectableCodeProps {
  readonly detail: IssueDetail;
  readonly path: string;
  readonly codeVersion: string;
  readonly rows: readonly CodeRow[];
  readonly label: string;
  readonly range: LineRange | null;
  readonly onRangeChange: (range: LineRange | null) => void;
}

export function SelectableCode({ detail, path, codeVersion, rows, label, range, onRangeChange }: SelectableCodeProps): JSX.Element {
  const [requestText, setRequestText] = useState<string>("");
  const [openedBy, setOpenedBy] = useState<FormFocus>("field");
  const numberButtonsRef: RefObject<Map<number, HTMLButtonElement>> = useRef<Map<number, HTMLButtonElement>>(new Map());
  const canPick: boolean = detail.issue.state === "open";
  const hasLine = (line: number): boolean => rows.some((row: CodeRow): boolean => row.lineNumber === line);
  const foundRange: LineRange | null = range !== null && hasLine(range.start) && hasLine(range.end) ? range : null;
  const tabStopLine: number | null = foundRange?.start ?? rows.find((row: CodeRow): boolean => row.lineNumber !== null)?.lineNumber ?? null;

  function pickLine(event: MouseEvent<HTMLButtonElement>, line: number): void {
    setOpenedBy("field");
    onRangeChange(getPickedRange(foundRange, line, event.shiftKey));
  }

  function saveNumberButton(index: number, button: HTMLButtonElement | null): void {
    if (button === null) {
      numberButtonsRef.current.delete(index);
    } else {
      numberButtonsRef.current.set(index, button);
    }
  }

  function closeForm(): void {
    const startIndex: number = rows.findIndex((row: CodeRow): boolean => row.lineNumber === foundRange?.start);
    onRangeChange(null);
    numberButtonsRef.current.get(startIndex)?.focus();
  }

  function makeGrowHandler(newRange: LineRange, growButton: FormFocus): (() => void) | null {
    if (!hasLine(newRange.start) || !hasLine(newRange.end)) {
      return null;
    }
    return (): void => {
      setOpenedBy(growButton);
      onRangeChange(newRange);
    };
  }

  function moveFocusByArrow(event: KeyboardEvent<HTMLButtonElement>, index: number): void {
    const step: number = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    if (step === 0) {
      return;
    }
    const buttonIndexes: number[] = [...numberButtonsRef.current.keys()].toSorted((a: number, b: number): number => a - b);
    const nextButton: HTMLButtonElement | null = numberButtonsRef.current.get(buttonIndexes[buttonIndexes.indexOf(index) + step] ?? -1) ?? null;
    if (nextButton !== null) {
      event.preventDefault();
      nextButton.focus();
    }
  }

  return (
    <div className={styles.code} role="group" aria-label={label}>
      <p className="sr-only" role="status">
        {foundRange === null ? "" : `${getRangeLabel(foundRange)}을 골랐어요. 바로 아래 칸에 어떻게 고칠지 적어 주세요.`}
      </p>
      {range !== null && foundRange === null
        ? <p className={styles.missing} role="status">그 뒤로 코드가 바뀌어 {getRangeLabel(range)}을 찾지 못했어요. 지금 코드에서 다시 골라 주세요.</p>
        : null}
      {rows.map((row: CodeRow, index: number): JSX.Element => {
        const isPicked: boolean = foundRange !== null && row.lineNumber !== null && row.lineNumber >= foundRange.start && row.lineNumber <= foundRange.end;
        return (
          <Fragment key={index}>
            <div className={styles.row} data-diff={row.kind} data-picked={isPicked ? "" : undefined}>
              {row.lineNumber === null || !canPick
                ? (
                  <span className={styles.number} data-line={row.lineNumber ?? undefined}>{row.lineNumber}</span>
                )
                : (
                  <Button
                    ref={(button: HTMLButtonElement | null): void => saveNumberButton(index, button)}
                    className={styles.number}
                    data-line={row.lineNumber}
                    tabIndex={row.lineNumber === tabStopLine ? 0 : -1}
                    aria-label={`${row.lineNumber}번째 줄 고르기`}
                    aria-pressed={isPicked}
                    onClick={(event: MouseEvent<HTMLButtonElement>): void => pickLine(event, row.lineNumber ?? 0)}
                    onKeyDown={(event: KeyboardEvent<HTMLButtonElement>): void => moveFocusByArrow(event, index)}
                  >
                    {row.lineNumber}
                  </Button>
                )}
              <span className={styles.text}>{row.shownText}</span>
            </div>
            {foundRange !== null && row.lineNumber === foundRange.end
              ? (
                <CodeRequestForm
                  key={getRangeParam(foundRange)}
                  detail={detail}
                  path={path}
                  range={foundRange}
                  codeVersion={codeVersion}
                  lines={getCodeInRange(rows, foundRange)}
                  text={requestText}
                  onTextChange={setRequestText}
                  focus={openedBy}
                  onGrowUp={makeGrowHandler({ start: foundRange.start - 1, end: foundRange.end }, "up")}
                  onGrowDown={makeGrowHandler({ start: foundRange.start, end: foundRange.end + 1 }, "down")}
                  onClose={closeForm}
                />
              )
              : null}
          </Fragment>
        );
      })}
    </div>
  );
}
