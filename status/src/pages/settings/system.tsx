import type { JSX } from "react";

import { type ChangeAutomation, useChangeAutomation } from "@/features/dashboard/hooks/use-change-automation";
import { BundleCard } from "@/features/settings/components/bundle-card";
import { ConnectionCard } from "@/features/settings/components/connection-card";
import { InstallCard } from "@/features/settings/components/install-card";

// 착수 워크플로를 켜는 일은 자동화 기능의 것이고, 점검 카드는 설정 기능의 것이다. 두 feature 는 화면이 props 로 잇는다
export function SettingsSystemRoute(): JSX.Element {
  const automation: ChangeAutomation = useChangeAutomation();
  return (
    <>
      <InstallCard restart={automation.enable} />
      <ConnectionCard />
      <BundleCard />
    </>
  );
}
