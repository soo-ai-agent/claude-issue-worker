import { DirectNotice } from "@/features/editor/components/files/direct-notice";
import { UncheckedNotice } from "@/features/editor/components/unchecked-notice";
import type { CommitNotice } from "@/features/editor/utils/commit-notice";

interface CommitNoticeViewProps {
  branch: string;
  notice: CommitNotice;
  focusOnShow: boolean;
  onDismiss: () => void;
}

export function CommitNoticeView({
  branch,
  notice,
  focusOnShow,
  onDismiss,
}: CommitNoticeViewProps) {
  if (notice.kind === "none") {
    return null;
  }
  if (notice.kind === "direct") {
    return (
      <DirectNotice
        branch={branch}
        sha={notice.sha}
        focusOnShow={focusOnShow}
        onDismiss={onDismiss}
      />
    );
  }
  if (notice.kind === "mine") {
    return (
      <UncheckedNotice
        detail={notice.detail}
        sha={notice.sha}
        isMine
        focusOnShow={focusOnShow}
        onDismiss={onDismiss}
      />
    );
  }
  return <UncheckedNotice detail={notice.detail} sha={notice.sha} isMine={false} />;
}
