import { useState } from "react";

import { PageHeader } from "@/components/layouts/page-header";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { StatusBadge } from "@/components/ui/status-badge";
import { TokenForm } from "@/features/token/components/token-form";
import { TokenPermissionBadge } from "@/features/token/components/token-permission-badge";
import { useRemoveToken } from "@/features/token/hooks/use-remove-token";
import { loadToken } from "@/lib/token";
import { StatusTone } from "@/types/status-tone";
import styles from "@/components/ui/form.module.css";

export function TokenSettings({ onTokenRemoved }: { onTokenRemoved: () => void }) {
  const [hasToken, setHasToken] = useState<boolean>(() => loadToken() !== "");
  const [isRemoving, setIsRemoving] = useState(false);
  const removeStoredToken = useRemoveToken();

  function remove() {
    removeStoredToken();
    onTokenRemoved();
    setHasToken(false);
    setIsRemoving(false);
  }

  return (
    <section>
      <PageHeader title="토큰" description="대시보드가 GitHub 저장소를 읽고 쓸 때 쓰는 열쇠예요.">
        {hasToken ? (
          <Button data-variant="danger" onClick={() => setIsRemoving(true)}>
            토큰 지우기
          </Button>
        ) : null}
      </PageHeader>
      <div className={styles.state}>
        <span className={styles.stateLabel}>지금 상태</span>
        {hasToken ? (
          <>
            <StatusBadge tone={StatusTone.OK} label="이 브라우저에 저장됨" />
            <TokenPermissionBadge />
          </>
        ) : (
          <StatusBadge tone={StatusTone.WAITING} label="토큰 없음" />
        )}
      </div>
      <TokenForm hasToken={hasToken} />
      {isRemoving ? (
        <ConfirmDialog
          title="토큰을 지울까요?"
          confirmLabel="토큰 지우기"
          isPending={false}
          onClose={() => setIsRemoving(false)}
          onConfirm={remove}
        >
          <p>
            지우면 이 브라우저에서 대시보드를 볼 수 없어요. 토큰을 다시 넣으면 다시 볼 수 있어요.
          </p>
          <p>「파일」 메뉴에서 고치고 아직 커밋으로 올리지 않은 내용이 있으면 함께 지워져요.</p>
        </ConfirmDialog>
      ) : null}
    </section>
  );
}
