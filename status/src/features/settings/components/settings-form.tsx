import type { ReactNode } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { Section } from "@/components/ui/section";
import { SettingsFields } from "@/features/settings/components/settings-fields";
import { useSettingsForm } from "@/features/settings/hooks/use-settings-form";
import type { SettingField } from "@/features/settings/types/setting-field";
import type { QuickSetupForm } from "@/types/quick-setup-form";

interface SettingsFormProps {
  title: string;
  description?: ReactNode;
  notice?: ReactNode;
  fields: SettingField[];
  quickSetup?: (form: QuickSetupForm) => ReactNode;
}

export function SettingsForm({
  title,
  description,
  notice,
  fields,
  quickSetup,
}: SettingsFormProps) {
  const view = useSettingsForm();
  return (
    <Section title={title} description={description}>
      {view.status === "pending" ? <QueryLoading /> : null}
      {view.status === "error" ? <QueryErrorNotice error={view.error} /> : null}
      {view.status === "success" ? (
        <SettingsFields
          title={title}
          notice={notice}
          fields={fields}
          quickSetup={quickSetup}
          values={view.values}
        />
      ) : null}
    </Section>
  );
}
