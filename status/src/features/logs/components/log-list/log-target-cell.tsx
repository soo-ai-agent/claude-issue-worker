import type { JSX } from "react";
import { Link } from "react-router-dom";

import { NoValue } from "@/components/ui/no-value";
import { IssueLink } from "@/features/logs/components/issue-link";
import type { LogListItem } from "@/features/logs/types/log-list-item";
import type { LogRowTarget } from "@/features/logs/types/log-row-target";
import { targetLabelOf } from "@/features/logs/utils/log-target";
import { targetHrefOf } from "@/features/logs/utils/target-href";
import own from "@/features/logs/components/logs.module.css";
import list from "./log-list.module.css";
import { LogPeriodicIssues } from "./log-periodic-issues";
import { LogTargetOpenLink } from "./log-target-open-link";

/** 「대상」 칸입니다. 이름을 누르면 그 대상의 로그만 보고, 화살표를 누르면 대상 화면으로 가요. */
export function LogTargetCell({ item }: { item: LogListItem }): JSX.Element {
  const target: LogRowTarget | null = item.row.target;
  if (target === null || item.filterSearch === null) {
    if (item.row.isPeriodic) {
      return <LogPeriodicIssues numbers={item.periodicIssues} />;
    }
    // 번호를 못 찾은 실행은 실행 제목으로 무엇을 했는지 보여 줘요
    // 전역 클래스 data-muted 와 모듈 클래스를 함께 써요. 한 클래스로 합치면 CSS 순서가 달라져 색이 바뀔 수 있어 그대로 뒀어요
    return item.row.run === null ? <NoValue /> : <span className={`data-muted ${own.resultCell}`} title={item.row.run.display_title}>{item.row.run.display_title}</span>;
  }
  if (item.row.issue !== null) {
    // 기반 이슈가 먼저예요. PR 로 돈 테스터·리뷰어 줄은 PR 번호를 뒤에 작게 둬요
    const issue: LogRowTarget = { kind: "issue", number: item.row.issue };
    return (
      <span className={list.target}>
        <IssueLink
          number={item.row.issue}
          title={item.issueTitle}
          to={item.filterSearch}
          oneLine
          label={`${targetLabelOf(issue)}${item.issueTitle === null ? "" : ` ${item.issueTitle}`} 로그만 보기`}
        />
        <LogTargetOpenLink target={issue} />
        {target.kind === "pr"
          ? (
            <a className={list.pull} href={targetHrefOf(target).to} aria-label={`${targetLabelOf(target)} GitHub 에서 열기`}>
              PR <span className="data-muted">#{target.number}</span>
            </a>
          )
          : null}
      </span>
    );
  }
  return (
    <span className={list.target}>
      <Link to={item.filterSearch} aria-label={`${targetLabelOf(target)} 로그만 보기`}>{targetLabelOf(target)}</Link>
      <LogTargetOpenLink target={target} />
    </span>
  );
}
