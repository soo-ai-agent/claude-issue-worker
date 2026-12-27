import { type ReactNode, useLayoutEffect, useRef } from "react";

import styles from "./files.module.css";

interface AskDialogProps {
  readonly onClose: () => void;
  readonly children: ReactNode;
}

export function AskDialog({onClose, children}: AskDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  // 안의 요청 칸이 포커스를 잡기 전에 열어야, 닫을 때 포커스가 누른 버튼으로 돌아간다
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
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
      {children}
    </dialog>
  );
}
