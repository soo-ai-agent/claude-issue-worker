import { useSearchParams } from "react-router-dom";

import type { SubMenuItem } from "@/components/layouts/sub-menu";
import { AUTOMATION_GROUPS, type AutomationGroup } from "@/features/settings/utils/automation-groups";

const FLOW_PART: string = "flow";

export interface AutomationSettingsView {
  readonly tabs: readonly SubMenuItem[];
  readonly group: AutomationGroup | null;
}

function tabOf(name: string, label: string, chosen: string): SubMenuItem {
  return { to: `?part=${name}`, label: label, isActive: (): boolean => name === chosen };
}

export function useAutomationSettings(): AutomationSettingsView {
  const [searchParams]: ReturnType<typeof useSearchParams> = useSearchParams();
  const asked: string | null = searchParams.get("part");
  const group: AutomationGroup | null = AUTOMATION_GROUPS.find((found: AutomationGroup): boolean => found.part === asked) ?? null;
  const chosen: string = group === null ? FLOW_PART : group.part;
  return {
    tabs: [tabOf(FLOW_PART, "흐름", chosen), ...AUTOMATION_GROUPS.map((found: AutomationGroup): SubMenuItem => tabOf(found.part, found.tab, chosen))],
    group: group,
  };
}
