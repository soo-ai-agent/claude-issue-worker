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
  readonly description?: ReactNode;
  readonly notice?: ReactNode;
  readonly fields: readonly SettingField[];
  readonly quickSetup?: (form: QuickSetupForm) => ReactNode;
}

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
