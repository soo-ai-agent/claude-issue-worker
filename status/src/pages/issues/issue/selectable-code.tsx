// 바뀐 코드를 줄 번호와 함께 보여 준다. 줄 번호를 눌러 줄을 고르면 그 아래에 수정 요청 칸이 열린다
import { Fragment, type KeyboardEvent, type MouseEvent, useRef, useState } from "react";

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
  onRangeChange: (range: LineRange | null) => void;
}

export function SelectableCode({
  detail,
  path,
  codeVersion,
  rows,
  label,
  range,
  onRangeChange,
}: SelectableCodeProps) {
  // 줄을 바꿔 고르면 요청 칸이 새로 열리므로, 쓰던 글은 여기서 지킨다
  const [requestText, setRequestText] = useState("");
  const [formFocus, setFormFocus] = useState<FormFocus>("field");
  // 줄 번호 버튼을 rows 의 차례로 찾는다. 화살표 키로 옮기거나 요청 칸을 닫을 때 초점을 준다
  const numberButtonsRef = useRef(new Map<number, HTMLButtonElement>());

  const canPick = detail.issue.state === "open";
  const isRangeFound = range !== null && hasRange(rows, range);
  const foundRange = isRangeFound ? range : null;
  // Tab 키는 줄 번호 하나에만 멈춘다. 나머지 줄은 화살표 키로 옮긴다
  const firstLine = rows.find((row) => row.lineNumber !== null)?.lineNumber;
  const tabStopLine = foundRange?.start ?? firstLine;

  function saveNumberButton(index: number, button: HTMLButtonElement | null) {
    if (button === null) {
      numberButtonsRef.current.delete(index);
    } else {
      numberButtonsRef.current.set(index, button);
    }
  }

  function pickLine(event: MouseEvent, line: number) {
    setFormFocus("field");
    onRangeChange(getPickedRange(foundRange, line, event.shiftKey));
  }

  function moveFocusByArrow(event: KeyboardEvent, index: number) {
    const step = getArrowStep(event.key);
    if (step === 0) {
      return;
    }
    // 지운 줄처럼 번호가 없는 줄은 건너뛴다
    let nextIndex = index + step;
    while (rows[nextIndex]?.lineNumber === null) {
      nextIndex += step;
    }
    const nextButton = numberButtonsRef.current.get(nextIndex);
    if (nextButton !== undefined) {
      event.preventDefault();
      nextButton.focus();
    }
  }

  function closeForm() {
    const startIndex = rows.findIndex((row) => row.lineNumber === foundRange?.start);
    onRangeChange(null);
    numberButtonsRef.current.get(startIndex)?.focus();
  }

  // 넓힐 줄이 화면에 없으면 null 을 주어 넓히기 버튼을 끈다
  function makeGrowHandler(newRange: LineRange, pressedButton: FormFocus) {
    if (!hasRange(rows, newRange)) {
      return null;
    }
    return () => {
      setFormFocus(pressedButton);
      onRangeChange(newRange);
    };
  }

  return (
    <div className={styles.code} role="group" aria-label={label}>
      <p className="sr-only" role="status">
        {foundRange !== null &&
          `${getRangeLabel(foundRange)}을 골랐어요. 바로 아래 칸에 어떻게 고칠지 적어 주세요.`}
      </p>
      {range !== null && !isRangeFound && (
        <p className={styles.missing} role="status">
          그 뒤로 코드가 바뀌어 {getRangeLabel(range)}을 찾지 못했어요. 지금 코드에서 다시 골라
          주세요.
        </p>
      )}
      {rows.map((row, index) => {
        const isPicked = isRowInRange(row, foundRange);
        return (
          <Fragment key={index}>
            <div
              className={styles.row}
              data-diff={row.kind}
              data-picked={isPicked ? "" : undefined}
            >
              {row.lineNumber === null || !canPick ? (
                <span className={styles.number} data-line={row.lineNumber ?? undefined}>
                  {row.lineNumber}
                </span>
              ) : (
                <LineNumberButton
                  ref={(button) => saveNumberButton(index, button)}
                  lineNumber={row.lineNumber}
                  isPicked={isPicked}
                  isTabStop={row.lineNumber === tabStopLine}
                  onPick={pickLine}
                  onKeyDown={(event) => moveFocusByArrow(event, index)}
                />
              )}
              <span className={styles.text}>{row.shownText}</span>
            </div>
            {foundRange !== null && row.lineNumber === foundRange.end && (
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
                onGrowUp={makeGrowHandler({ ...foundRange, start: foundRange.start - 1 }, "up")}
                onGrowDown={makeGrowHandler({ ...foundRange, end: foundRange.end + 1 }, "down")}
                onClose={closeForm}
              />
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

function LineNumberButton({
  ref,
  lineNumber,
  isPicked,
  isTabStop,
  onPick,
  onKeyDown,
}: LineNumberButtonProps) {
  return (
    <Button
      ref={ref}
      className={styles.number}
      data-line={lineNumber}
      tabIndex={isTabStop ? 0 : -1}
      aria-label={`${lineNumber}번째 줄 고르기`}
      aria-pressed={isPicked}
      onClick={(event) => onPick(event, lineNumber)}
      onKeyDown={onKeyDown}
    >
      {lineNumber}
    </Button>
  );
}

function hasLine(rows: CodeRow[], line: number): boolean {
  return rows.some((row) => row.lineNumber === line);
}

function hasRange(rows: CodeRow[], range: LineRange): boolean {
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
