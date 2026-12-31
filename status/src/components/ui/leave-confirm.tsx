// 라우터는 useBlocker 를 한 번에 하나만 받으므로 한 화면에 하나만 둔다
import { useEffect, type JSX } from "react";
import { type BlockerFunction, useBlocker, type Blocker } from "react-router";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import baseStyles from "@/components/ui/base.module.css";

interface LeaveConfirmProps {
  unsavedCount: number;
}

export function LeaveConfirm({ unsavedCount }: LeaveConfirmProps): JSX.Element {
  const hasUnsaved: boolean = unsavedCount > 0;
  const isLeaving: BlockerFunction = ({ currentLocation, nextLocation }): boolean => {
    const isSamePath: boolean = currentLocation.pathname === nextLocation.pathname;
    const isSameSearch: boolean = currentLocation.search === nextLocation.search;
    return hasUnsaved && !(isSamePath && isSameSearch);
  };
  const blocker: Blocker = useBlocker(isLeaving);

  useEffect((): (() => void) | undefined => {
    if (!hasUnsaved) {
      return;
    }
    function askBeforeClose(event: BeforeUnloadEvent): void {
      event.preventDefault();
    }
    window.addEventListener("beforeunload", askBeforeClose);
    return (): void => window.removeEventListener("beforeunload", askBeforeClose);
  }, [hasUnsaved]);

  if (blocker.state !== "blocked") {
    return <></>;
  }
  return (
    <ConfirmDialog title="저장하지 않고 옮길까요?" confirmLabel="버리고 옮기기" isPending={false} onConfirm={blocker.proceed} onClose={blocker.reset}>
      <p>
        고치고 저장하지 않은 것이 <span className={baseStyles.data}>{unsavedCount}</span>개 있어요. 옮기면 고친 값은 되살릴 수 없어요.
      </p>
    </ConfirmDialog>
  );
}
