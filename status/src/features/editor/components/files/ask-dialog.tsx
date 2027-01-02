import { type Dispatch, type SetStateAction, useLayoutEffect, useRef, type JSX, type RefObject, type SyntheticEvent } from "react";

import { CodeRequestForm, type FormFocus } from "@/features/dashboard/components/code-request-form";
import { getLinesInRange } from "@/features/editor/utils/code-lines";
import type { IssueDetail } from "@/types/shared";
import { getRangeParam, type LineRange } from "@/utils/line-range";
import styles from "./files.module.css";

interface AskDialogProps {
  detail: IssueDetail;
  codeRef: string;
  path: string;
  lines: string[];
  range: LineRange;
  focus: FormFocus;
  text: string;
  onTextChange: Dispatch<SetStateAction<string>>;
  onRangeChange: (range: LineRange, focus: FormFocus) => void;
  onClose: () => void;
}

export function AskDialog({ detail, codeRef, path, lines, range, focus, text, onTextChange, onRangeChange, onClose }: AskDialogProps): JSX.Element {
  const dialogRef: RefObject<HTMLDialogElement | null> = useRef<HTMLDialogElement>(null);
  // 안의 요청 칸이 포커스를 잡기 전에 열어야, 닫을 때 브라우저가 포커스를 누른 버튼으로 돌려준다
  useLayoutEffect((): (() => void) => {
    const dialog: HTMLDialogElement | null = dialogRef.current;
    dialog?.showModal();
    return (): void => dialog?.close();
  }, []);

  const canGrowUp: boolean = range.start > 1 && range.end <= lines.length;
  const canGrowDown: boolean = range.end < lines.length;

  function growUp(): void {
    onRangeChange({ start: range.start - 1, end: range.end }, "up");
  }

  function growDown(): void {
    onRangeChange({ start: range.start, end: range.end + 1 }, "down");
  }

  return (
    <dialog
      ref={dialogRef}
      className={styles.ask}
      aria-label="Claude 에게 코드 수정 요청"
      onCancel={(event: SyntheticEvent<HTMLDialogElement, Event>): void => {
        event.preventDefault();
        onClose();
      }}
    >
      <CodeRequestForm
        key={getRangeParam(range)}
        detail={detail}
        path={path}
        range={range}
        codeVersion={codeRef === "HEAD" ? "기본 브랜치" : codeRef.slice(0, 7)}
        lines={getLinesInRange(lines, range)}
        text={text}
        onTextChange={onTextChange}
        focus={focus}
        canGrowUp={canGrowUp}
        onGrowUp={growUp}
        canGrowDown={canGrowDown}
        onGrowDown={growDown}
        onClose={onClose}
      />
    </dialog>
  );
}
