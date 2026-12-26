import type { JSX } from "react";

import { DirectNotice } from "@/features/editor/components/files/direct-notice";
import { UncheckedNotice } from "@/features/editor/components/unchecked-notice";
import type { CommitNotice } from "@/features/editor/utils/commit-notice";

interface CommitNoticeViewProps {
  readonly branch: string;
  readonly notice: CommitNotice;
  readonly focusOnShow: boolean;
  readonly onDismiss: () => void;
}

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
