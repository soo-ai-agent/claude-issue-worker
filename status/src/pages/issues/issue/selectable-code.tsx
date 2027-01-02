import { Fragment, type KeyboardEvent, type MouseEvent, useRef, useState, type JSX, type RefObject } from "react";

import { Button } from "@/components/ui/button";
import styles from "@/components/ui/selectable-code.module.css";
import { CodeRequestForm, type FormFocus } from "@/features/dashboard/components/code-request-form";
import { type CodeRow, getCodeInRange, getPickedRange } from "@/features/dashboard/utils/code-rows";
import type { IssueDetail } from "@/types/shared";
import { getRangeLabel, getRangeParam, type LineRange } from "@/utils/line-range";

interface SelectableCodeProps {
  detail: IssueDetail;
  path: string;
  codeVersion: string;
  rows: CodeRow[];
  label: string;
  range: LineRange | null;
  onPick: (range: LineRange) => void;
  onClear: () => void;
}

export function SelectableCode({ detail, path, codeVersion, rows, label, range, onPick, onClear }: SelectableCodeProps): JSX.Element {
  const [requestText, setRequestText] = useState<string>("");
  const [formFocus, setFormFocus] = useState<FormFocus>("field");
  const numberButtonsRef: RefObject<Map<number, HTMLButtonElement>> = useRef(new Map<number, HTMLButtonElement>());

  const canPick: boolean = detail.issue.state === "open";
  const lineNumbers: number[] = rows.flatMap((row: CodeRow): number[] => (row.lineNumber === null ? [] : [row.lineNumber]));
  const foundRange: LineRange | null = range !== null && hasRange(lineNumbers, range) ? range : null;
  const tabStopLine: number = foundRange === null ? lineNumbers[0] : foundRange.start;

  function saveNumberButton(line: number, button: HTMLButtonElement | null): void {
    if (button === null) {
      numberButtonsRef.current.delete(line);
    } else {
      numberButtonsRef.current.set(line, button);
    }
  }

  function pickLine(event: MouseEvent, line: number): void {
    setFormFocus("field");
    onPick(getPickedRange(foundRange, line, event.shiftKey));
  }

  function moveFocusByArrow(event: KeyboardEvent, line: number): void {
    const step: number = getArrowStep(event.key);
    if (step === 0) {
      return;
    }
    const nextLine: number = lineNumbers[lineNumbers.indexOf(line) + step];
    const nextButton: HTMLButtonElement | undefined = numberButtonsRef.current.get(nextLine);
    if (nextButton !== undefined) {
      event.preventDefault();
      nextButton.focus();
    }
  }

  function closeForm(startLine: number): void {
    onClear();
    numberButtonsRef.current.get(startLine)?.focus();
  }

  function growRange(newRange: LineRange, pressedButton: FormFocus): void {
    setFormFocus(pressedButton);
    onPick(newRange);
  }

  return (
    <div className={styles.code} role="group" aria-label={label}>
      <p className="sr-only" role="status">
        {foundRange !== null && `${getRangeLabel(foundRange)}을 골랐어요. 바로 아래 칸에 어떻게 고칠지 적어 주세요.`}
      </p>
      {range !== null && foundRange === null ? (
        <p className={styles.missing} role="status">
          그 뒤로 코드가 바뀌어 {getRangeLabel(range)}을 찾지 못했어요. 지금 코드에서 다시 골라 주세요.
        </p>
      ) : (
        <></>
      )}
      {rows.map((row: CodeRow, index: number): JSX.Element => {
        const isPicked: boolean = foundRange !== null && isRowInRange(row, foundRange);
        return (
          <Fragment key={index}>
            <div className={styles.row} data-diff={row.kind} data-picked={isPicked ? "" : undefined}>
              {row.lineNumber === null || !canPick ? (
                <span className={styles.number} data-line={row.lineNumber}>
                  {row.lineNumber}
                </span>
              ) : (
                <LineNumberButton
                  lineNumber={row.lineNumber}
                  isPicked={isPicked}
                  isTabStop={row.lineNumber === tabStopLine}
                  onPick={pickLine}
                  onKeyDown={moveFocusByArrow}
                  onButtonChange={saveNumberButton}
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
                canGrowUp={lineNumbers.includes(foundRange.start - 1)}
                onGrowUp={(): void => growRange({ ...foundRange, start: foundRange.start - 1 }, "up")}
                canGrowDown={lineNumbers.includes(foundRange.end + 1)}
                onGrowDown={(): void => growRange({ ...foundRange, end: foundRange.end + 1 }, "down")}
                onClose={(): void => closeForm(foundRange.start)}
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
  lineNumber: number;
  isPicked: boolean;
  isTabStop: boolean;
  onPick: (event: MouseEvent, lineNumber: number) => void;
  onKeyDown: (event: KeyboardEvent, lineNumber: number) => void;
  onButtonChange: (lineNumber: number, button: HTMLButtonElement | null) => void;
}

function LineNumberButton({ lineNumber, isPicked, isTabStop, onPick, onKeyDown, onButtonChange }: LineNumberButtonProps): JSX.Element {
  return (
    <Button
      ref={(button: HTMLButtonElement | null): void => onButtonChange(lineNumber, button)}
      className={styles.number}
      data-line={lineNumber}
      tabIndex={isTabStop ? 0 : -1}
      aria-label={`${lineNumber}번째 줄 고르기`}
      aria-pressed={isPicked}
      onClick={(event: MouseEvent<HTMLButtonElement>): void => onPick(event, lineNumber)}
      onKeyDown={(event: KeyboardEvent<HTMLButtonElement>): void => onKeyDown(event, lineNumber)}
    >
      {lineNumber}
    </Button>
  );
}

function hasRange(lineNumbers: readonly number[], range: LineRange): boolean {
  return lineNumbers.includes(range.start) && lineNumbers.includes(range.end);
}

function isRowInRange(row: CodeRow, range: LineRange): boolean {
  return row.lineNumber !== null && range.start <= row.lineNumber && row.lineNumber <= range.end;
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
