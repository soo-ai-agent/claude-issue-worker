import type { JSX } from "react";
import { Link } from "react-router-dom";

import { StatusBadge } from "@/components/ui/status-badge";
import { SETTINGS_SYSTEM_PATH } from "@/config/paths";
import { type TesterStatusView, useTesterStatus } from "@/features/tests/hooks/use-tester-status";
import { TEST_WORKFLOW_URL } from "@/features/tests/utils/tester-status";
import { StatusTone } from "@/types/status-tone";
import styles from "./tests.module.css";

function makeMissingText(missing: readonly string[]): string {
  const particle: string = missing.at(-1) === "테스트 경로" ? "가" : "이";
  return `${missing.join("과 ")}${particle} 비어 있어요. 아래 「빠른 설정」으로 채울 수 있어요.`;
}

function makeWorkflowGuide(hasMissing: boolean): JSX.Element {
  return (
    <>
      {hasMissing
        ? "켜려면 두 가지가 필요해요. ① 아래 「빠른 설정」으로 값을 채워 저장해요. ②"
        : " 값은 다 적혀 있고, 남은 것은"}
      {" "}테스터를 돌리는 파일(<code>claude-test.yml</code>)을 이 저장소의 <code>.github/workflows</code> 폴더에 넣어요.{" "}
      <a href={TEST_WORKFLOW_URL} target="_blank" rel="noreferrer">넣을 파일 보기</a>
      {" · "}
      <Link to={SETTINGS_SYSTEM_PATH}>무엇이 빠졌는지 점검하기</Link>
    </>
  );
}

function makeReason(missing: readonly string[], hasNoWorkflow: boolean): JSX.Element | string {
  if (hasNoWorkflow) {
    return makeWorkflowGuide(missing.length > 0);
  }
  return missing.length > 0 ? makeMissingText(missing) : "PR 이 올라오면 리뷰 전에 테스터가 먼저 확인해요.";
}

export function TesterStatus(): JSX.Element {
  const tester: TesterStatusView = useTesterStatus();
  if (tester.status === "hidden") {
    return <></>;
  }
  const isOn: boolean = tester.missing.length === 0 && !tester.hasNoWorkflow;
  return (
    <p className={`${styles.headline} ${styles.body}`} role="status">
      <StatusBadge tone={isOn ? StatusTone.OK : StatusTone.WAITING} label={isOn ? "테스터가 켜져 있어요" : "테스터가 꺼져 있어요"} />
      <span>{makeReason(tester.missing, tester.hasNoWorkflow)}</span>
    </p>
  );
}
