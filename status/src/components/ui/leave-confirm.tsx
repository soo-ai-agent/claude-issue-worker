// 저장하지 않은 것이 있을 때, 다른 화면으로 옮기거나 창을 닫기 전에 한 번 더 묻는다.
// 라우터는 묻는 곳을 한 번에 하나만 받으므로 한 화면에 하나만 둔다
import { useEffect } from "react";
import { useBlocker } from "react-router-dom";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";

interface LeaveConfirmProps {
  // 고치고 저장하지 않은 것의 수. 0 이면 묻지 않는다
  unsavedCount: number;
}

export function LeaveConfirm({ unsavedCount }: LeaveConfirmProps) {
  const hasUnsaved = unsavedCount > 0;
  const blocker = useBlocker(hasUnsaved);

  // 창을 닫거나 새로 고칠 때는 브라우저가 대신 묻게 한다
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
