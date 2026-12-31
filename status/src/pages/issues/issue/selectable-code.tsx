import { Fragment, type KeyboardEvent, type MouseEvent, useRef, useState, type JSX, type RefObject } from "react";

import { Button } from "@/components/ui/button";
import styles from "@/components/ui/selectable-code.module.css";
import { CodeRequestForm, type FormFocus } from "@/features/dashboard/components/code-request-form";
import { type CodeRow, getCodeInRange, getPickedRange } from "@/features/dashboard/utils/code-rows";
import type { IssueDetail } from "@/types/issue-detail";
import { getRangeLabel, getRangeParam, type LineRange } from "@/utils/line-range";
import baseStyles from "@/components/ui/base.module.css";

interface SelectableCodeProps {
  detail: IssueDetail;
  path: string;
  codeVersion: string;
  rows: CodeRow[];
  label: string;
  range: LineRange | null;
  onRangeChange: (range: LineRange | null) => void;
}

export function SelectableCode({ detail, path, codeVersion, rows, label, range, onRangeChange }: SelectableCodeProps): JSX.Element {
  // 줄을 바꿔 고르면 요청 칸이 새로 열리므로 쓰던 글을 여기서 지킨다
  const [requestText, setRequestText] = useState<string>("");
  const [formFocus, setFormFocus] = useState<FormFocus>("field");
  const numberButtonsRef: RefObject<Map<number, HTMLButtonElement>> = useRef(new Map<number, HTMLButtonElement>());

  const canPick: boolean = detail.issue.state === "open";
  const isRangeFound: boolean = range !== null && hasRange(rows, range);
  const foundRange: LineRange | null = isRangeFound ? range : null;
  const firstLine: number | null | undefined = rows.find((row: CodeRow): boolean => row.lineNumber !== null)?.lineNumber;
  const tabStopLine: number | null | undefined = foundRange?.start ?? firstLine;

  function saveNumberButton(index: number, button: HTMLButtonElement | null): void {
    if (button === null) {
      numberButtonsRef.current.delete(index);
    } else {
      numberButtonsRef.current.set(index, button);
    }
  }

  function pickLine(event: MouseEvent, line: number): void {
    setFormFocus("field");
    onRangeChange(getPickedRange(foundRange, line, event.shiftKey));
  }

  function moveFocusByArrow(event: KeyboardEvent, index: number): void {
    const step: number = getArrowStep(event.key);
    if (step === 0) {
      return;
    }
    let nextIndex: number = index + step;
    while (rows[nextIndex]?.lineNumber === null) {
      nextIndex += step;
    }
    const nextButton: HTMLButtonElement | undefined = numberButtonsRef.current.get(nextIndex);
    if (nextButton !== undefined) {
      event.preventDefault();
      nextButton.focus();
    }
  }

  function closeForm(): void {
    const startIndex: number = rows.findIndex((row: CodeRow): boolean => row.lineNumber === foundRange?.start);
    onRangeChange(null);
    numberButtonsRef.current.get(startIndex)?.focus();
  }

  function makeRangeChange(newRange: LineRange, pressedButton: FormFocus): (() => void) | null {
    if (!hasRange(rows, newRange)) {
      return null;
    }
    return (): void => {
      setFormFocus(pressedButton);
      onRangeChange(newRange);
    };
  }

  return (
    <div className={styles.code} role="group" aria-label={label}>
      <p className={baseStyles.srOnly} role="status">
        {foundRange !== null && `${getRangeLabel(foundRange)}을 골랐어요. 바로 아래 칸에 어떻게 고칠지 적어 주세요.`}
      </p>
      {range !== null && !isRangeFound ? (
        <p className={styles.missing} role="status">
          그 뒤로 코드가 바뀌어 {getRangeLabel(range)}을 찾지 못했어요. 지금 코드에서 다시 골라 주세요.
        </p>
      ) : (
        <></>
      )}
      {rows.map((row: CodeRow, index: number): JSX.Element => {
        const isPicked: boolean = isRowInRange(row, foundRange);
        return (
          <Fragment key={index}>
            <div className={styles.row} data-diff={row.kind} data-picked={isPicked ? "" : undefined}>
              {row.lineNumber === null || !canPick ? (
                <span className={styles.number} data-line={row.lineNumber ?? undefined}>
                  {row.lineNumber}
                </span>
              ) : (
                <LineNumberButton
                  ref={(button: HTMLButtonElement | null): void => saveNumberButton(index, button)}
                  lineNumber={row.lineNumber}
                  isPicked={isPicked}
                  isTabStop={row.lineNumber === tabStopLine}
                  onPick={pickLine}
                  onKeyDown={(event: KeyboardEvent<Element>): void => moveFocusByArrow(event, index)}
                />
              )}
              <span className={styles.text}>{row.shownText}</span>
            </div>
            {foundRange !== null && row.lineNumber === foundRange.end ? (
              <CodeRequestForm
                key={getRangeParam(foundRange)}
                detail={detail}
                path={path}
                range={foundRange}
                codeVersion={codeVersion}
                lines={getCodeInRange(rows, foundRange)}
                text={requestText}
                onTextChange={setRequestText}
                focus={formFocus}
                onGrowUp={makeRangeChange({ ...foundRange, start: foundRange.start - 1 }, "up")}
                onGrowDown={makeRangeChange({ ...foundRange, end: foundRange.end + 1 }, "down")}
                onClose={closeForm}
              />
            ) : (
              <></>
            )}
          </Fragment>
        );
      })}
    </div>
  );
}

interface LineNumberButtonProps {
  ref: (button: HTMLButtonElement | null) => void;
  lineNumber: number;
  isPicked: boolean;
  isTabStop: boolean;
  onPick: (event: MouseEvent, lineNumber: number) => void;
  onKeyDown: (event: KeyboardEvent) => void;
}

function LineNumberButton({ ref, lineNumber, isPicked, isTabStop, onPick, onKeyDown }: LineNumberButtonProps): JSX.Element {
  return (
    <Button
      ref={ref}
      className={styles.number}
      data-line={lineNumber}
      tabIndex={isTabStop ? 0 : -1}
      aria-label={`${lineNumber}번째 줄 고르기`}
      aria-pressed={isPicked}
      onClick={(event: MouseEvent<HTMLButtonElement>): void => onPick(event, lineNumber)}
      onKeyDown={onKeyDown}
    >
      {lineNumber}
    </Button>
  );
}

function hasLine(rows: readonly CodeRow[], line: number): boolean {
  return rows.some((row: CodeRow): boolean => row.lineNumber === line);
}

function hasRange(rows: readonly CodeRow[], range: LineRange): boolean {
  return hasLine(rows, range.start) && hasLine(rows, range.end);
}

function isRowInRange(row: CodeRow, range: LineRange | null): boolean {
  if (row.lineNumber === null || range === null) {
    return false;
  }
  return range.start <= row.lineNumber && row.lineNumber <= range.end;
}

function getArrowStep(key: string): number {
  if (key === "ArrowDown") {
    return 1;
  }
  if (key === "ArrowUp") {
    return -1;
  }
  return 0;
}
