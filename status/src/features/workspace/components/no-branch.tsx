import { Link } from "react-router-dom";

import { EmptyState } from "@/components/ui/empty-state";
import { getWorkspacePath } from "@/config/paths";

export function NoBranch({ workspaceName }: { workspaceName: string }) {
  return (
    <EmptyState
      title="아직 브랜치가 없어요."
      description="Claude 가 첫 요청을 받을 때 만들어요."
      action={
        <Link
          className="button"
          data-variant="primary"
          to={getWorkspacePath(workspaceName, "chat")}
        >
          대화 열기
        </Link>
      }
    />
  );
}
