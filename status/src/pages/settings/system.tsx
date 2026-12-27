// 「설정 › 시스템」 화면. 엔진이 돌 준비가 됐는지, GitHub 에 닿는지 확인하고 설정을 파일로 옮긴다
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
