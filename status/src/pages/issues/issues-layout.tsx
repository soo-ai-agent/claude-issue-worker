import { Outlet } from "react-router-dom";

import { IssuesHeader } from "@/features/dashboard/components/issues-header";

export function IssuesLayout() {
  return (
    <>
      <IssuesHeader />
      <Outlet />
    </>
  );
}
