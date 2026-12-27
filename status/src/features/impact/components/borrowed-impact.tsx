import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { FileImpact, type FileImpactProps } from "@/features/impact/components/file-impact";
import { useBorrowedImpact } from "@/features/impact/hooks/use-borrowed-impact";

export function BorrowedImpact(props: Omit<FileImpactProps, "pr" | "isBorrowed">) {
  const view = useBorrowedImpact();
  if (view.status === "pending") {
    return <QueryLoading />;
  }
  if (view.status === "error") {
    return <QueryErrorNotice error={view.error} />;
  }
  return <FileImpact {...props} pr={view.pr} isBorrowed />;
}
