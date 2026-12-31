// 라우터는 useBlocker 를 한 번에 하나만 받으므로 한 화면에 하나만 둔다
import { useEffect } from "react";
import { type BlockerFunction, useBlocker } from "react-router-dom";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";

interface LeaveConfirmProps {
  unsavedCount: number;
}

export function LeaveConfirm({ unsavedCount }: LeaveConfirmProps) {
  const hasUnsaved = unsavedCount > 0;
  const isLeaving: BlockerFunction = ({ currentLocation, nextLocation }) => {
    const isSamePath = currentLocation.pathname === nextLocation.pathname;
    const isSameSearch = currentLocation.search === nextLocation.search;
    return hasUnsaved && !(isSamePath && isSameSearch);
  };
  const blocker = useBlocker(isLeaving);

  useEffect(() => {
    if (!hasUnsaved) {
      return;
    }
    function askBeforeClose(event: BeforeUnloadEvent) {
      event.preventDefault();
    }
    window.addEventListener("beforeunload", askBeforeClose);
    return () => window.removeEventListener("beforeunload", askBeforeClose);
  }, [hasUnsaved]);

  if (blocker.state !== "blocked") {
    return null;
  }
  return (
    <ConfirmDialog
      title="저장하지 않고 옮길까요?"
      confirmLabel="버리고 옮기기"
      isPending={false}
      onConfirm={blocker.proceed}
      onClose={blocker.reset}
    >
      <p>
        고치고 저장하지 않은 것이 <span className="data">{unsavedCount}</span>개 있어요. 옮기면 고친
        값은 되살릴 수 없어요.
      </p>
    </ConfirmDialog>
  );
}
