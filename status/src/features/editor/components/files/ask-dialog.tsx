import { type JSX, type ReactNode, type RefObject, type SyntheticEvent, useLayoutEffect, useRef } from "react";

import styles from "./files.module.css";

interface AskDialogProps {
  readonly onClose: () => void;
  readonly children: ReactNode;
}

/** 요청 칸을 화면 위에 띄우는 창입니다. 긴 파일의 어느 줄에서 열어도 보던 자리를 잃지 않아요. 브라우저의 dialog 가 포커스를 가두고, 닫으면 누른 버튼으로 돌려줘요. */
export function AskDialog({onClose, children}: AskDialogProps): JSX.Element {
  const dialogRef: RefObject<HTMLDialogElement | null> = useRef<HTMLDialogElement>(null);
  // 네이티브 <dialog> 를 모달로 여는 방법은 showModal() 뿐이라 ref 로 부른다.
  // 안의 요청 칸이 제 포커스를 잡기 전에 열고, 화면에서 빠지기 전에 닫아야 포커스가 제자리로 간다. 그래서 layout effect 다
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
      // Esc 는 cancel 로 받는다(ConfirmDialog 와 같은 까닭)
      onCancel={(event: SyntheticEvent<HTMLDialogElement>): void => {
        event.preventDefault();
        onClose();
      }}
    >
      {children}
    </dialog>
  );
}
