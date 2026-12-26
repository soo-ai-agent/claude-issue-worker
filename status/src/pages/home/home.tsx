import type { JSX } from "react";
import { Link } from "react-router-dom";

import { PageHeader } from "@/components/layouts/page-header";
import { NEW_ISSUE_PATH } from "@/config/paths";
import { HomeBoard } from "@/features/dashboard/components/home/home-board";

export function HomeRoute(): JSX.Element {
  return (
    <HomeBoard
      header={(
        <PageHeader title="홈">
          <Link className="button" data-variant="primary" to={NEW_ISSUE_PATH}>새 이슈</Link>
        </PageHeader>
      )}
    />
  );
}
