import type { JSX } from "react";

import { Section } from "@/components/ui/section";
import { TesterSettingsMeaning } from "@/features/tests/components/tester-settings-meaning";
import { type SavedMeaningView, useSavedMeaning } from "@/features/tests/hooks/use-saved-meaning";

/** 저장된 설정이 무엇을 하는지 쉬운 말로 풀어 보여 줘요. 위 칸을 고치는 중인 값이 아니라 저장된 값이에요 */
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
