import { BundleCard } from "@/pages/settings/bundle-card";
import { ConnectionCard } from "@/pages/settings/connection-card";
import { InstallCard } from "@/pages/settings/install-card";

export function SettingsSystemRoute() {
  return (
    <>
      <InstallCard />
      <ConnectionCard />
      <BundleCard />
    </>
  );
}
