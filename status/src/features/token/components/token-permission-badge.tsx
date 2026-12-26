import { type JSX } from "react";

import { StatusBadge } from "@/components/ui/status-badge";
import { type TokenPermissionView, useTokenPermissionBadge } from "@/features/token/hooks/use-token-permission-badge";
import { StatusTone } from "@/types/status-tone";

/** 시스템 화면의 「Claude 로그인 키」 줄과 같은 판단으로, 저장한 토큰에 빠진 권한이 있는지 알려 줍니다. */
export function TokenPermissionBadge(): JSX.Element {
  const view: TokenPermissionView = useTokenPermissionBadge();

  if (view.status === "pending") {
    return <StatusBadge tone={StatusTone.IDLE} label="권한 확인 중" />;
  }
  if (view.status === "error") {
    return <StatusBadge tone={StatusTone.FAILED} label="이 토큰으로 저장소를 읽지 못했어요 · 아래에서 새 토큰을 넣어요" />;
  }
  return view.canReadSecrets
    ? <StatusBadge tone={StatusTone.OK} label="Secrets 읽기 권한 있음" />
    : <StatusBadge tone={StatusTone.WAITING} label="Secrets 읽기 권한 없음 · 아래 1번으로 새 토큰을 만들어요" />;
}
