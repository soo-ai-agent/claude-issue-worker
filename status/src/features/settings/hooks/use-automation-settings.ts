import { useSearchParams } from "react-router-dom";

import type { SubMenuItem } from "@/components/layouts/sub-menu";
import { AUTOMATION_GROUPS, type AutomationGroup } from "@/features/settings/utils/automation-groups";

const FLOW_PART = "flow";

export interface AutomationSettingsView {
  readonly tabs: readonly SubMenuItem[];
  readonly group: AutomationGroup | null;
}

function makeTab(name: string, label: string, chosen: string): SubMenuItem {
  return { to: `?part=${name}`, label: label, isActive: () => name === chosen };
}

export function useAutomationSettings(): AutomationSettingsView {
  const [searchParams] = useSearchParams();
  const asked = searchParams.get("part");
  const group = AUTOMATION_GROUPS.find((found) => found.part === asked) ?? null;
  const chosen = group === null ? FLOW_PART : group.part;
  return {
    tabs: [makeTab(FLOW_PART, "흐름", chosen), ...AUTOMATION_GROUPS.map((found) => makeTab(found.part, found.tab, chosen))],
    group: group,
  };
}
