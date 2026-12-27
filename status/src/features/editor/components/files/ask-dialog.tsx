// 고른 줄을 어떻게 고칠지 적어 Claude 에게 보내는 창
import { useLayoutEffect, useRef } from "react";

import { CodeRequestForm } from "@/features/dashboard/components/code-request-form";
import { getLinesInRange } from "@/features/editor/utils/code-lines";
import type { IssueDetail } from "@/types/shared";
import { getRangeParam, type LineRange } from "@/utils/line-range";
import styles from "./files.module.css";

// 줄을 넓힌 뒤 포커스를 둘 곳. 글 칸, 「윗줄까지」 버튼, 「아랫줄까지」 버튼
export type GrowFocus = "field" | "up" | "down";

interface AskDialogProps {
  detail: IssueDetail;
  codeRef: string;
  path: string;
  // 파일의 모든 줄
  lines: string[];
  range: LineRange;
  focus: GrowFocus;
  text: string;
  onTextChange: (text: string) => void;
  onRangeChange: (range: LineRange, focus: GrowFocus) => void;
  onClose: () => void;
}

export function AskDialog({
  detail,
  codeRef,
  path,
  lines,
  range,
  focus,
  text,
  onTextChange,
  onRangeChange,
  onClose,
}: AskDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  // 안의 요청 칸이 포커스를 잡기 전에 열어야, 닫을 때 포커스가 누른 버튼으로 돌아간다
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  const canGrowUp = range.start > 1 && range.end <= lines.length;
  const canGrowDown = range.end < lines.length;

  function growUp() {
    onRangeChange({ start: range.start - 1, end: range.end }, "up");
  }

  function growDown() {
    onRangeChange({ start: range.start, end: range.end + 1 }, "down");
  }

  return (
    <dialog
      ref={dialogRef}
      className={styles.ask}
      aria-label="Claude 에게 코드 수정 요청"
      onCancel={(event) => {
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
        onGrowUp={canGrowUp ? growUp : null}
        onGrowDown={canGrowDown ? growDown : null}
        onClose={onClose}
      />
    </dialog>
  );
}
