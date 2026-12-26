import type { JSX, ReactNode } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { Section } from "@/components/ui/section";
import { SettingsFields } from "@/features/settings/components/settings-fields";
import { type SettingsFormView, useSettingsForm } from "@/features/settings/hooks/use-settings-form";
import type { SettingField } from "@/features/settings/types/setting-field";
import type { QuickSetupForm } from "@/types/quick-setup-form";

interface SettingsFormProps {
  readonly title: string;
  // 카드 제목 아래 한두 문장. 이 묶음이 무엇을 정하는지 적는다
  readonly description?: ReactNode;
  // 칸들 위에 둘 안내. 고를 것이 없을 때 까닭을 알리는 데 쓴다
  readonly notice?: ReactNode;
  readonly fields: readonly SettingField[];
  // 칸들 위에 둘 「빠른 설정」. 폼 안에 그려서 그 안의 submit 버튼이 폼의 저장을 그대로 탄다
  readonly quickSetup?: (form: QuickSetupForm) => ReactNode;
}

/** 설정 파일의 몇 항목을 고치는 구획(Section 카드)입니다. 설정 파일을 읽은 뒤에 칸들을 그립니다. */
export function SettingsForm({ title, description, notice, fields, quickSetup }: SettingsFormProps): JSX.Element {
  const view: SettingsFormView = useSettingsForm();
  return (
    <Section title={title} description={description}>
      {view.status === "pending" ? <QueryLoading /> : null}
      {view.status === "error" ? <QueryErrorNotice error={view.error} /> : null}
      {view.status === "success"
        ? <SettingsFields title={title} notice={notice} fields={fields} quickSetup={quickSetup} values={view.values} />
        : null}
    </Section>
  );
}
