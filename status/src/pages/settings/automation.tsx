// 「설정 › 이슈 자동화」 화면. 탭마다 자동화 한 단계의 설정을 보여 준다
import { Link, useSearchParams } from "react-router-dom";

import { SubMenu } from "@/components/layouts/sub-menu";
import { AUTOMATION_PATH } from "@/config/paths";
import { SettingsForm } from "@/features/settings/components/settings-form";
import styles from "@/features/settings/components/settings.module.css";
import { AUTOMATION_GROUPS } from "@/pages/settings/automation-groups";

export function SettingsAutomationRoute() {
  // 고른 탭은 주소에 적는다. 예: /settings/automation?part=ci
  const [searchParams] = useSearchParams();
  const part = searchParams.get("part");
  // 적지 않았거나 모르는 이름이면 없다. 그때는 「흐름」 탭을 보인다
  const openGroup = AUTOMATION_GROUPS.find((group) => group.part === part);

  const flowTab = { to: "?part=flow", label: "흐름", isActive: () => openGroup === undefined };
  const groupTabs = AUTOMATION_GROUPS.map((group) => ({
    to: `?part=${group.part}`,
    label: group.tab,
    isActive: () => group === openGroup,
  }));

  return (
    <>
      <SubMenu items={[flowTab, ...groupTabs]} label="자동화 설정 하위 탭" level={2} />
      {openGroup === undefined ? (
        <AutomationFlow />
      ) : (
        <SettingsForm
          // 탭을 바꾸면 새로 그린다. 고치다 만 값이 있으면 폼이 먼저 묻고 나서 버린다
          key={openGroup.part}
          title={openGroup.title}
          description={openGroup.description}
          fields={openGroup.fields}
        />
      )}
    </>
  );
}

function AutomationFlow() {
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
          <strong>리뷰·테스트</strong> 문제가 있으면 일꾼이 다시 고치고,{" "}
          <Link to="?part=rework">정한 횟수</Link>에 닿으면 멈춰요.
        </li>
        <li>
          <strong>PR 뒤</strong> <Link to="?part=ci">CI 를 지켜보고</Link>,{" "}
          <Link to="?part=merge">병합 관문을 지나면 병합해요</Link>.
        </li>
      </ol>
      <p>계획이 생각과 다르면 이슈에 코멘트로 알려 주세요. 다음 차례에 반영해요.</p>
      <p>
        켜고 끄기는 <Link to={AUTOMATION_PATH}>자동화 메뉴</Link>에서 해요.
      </p>
    </section>
  );
}
