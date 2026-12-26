import type { JSX, ReactNode } from "react";
import { Link } from "react-router-dom";

import { StatusBadge } from "@/components/ui/status-badge";
import { SETTINGS_SYSTEM_PATH } from "@/config/paths";
import { type TesterStatusView, useTesterStatus } from "@/features/tests/hooks/use-tester-status";
import { TEST_WORKFLOW_URL } from "@/features/tests/utils/tester-status";
import { StatusTone } from "@/types/status-tone";
import styles from "./tests.module.css";

/** 화면 머리의 한 줄. 테스터가 지금 도는지, 안 돈다면 무엇이 비었는지 알려 줘요 */
export function TesterStatus(): JSX.Element {
  const tester: TesterStatusView = useTesterStatus();
  if (tester.status === "hidden") {
    return <></>;
  }
  let reason: ReactNode = "PR 이 올라오면 리뷰 전에 테스터가 먼저 확인해요.";
  if (tester.missing.length > 0) {
    reason = `${tester.missing.join("과 ")}${tester.missing[tester.missing.length - 1] === "테스트 경로" ? "가" : "이"} 비어 있어요. 아래 「빠른 설정」으로 채울 수 있어요.`;
  }
  if (tester.hasNoWorkflow) {
    reason = (
      <>
        {tester.missing.length > 0 ? "켜려면 두 가지가 필요해요." : <></>}
        {tester.missing.length > 0 ? " ① 아래 「빠른 설정」으로 값을 채워 저장해요. ②" : " 값은 다 적혀 있고, 남은 것은"}
        {" "}테스터를 돌리는 파일(<code>claude-test.yml</code>)을 이 저장소의 <code>.github/workflows</code> 폴더에 넣어요.{" "}
        <a href={TEST_WORKFLOW_URL} target="_blank" rel="noreferrer">넣을 파일 보기</a>
        {" · "}
        <Link to={SETTINGS_SYSTEM_PATH}>무엇이 빠졌는지 점검하기</Link>
      </>
    );
  }
  const isOn: boolean = tester.missing.length === 0 && !tester.hasNoWorkflow;
  return (
    <p className={`${styles.headline} ${styles.body}`} role="status">
      <StatusBadge tone={isOn ? StatusTone.OK : StatusTone.WAITING} label={isOn ? "테스터가 켜져 있어요" : "테스터가 꺼져 있어요"} />
      <span>{reason}</span>
    </p>
  );
}
