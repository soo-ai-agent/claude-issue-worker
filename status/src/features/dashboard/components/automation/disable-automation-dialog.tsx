import type { JSX } from "react";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";

export interface DisableAutomationDialogProps {
  readonly isDisabling: boolean;
  readonly onConfirm: () => void;
  readonly onClose: () => void;
}

export function DisableAutomationDialog({ isDisabling, onConfirm, onClose }: DisableAutomationDialogProps): JSX.Element {
  return (
    <ConfirmDialog title="자동화를 끌까요?" confirmLabel="자동화 끄기" isPending={isDisabling} onConfirm={onConfirm} onClose={onClose}>
      <p>끄면 이 일들이 멈춰요.</p>
      <ul>
        <li>새 이슈 착수</li>
        <li>사용량 한도가 풀린 뒤 이어 돌기</li>
        <li>CI 실패 고치기와 병합 관문 확인</li>
        <li>병합된 PR 정리</li>
      </ul>
      <p>이미 착수한 이슈는 일꾼, 테스터, 리뷰어가 서로를 바로 불러 재작업 상한까지 계속 돌아요.</p>
    </ConfirmDialog>
  );
}
