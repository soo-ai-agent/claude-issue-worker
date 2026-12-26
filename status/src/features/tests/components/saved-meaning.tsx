import type { JSX } from "react";

import { Section } from "@/components/ui/section";
import { TesterSettingsMeaning } from "@/features/tests/components/tester-settings-meaning";
import { type SavedMeaningView, useSavedMeaning } from "@/features/tests/hooks/use-saved-meaning";

export function SavedMeaning(): JSX.Element {
  const saved: SavedMeaningView = useSavedMeaning();
  if (saved.status === "hidden") {
    return <></>;
  }
  return (
    <Section title="지금 설정이 하는 일">
      <TesterSettingsMeaning values={saved.values} />
    </Section>
  );
}
