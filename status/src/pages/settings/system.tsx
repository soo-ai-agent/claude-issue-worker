import type { JSX } from "react";
import { BundleCard } from "@/pages/settings/bundle-card";
import { ConnectionCard } from "@/pages/settings/connection-card";
import { InstallCard } from "@/pages/settings/install-card";

export function SettingsSystemRoute(): JSX.Element {
  return (
    <>
      <InstallCard />
      <ConnectionCard />
      <BundleCard />
    </>
  );
}
