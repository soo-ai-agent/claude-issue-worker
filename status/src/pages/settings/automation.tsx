import type { JSX } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { SubMenu } from "@/components/layouts/sub-menu";
import { SettingsForm } from "@/features/settings/components/settings-form";
import styles from "@/features/settings/components/settings.module.css";
import { AUTOMATION_GROUPS, type AutomationGroup } from "@/pages/settings/automation-groups";

export function SettingsAutomationRoute(): JSX.Element {
  const [searchParams] = useSearchParams();
  const part: string | null = searchParams.get("part");
  const openGroup: AutomationGroup | undefined = AUTOMATION_GROUPS.find((group: AutomationGroup): boolean => group.part === part);

  const flowTab = { to: "?part=flow", label: "흐름", isActive: (): boolean => openGroup === undefined };
  const groupTabs = AUTOMATION_GROUPS.map((group: AutomationGroup) => ({
    to: `?part=${group.part}`,
    label: group.tab,
    isActive: (): boolean => group === openGroup,
  }));

  return (
    <>
      <SubMenu items={[flowTab, ...groupTabs]} label="자동화 설정 하위 탭" level={2} />
      {openGroup === undefined ? (
        <AutomationFlow />
      ) : (
        <SettingsForm
          // key 가 없으면 앞 탭에서 고치다 만 값이 다음 탭의 폼에 남는다
          key={openGroup.part}
          title={openGroup.title}
          description={openGroup.description}
          fields={openGroup.fields}
        />
      )}
    </>
  );
}

function AutomationFlow(): JSX.Element {
  return (
    <section className={styles.note} aria-labelledby="settings-automation-flow">
      <h3 id="settings-automation-flow">이슈가 PR 이 되기까지</h3>
      <ol className={styles.flow}>
        <li>
          <strong>계획</strong> 일꾼이 계획을 세워 이슈에 코멘트로 남겨요.
        </li>
        <li>
          <strong>구현</strong> 사람을 기다리지 않고 바로 코드를 고쳐요.
        </li>
        <li>
          <strong>리뷰·테스트</strong> 문제가 있으면 일꾼이 다시 고치고, <Link to="?part=rework">정한 횟수</Link>에 닿으면 멈춰요.
        </li>
        <li>
          <strong>PR 뒤</strong> <Link to="?part=ci">CI 를 지켜보고</Link>, <Link to="?part=merge">병합 관문을 지나면 병합해요</Link>.
        </li>
      </ol>
      <p>계획이 생각과 다르면 이슈에 코멘트로 알려 주세요. 다음 차례에 반영해요.</p>
    </section>
  );
}
