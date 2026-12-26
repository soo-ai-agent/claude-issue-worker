import type { JSX } from "react";

import { SubMenu } from "@/components/layouts/sub-menu";
import { AutomationFlow } from "@/features/settings/components/automation-flow";
import { SettingsForm } from "@/features/settings/components/settings-form";
import { type AutomationSettingsView, useAutomationSettings } from "@/features/settings/hooks/use-automation-settings";

/** 「이슈 자동화」 설정입니다. 흐름 안내와 설정 카드를 하위 탭으로 하나씩 보여 줍니다. */
export function AutomationSettings(): JSX.Element {
  const { tabs, group }: AutomationSettingsView = useAutomationSettings();
  return (
    <>
      <SubMenu items={tabs} label="자동화 설정 하위 탭" level={2} />
      {group === null
        ? <AutomationFlow />
        // 다른 탭으로 옮겨 가면 key 로 고치던 값을 버린다
        : <SettingsForm key={group.part} title={group.title} description={group.description} fields={group.fields} />}
    </>
  );
}
