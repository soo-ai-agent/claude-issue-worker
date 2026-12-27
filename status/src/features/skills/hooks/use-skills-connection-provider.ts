import { settingsFileOptions } from "@/lib/github/settings";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import { useSkillsSource } from "@/features/skills/hooks/use-skills-source";
import { makeLoaded } from "@/features/skills/utils/loaded";
import type { SkillsConnection } from "@/features/skills/types";

const NO_VALUES: Record<string, string> = {};

export function useSkillsConnectionProvider(): SkillsConnection {
  const settingsQuery = useQuery(settingsFileOptions());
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
