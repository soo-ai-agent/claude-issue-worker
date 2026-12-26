import type { JSX } from "react";

import { SettingsForm } from "@/features/settings/components/settings-form";
import { TEST_CAPTURE_FIELD, TEST_COMMAND_FIELDS } from "@/features/settings/utils/test-fields";
import { PlaywrightGuide } from "@/features/tests/components/playwright-guide";
import { QuickSetup } from "@/features/tests/components/quick-setup";
import { SavedMeaning } from "@/features/tests/components/saved-meaning";
import { TesterStatus } from "@/features/tests/components/tester-status";
import { TestsSettingsFrame } from "@/features/tests/components/tests-settings-frame";
import type { QuickSetupForm } from "@/types/quick-setup-form";

export function TestSettingsRoute(): JSX.Element {
  return (
    <TestsSettingsFrame>
      <TesterStatus />
      <SettingsForm
        title="테스터"
        description="아래 칸은 직접 고치고 싶을 때만 써요."
        fields={[...TEST_COMMAND_FIELDS, TEST_CAPTURE_FIELD]}
        quickSetup={(form: QuickSetupForm): JSX.Element => <QuickSetup form={form} />}
      />
      <SavedMeaning />
      <PlaywrightGuide />
    </TestsSettingsFrame>
  );
}
