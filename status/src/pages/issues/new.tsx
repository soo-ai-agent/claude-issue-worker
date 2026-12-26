import type { JSX } from "react";

import { PageHeader } from "@/components/layouts/page-header";
import { IssueDraft } from "@/features/dashboard/components/new-issue/issue-draft";

export function NewIssueRoute(): JSX.Element {
  return (
    <section>
      <PageHeader title="새 이슈" description="하고 싶은 일을 적으면 Claude 가 이슈 초안을 써 줘요." />
      <IssueDraft />
    </section>
  );
}
