import type { JSX } from "react";
import { Outlet } from "react-router-dom";

import { IssuesHeader } from "@/features/dashboard/components/issues-header";

export function IssuesLayout(): JSX.Element {
  return (
    <>
      <IssuesHeader />
      <Outlet />
    </>
  );
}
