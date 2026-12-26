import type { UseQueryResult } from "@tanstack/react-query";
import { useMemo } from "react";

import { useGetSettings } from "@/features/skills/hooks/use-get-settings";
import { useSkillsSource } from "@/features/skills/hooks/use-skills-source";
import type { Loaded } from "@/features/skills/types/loaded";
import type { SkillsConnection } from "@/features/skills/types/skills-connection";
import type { SkillsSource } from "@/features/skills/types/skills-source";
import { makeLoaded } from "@/features/skills/utils/loaded";
import type { SettingsFile } from "@/lib/github/settings";

const NO_VALUES: Readonly<Record<string, string>> = {};

export function useSkillsConnectionProvider(): SkillsConnection {
  const settingsQuery: UseQueryResult<SettingsFile, Error> = useGetSettings();
  const values: Readonly<Record<string, string>> | undefined = settingsQuery.data?.values;
  const source: SkillsSource = useSkillsSource(values ?? NO_VALUES);
  const settings: Loaded<Readonly<Record<string, string>>> = useMemo(
    (): Loaded<Readonly<Record<string, string>>> => makeLoaded(settingsQuery.isPending, settingsQuery.isLoadingError, settingsQuery.error, values),
    [settingsQuery.isPending, settingsQuery.isLoadingError, settingsQuery.error, values],
  );
  return useMemo((): SkillsConnection => ({ settings: settings, source: source }), [settings, source]);
}
