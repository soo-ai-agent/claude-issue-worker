import { Fragment, type KeyboardEvent, type MouseEvent, useRef, useState } from "react";

import { CodeRequestForm } from "@/features/dashboard/components/code-request-form";
import { LineNumberButton } from "@/features/dashboard/components/line-number-button";
import type { FormFocus } from "@/features/dashboard/hooks/use-code-request-focus";
import {
  type CodeRow,
  getCodeInRange,
  getPickedRange,
} from "@/features/dashboard/utils/code-request";
import { type LineRange, getRangeLabel, getRangeParam } from "@/utils/line-range";
import type { IssueDetail } from "@/types/issue-detail";
import styles from "@/components/ui/selectable-code.module.css";

export interface SelectableCodeProps {
  detail: IssueDetail;
  path: string;
  codeVersion: string;
  rows: CodeRow[];
  label: string;
  range: LineRange | null;
  onRangeChange: (range: LineRange | null) => void;
}

function hasLine(rows: CodeRow[], line: number): boolean {
  return rows.some((row) => row.lineNumber === line);
}

function hasRange(rows: CodeRow[], range: LineRange): boolean {
  return hasLine(rows, range.start) && hasLine(rows, range.end);
}

function findFirstLine(rows: CodeRow[]): number | null {
  return rows.find((row) => row.lineNumber !== null)?.lineNumber ?? null;
}

function isRowInRange(row: CodeRow, range: LineRange | null): boolean {
  return (
    range !== null &&
    row.lineNumber !== null &&
    row.lineNumber >= range.start &&
    row.lineNumber <= range.end
  );
}

function getArrowStep(key: string): number {
  if (key === "ArrowDown") {
    return 1;
  }
  return key === "ArrowUp" ? -1 : 0;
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
  const [requestText, setRequestText] = useState("");
  const [formFocus, setFormFocus] = useState<FormFocus>("field");
  const numberButtonsRef = useRef<Map<number, HTMLButtonElement>>(new Map());
  const canPick = detail.issue.state === "open";
  const foundRange = range !== null && hasRange(rows, range) ? range : null;
  const tabStopLine = foundRange?.start ?? findFirstLine(rows);

  function pickLine(event: MouseEvent<HTMLButtonElement>, line: number) {
    setFormFocus("field");
    onRangeChange(getPickedRange(foundRange, line, event.shiftKey));
  }

  function saveNumberButton(index: number, button: HTMLButtonElement | null) {
    if (button === null) {
      numberButtonsRef.current.delete(index);
    } else {
      numberButtonsRef.current.set(index, button);
    }
  }

  function closeForm() {
    const startIndex = rows.findIndex((row) => row.lineNumber === foundRange?.start);
    onRangeChange(null);
    numberButtonsRef.current.get(startIndex)?.focus();
  }

  function makeGrowHandler(newRange: LineRange, growButton: FormFocus): (() => void) | null {
    if (!hasRange(rows, newRange)) {
      return null;
    }
    return () => {
      setFormFocus(growButton);
      onRangeChange(newRange);
    };
  }

  function moveFocusByArrow(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const step = getArrowStep(event.key);
    if (step === 0) {
      return;
    }
    const buttonIndexes = [...numberButtonsRef.current.keys()].toSorted(
      (left, right) => left - right,
    );
    const nextIndex = buttonIndexes[buttonIndexes.indexOf(index) + step] ?? -1;
    const nextButton = numberButtonsRef.current.get(nextIndex) ?? null;
    if (nextButton !== null) {
      event.preventDefault();
      nextButton.focus();
    }
  }

  return (
    <div className={styles.code} role="group" aria-label={label}>
      <p className="sr-only" role="status">
        {foundRange === null
          ? ""
          : `${getRangeLabel(foundRange)}을 골랐어요. 바로 아래 칸에 어떻게 고칠지 적어 주세요.`}
      </p>
      {range !== null && foundRange === null ? (
        <p className={styles.missing} role="status">
          그 뒤로 코드가 바뀌어 {getRangeLabel(range)}을 찾지 못했어요. 지금 코드에서 다시 골라
          주세요.
        </p>
      ) : null}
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
                onGrowUp={makeGrowHandler(
                  { start: foundRange.start - 1, end: foundRange.end },
                  "up",
                )}
                onGrowDown={makeGrowHandler(
                  { start: foundRange.start, end: foundRange.end + 1 },
                  "down",
                )}
                onClose={closeForm}
              />
            ) : null}
          </Fragment>
        );
      })}
    </div>
  );
}
