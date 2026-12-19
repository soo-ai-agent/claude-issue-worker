import { type JSX, type ReactNode, type SyntheticEvent, useEffect, useRef } from "react";

import styles from "@styles/components/ui/confirm-dialog.module.css";

interface ConfirmDialogProps {
  readonly title: string;
  readonly confirmLabel: string;
  readonly isPending: boolean;
  readonly onConfirm: () => void;
  readonly onClose: () => void;
  readonly children: ReactNode;
}

/**
 * 되돌릴 수 없는 동작 앞에서 확인받는 창입니다. 그려지는 동안 열려 있습니다.
 *
 * 브라우저의 dialog 가 포커스를 창 안에 가두고 Esc 로 닫습니다. 바깥을 눌러서는 닫히지 않습니다.
 */
export function ConfirmDialog(props: ConfirmDialogProps): JSX.Element {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog: HTMLDialogElement | null = dialogRef.current;
    if (dialog === null) {
      return;
    }
    dialog.showModal();
    return (): void => dialog.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      // close 이벤트는 정리 함수의 dialog.close() 에도 불려, StrictMode 에서 열자마자 닫힌다. Esc 는 cancel 로 받는다
      onCancel={(event: SyntheticEvent<HTMLDialogElement>): void => {
        event.preventDefault();
        props.onClose();
      }}
    >
      <h3 className={styles.title}>{props.title}</h3>
      {props.children}
      <footer className={styles.footer}>
        <button type="button" autoFocus onClick={props.onClose}>취소</button>
        <button type="button" data-variant="danger-solid" disabled={props.isPending} onClick={props.onConfirm}>
          {props.confirmLabel}
        </button>
      </footer>
    </dialog>
  );
}
