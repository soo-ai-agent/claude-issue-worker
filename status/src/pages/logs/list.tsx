import type { JSX } from "react";

import { PageHeader } from "@/components/layouts/page-header";
import { LogList } from "@/features/logs/components/log-list/log-list";
import { LogListFilter } from "@/features/logs/components/log-list/log-list-filter";

export function LogListRoute(): JSX.Element {
  return (
    <section>
      <PageHeader title="로그" description="역할마다 일한 기록이에요." />
      <LogListFilter />
      <LogList />
    </section>
  );
}
