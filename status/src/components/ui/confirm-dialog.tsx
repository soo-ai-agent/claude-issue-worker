import { type JSX, type ReactNode, type SyntheticEvent, useId, useLayoutEffect, useRef } from "react";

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
  const titleId: string = useId();

  // 화면에서 빠지기 전에 닫아야 브라우저가 포커스를 창을 연 자리로 돌려준다. 그래서 layout effect 다
  useLayoutEffect(() => {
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
      aria-labelledby={titleId}
      // close 이벤트는 정리 함수의 dialog.close() 에도 불려, StrictMode 에서 열자마자 닫힌다. Esc 는 cancel 로 받는다
      onCancel={(event: SyntheticEvent<HTMLDialogElement>): void => {
        event.preventDefault();
        props.onClose();
      }}
    >
      <h3 id={titleId} className={styles.title}>{props.title}</h3>
      <div className={styles.body}>{props.children}</div>
      <footer className={styles.footer}>
        <button type="button" autoFocus onClick={props.onClose}>취소</button>
        <button type="button" data-variant="danger-solid" disabled={props.isPending} onClick={props.onConfirm}>
          {props.confirmLabel}
        </button>
      </footer>
    </dialog>
  );
}
