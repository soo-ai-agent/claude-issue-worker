import type { JSX } from "react";

import { SubMenu } from "@/components/layouts/sub-menu";
import { AutomationFlow } from "@/features/settings/components/automation-flow";
import { SettingsForm } from "@/features/settings/components/settings-form";
import { type AutomationSettingsView, useAutomationSettings } from "@/features/settings/hooks/use-automation-settings";

export function AutomationSettings(): JSX.Element {
  const { tabs, group }: AutomationSettingsView = useAutomationSettings();
  return (
    <>
      <SubMenu items={tabs} label="자동화 설정 하위 탭" level={2} />
      {group === null
        ? <AutomationFlow />
        : <SettingsForm key={group.part} title={group.title} description={group.description} fields={group.fields} />}
    </>
  );
}
