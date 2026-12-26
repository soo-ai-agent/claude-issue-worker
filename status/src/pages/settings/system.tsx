import type { JSX } from "react";

import { type ChangeAutomation, useChangeAutomation } from "@/features/dashboard/hooks/use-change-automation";
import { BundleCard } from "@/features/settings/components/bundle-card";
import { ConnectionCard } from "@/features/settings/components/connection-card";
import { InstallCard } from "@/features/settings/components/install-card";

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
