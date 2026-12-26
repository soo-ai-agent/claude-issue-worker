import type { JSX } from "react";

import { SettingsForm } from "@/features/settings/components/settings-form";
import { TEST_CAPTURE_FIELD, TEST_COMMAND_FIELDS } from "@/features/settings/utils/test-fields";
import { PlaywrightGuide } from "@/features/tests/components/playwright-guide";
import { QuickSetup } from "@/features/tests/components/quick-setup";
import { SavedMeaning } from "@/features/tests/components/saved-meaning";
import { TesterStatus } from "@/features/tests/components/tester-status";
import { TestsSettingsFrame } from "@/features/tests/components/tests-settings-frame";
import type { QuickSetupForm } from "@/types/quick-setup-form";

// 설정 폼은 설정 기능의 것이고, 「빠른 설정」은 테스트 기능의 것이다. 두 feature 는 화면이 props 로 잇는다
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
