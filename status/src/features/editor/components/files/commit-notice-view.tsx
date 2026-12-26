import type { JSX } from "react";

import { DirectNotice } from "@/features/editor/components/files/direct-notice";
import { UncheckedNotice } from "@/features/editor/components/unchecked-notice";
import type { CommitNotice } from "@/features/editor/utils/commit-notice";

interface CommitNoticeViewProps {
  readonly branch: string;
  readonly notice: CommitNotice;
  // 이번에 연 화면에서 방금 올렸을 때만 켠다. 새로 고쳐서 다시 뜬 안내는 포커스를 뺏지 않는다
  readonly focusOnShow: boolean;
  readonly onDismiss: () => void;
}

/** 검사를 거치지 않은 커밋이 있으면 그 안내를 그립니다. */
export function CommitNoticeView({branch, notice, focusOnShow, onDismiss}: CommitNoticeViewProps): JSX.Element {
  if (notice.kind === "none") {
    return <></>;
  }
  if (notice.kind === "direct") {
    return <DirectNotice branch={branch} sha={notice.sha} focusOnShow={focusOnShow} onDismiss={onDismiss} />;
  }
  if (notice.kind === "mine") {
    return <UncheckedNotice detail={notice.detail} sha={notice.sha} isMine focusOnShow={focusOnShow} onDismiss={onDismiss} />;
  }
  return <UncheckedNotice detail={notice.detail} sha={notice.sha} isMine={false} />;
}
