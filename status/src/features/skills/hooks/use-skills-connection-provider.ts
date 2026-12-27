import { useMemo } from "react";

import { useGetSettings } from "@/features/skills/hooks/use-get-settings";
import { useSkillsSource } from "@/features/skills/hooks/use-skills-source";
import type { SkillsConnection } from "@/features/skills/types/skills-connection";
import { makeLoaded } from "@/features/skills/utils/loaded";
const NO_VALUES: Record<string, string> = {};

export function useSkillsConnectionProvider(): SkillsConnection {
  const settingsQuery = useGetSettings();
  const values = settingsQuery.data?.values;
  const source = useSkillsSource(values ?? NO_VALUES);
  const settings = useMemo(
    () =>
      makeLoaded(
        settingsQuery.isPending,
        settingsQuery.isLoadingError,
        settingsQuery.error,
        values,
      ),
    [settingsQuery.isPending, settingsQuery.isLoadingError, settingsQuery.error, values],
  );
  return useMemo((): SkillsConnection => ({ settings, source }), [settings, source]);
}
