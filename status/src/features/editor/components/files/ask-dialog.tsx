import { type JSX, type ReactNode, type RefObject, type SyntheticEvent, useLayoutEffect, useRef } from "react";

import styles from "./files.module.css";

interface AskDialogProps {
  readonly onClose: () => void;
  readonly children: ReactNode;
}

export function AskDialog({onClose, children}: AskDialogProps): JSX.Element {
  const dialogRef: RefObject<HTMLDialogElement | null> = useRef<HTMLDialogElement>(null);
  // 안의 요청 칸이 포커스를 잡기 전에 열어야, 닫을 때 포커스가 누른 버튼으로 돌아간다
  useLayoutEffect((): (() => void) => {
    const dialog: HTMLDialogElement | null = dialogRef.current;
    dialog?.showModal();
    return (): void => dialog?.close();
  }, []);
  return (
    <dialog
      ref={dialogRef}
      className={styles.ask}
      aria-label="Claude 에게 코드 수정 요청"
      onCancel={(event: SyntheticEvent<HTMLDialogElement>): void => {
        event.preventDefault();
        onClose();
      }}
    >
      {children}
    </dialog>
  );
}
