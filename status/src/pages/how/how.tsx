import type { JSX } from "react";

import { PageHeader } from "@/components/layouts/page-header";
import { ROLES, type Role } from "@/config/engine";
import { LabelDictionary } from "@/features/dashboard/components/how/label-dictionary";
import { RoleCard } from "@/features/dashboard/components/how/role-card";
import { RoleFlow } from "@/features/dashboard/components/how/role-flow";

export function HowRoute(): JSX.Element {
  return (
    <>
      <PageHeader title="동작 방식" description="이슈 하나가 PR 이 되기까지 거치는 역할이에요." />
      <RoleFlow />
      <LabelDictionary />
      {ROLES.map((role: Role): JSX.Element => <RoleCard key={role.key} role={role} />)}
    </>
  );
}
