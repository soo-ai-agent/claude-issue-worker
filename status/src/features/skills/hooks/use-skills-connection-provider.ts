import type { UseQueryResult } from "@tanstack/react-query";
import { useMemo } from "react";

import { useGetSettings } from "@/features/skills/hooks/use-get-settings";
import { useSkillsSource } from "@/features/skills/hooks/use-skills-source";
import type { Loaded } from "@/features/skills/types/loaded";
import type { SkillsConnection } from "@/features/skills/types/skills-connection";
import type { SkillsSource } from "@/features/skills/types/skills-source";
import { loadedOf } from "@/features/skills/utils/loaded";
import type { SettingsFile } from "@/lib/github/settings";

// 설정을 읽기 전에 쓰는 빈 값. 렌더마다 새 객체가 되지 않게 한 번만 만든다
const NO_VALUES: Readonly<Record<string, string>> = {};

/** 설정 파일과 거기 적힌 공유 스킬 저장소를 읽어 Context 에 넣을 값을 만듭니다. */
export function useSkillsConnectionProvider(): SkillsConnection {
  const settingsQuery: UseQueryResult<SettingsFile, Error> = useGetSettings();
  const values: Readonly<Record<string, string>> | undefined = settingsQuery.data?.values;
  const source: SkillsSource = useSkillsSource(values ?? NO_VALUES);
  const settings: Loaded<Readonly<Record<string, string>>> = useMemo(
    (): Loaded<Readonly<Record<string, string>>> => loadedOf(settingsQuery.isPending, settingsQuery.isLoadingError, settingsQuery.error, values),
    [settingsQuery.isPending, settingsQuery.isLoadingError, settingsQuery.error, values],
  );
  // Context 값은 안의 값이 바뀔 때만 새로 만든다
  return useMemo((): SkillsConnection => ({ settings: settings, source: source }), [settings, source]);
}
