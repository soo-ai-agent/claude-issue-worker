import { useSearchParams } from "react-router-dom";

import type { SubMenuItem } from "@/components/layouts/sub-menu";
import { AUTOMATION_GROUPS, type AutomationGroup } from "@/features/settings/utils/automation-groups";

// 첫 탭은 설정이 아니라 흐름 안내다
const FLOW_PART: string = "flow";

export interface AutomationSettingsView {
  readonly tabs: readonly SubMenuItem[];
  // 고른 탭의 설정 카드. 흐름 안내 탭이면 null
  readonly group: AutomationGroup | null;
}

function tabOf(name: string, label: string, chosen: string): SubMenuItem {
  return { to: `?part=${name}`, label: label, isActive: (): boolean => name === chosen };
}

/** 설정이 길어 하위 탭으로 하나씩 보입니다. 고른 탭은 주소(?part=)에 두고, 모르는 이름이면 흐름 안내를 엽니다. */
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
