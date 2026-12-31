import { type ReactNode, useId, useLayoutEffect, useRef, type JSX, type RefObject, type SyntheticEvent } from "react";

import { Button } from "@/components/ui/button";
import styles from "./confirm-dialog.module.css";

interface ConfirmDialogProps {
  title: string;
  confirmLabel: string;
  isPending: boolean;
  onConfirm: () => void;
  onClose: () => void;
  children: ReactNode;
}

export function ConfirmDialog(props: ConfirmDialogProps): JSX.Element {
  const dialogRef: RefObject<HTMLDialogElement | null> = useRef<HTMLDialogElement>(null);
  const titleId: string = useId();

  // 화면에서 빠지기 전에 닫아야 브라우저가 창을 연 자리로 포커스를 돌려줘서 layout effect 를 쓴다
  useLayoutEffect((): (() => void) | undefined => {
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
      // close 이벤트는 정리할 때도 불려 StrictMode 에서 열자마자 닫히므로 cancel 로 받는다
      onCancel={(event: SyntheticEvent<HTMLDialogElement, Event>): void => {
        event.preventDefault();
        props.onClose();
      }}
    >
      <h3 id={titleId} className={styles.title}>
        {props.title}
      </h3>
      <div className={styles.body}>{props.children}</div>
      <footer className={styles.footer}>
        <Button autoFocus onClick={props.onClose}>
          취소
        </Button>
        <Button data-variant="danger-solid" disabled={props.isPending} onClick={props.onConfirm}>
          {props.confirmLabel}
        </Button>
      </footer>
    </dialog>
  );
}
