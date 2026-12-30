// 이슈 화면의 틀. 제목, 순서 띠, 지금과 다음, 탭, 오른쪽 정보 칸을 그리고 가운데에 고른 탭을 넣는다
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link, Outlet, useLocation, useParams } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { Button } from "@/components/ui/button";
import tableStyles from "@/components/ui/data-table.module.css";
import { DueDate } from "@/components/ui/due-date";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon, IconName } from "@/components/ui/icon";
import { NoValue } from "@/components/ui/no-value";
import { LABEL_INFOS } from "@/config/engine";
import { getIssueLogsPath, getIssuePath, ISSUES_PATH } from "@/config/paths";
import { CloseIssueDialog } from "@/features/dashboard/components/close-issue-dialog";
import styles from "@/features/dashboard/components/issue/issue-frame.module.css";
import { PersonTodo } from "@/features/dashboard/components/person-todo";
import { StageFlow } from "@/features/dashboard/components/stage-flow";
import { useChangeIssue } from "@/features/dashboard/hooks/use-change-issue";
import { Stage, type StageState } from "@/features/dashboard/types";
import {
  PERSON_ACTION_TEXT,
  PersonAction,
  type PersonGuideWithReason,
  findGuideWithReason,
  findPersonActionPath,
} from "@/features/dashboard/utils/person";
import { makePersonLinks } from "@/features/dashboard/utils/person-links";
import { getDetailStage, NEXT_TEXT } from "@/features/dashboard/utils/stage";
import { findRefixStage, mergeAllComments } from "@/features/dashboard/utils/work-rounds";
import { readFailedTests } from "@/features/tests/utils/test-report";
import { isNotFound } from "@/lib/error-message";
import { issueDetailOptions } from "@/lib/github/issue";
import { IssueTabs } from "@/pages/issues/issue/issue-tabs";
import type { Comment, Issue } from "@/types/github";
import type { IssueDetail } from "@/types/shared";
import { hasClaudeLabel } from "@/utils/claude-label";
import { isTestComment } from "@/utils/comment-kind";
import { getFullTimeText, getShortTimeText } from "@/utils/time";

export function IssueLayout() {
  const issueNumber = Number(useParams().issueNumber);
  const { pathname } = useLocation();
  // 예: /issues/31/commits/6c93fac 에서 "commits"
  const tab = pathname.split("/")[3];
  const detailQuery = useQuery(issueDetailOptions(issueNumber));
  if (detailQuery.isPending) {
    return <QueryLoading />;
  }
  // 없는 번호는 토큰을 다시 넣어도 달라지지 않는다. 목록으로 돌아가는 길을 준다
  if (detailQuery.isLoadingError && isNotFound(detailQuery.error)) {
    return (
      <EmptyState
        title="이 이슈를 찾지 못했어요."
        description={
          <>
            이슈 <span className="data">#{issueNumber}</span> 가 이 저장소에 없어요.
          </>
        }
        action={
          <Link className="button" to={ISSUES_PATH}>
            이슈 목록으로
          </Link>
        }
      />
    );
  }
  if (detailQuery.isLoadingError) {
    return <QueryErrorNotice error={detailQuery.error} />;
  }
  const detail = detailQuery.data;
  const state = getDetailStage(detail);
  const personTodo = findGuideWithReason(state, detail);
  // 커밋 탭은 코드가 넓어 오른쪽 정보 칸을 빼고 넓게 쓴다
  const isCommitTab = tab === "commits";
  return (
    <>
      {/* key 를 빼면 앞 이슈에서 닫지 못했다는 알림이 옮겨 간 이슈에 남는다 */}
      <IssueTitleRow key={detail.issue.number} issue={detail.issue} />
      {/* 어느 탭에서나 순서와 지금 단계가 보이게 탭 위에 둔다 */}
      <StageFlow state={state} cause={personTodo?.guide.cause} issueNumber={issueNumber} />
      {personTodo === null ? (
        <NowAndNext detail={detail} state={state} pathname={pathname} />
      ) : (
        <IssueTodo detail={detail} personTodo={personTodo} pathname={pathname} tab={tab} />
      )}
      <IssueTabs issueNumber={issueNumber} tab={tab} />
      <RefetchFailure isRefetchError={detailQuery.isRefetchError} />
      <div className={styles.columns} data-wide={isCommitTab ? "" : undefined}>
        <div className={styles.main}>
          <Outlet />
        </div>
        {!isCommitTab && <IssueFacts detail={detail} isPullRequestTab={tab === "pr"} />}
      </div>
    </>
  );
}

// 제목 줄. 이슈를 고치고 닫는 동작을 이슈 목록의 줄과 같은 차례, 같은 꼴로 제목 곁에 둔다
function IssueTitleRow({ issue }: { issue: Issue }) {
  const closing = useChangeIssue().close;
  const [isAsking, setIsAsking] = useState(false);

  function closeDialog() {
    setIsAsking(false);
  }

  return (
    <>
      <div className={styles.titleRow}>
        <Link className={styles.back} to={ISSUES_PATH} aria-label="이슈 목록으로">
          <Icon name={IconName.ARROW_LEFT} />
        </Link>
        <h2>
          <a href={issue.html_url}>#{issue.number}</a> <span className="data">{issue.title}</span>
        </h2>
        <div className={`${tableStyles.actions} ${styles.titleActions}`}>
          <Link to={getIssuePath(issue.number, "edit")}>고치기</Link>
          {issue.state === "open" && (
            <Button
              data-variant="danger"
              disabled={closing.isPending}
              onClick={() => setIsAsking(true)}
            >
              이슈 닫기
            </Button>
          )}
        </div>
      </div>
      {closing.error !== null && <QueryErrorNotice error={closing.error} />}
      {isAsking && (
        <CloseIssueDialog
          issue={issue}
          isPending={closing.isPending}
          onConfirm={() => closing.mutate(issue.number, { onSettled: closeDialog })}
          onClose={closeDialog}
        />
      )}
    </>
  );
}

interface NowAndNextProps {
  detail: IssueDetail;
  state: StageState;
  pathname: string;
}

// 사람이 할 일이 없는 이슈. 띠 아래에 지금 일어나는 일과 다음에 일어날 일을 한 줄씩 적는다
function NowAndNext({ detail, state, pathname }: NowAndNextProps) {
  const now = findNowLine(state, detail);
  const nextText = NEXT_TEXT[state.stage];
  // 착수는 claude 라벨이 붙은 이슈만 읽는다. 라벨이 없으면 기다려도 시작하지 않는다
  const isLeftOut = state.stage === Stage.QUEUE && !hasClaudeLabel(detail.issue);
  if (now === null && nextText === undefined) {
    return null;
  }
  return (
    <dl className={styles.status}>
      {now !== null && (
        <div>
          <dt>지금</dt>
          <dd>
            {now.text}
            {now.action !== undefined && (
              <ResultLink
                action={now.action}
                issueNumber={detail.issue.number}
                pathname={pathname}
              />
            )}
          </dd>
        </div>
      )}
      {isLeftOut && (
        <div>
          <dt>다음</dt>
          <dd>
            claude 라벨이 없어 자동화가 맡지 않아요. <a href={detail.issue.html_url}>GitHub</a> 에서
            claude 라벨을 붙여 주세요.
          </dd>
        </div>
      )}
      {!isLeftOut && nextText !== undefined && (
        <div>
          <dt>다음</dt>
          <dd>
            {nextText}
            {/* 착수 전에는 자동화가 꺼져 있을 수도 있어 할 일이 없다고 말하지 않는다 */}
            {state.stage !== Stage.QUEUE && " 지금 할 일은 없어요."}
          </dd>
        </div>
      )}
    </dl>
  );
}

interface ResultLinkProps {
  action: PersonAction;
  issueNumber: number;
  pathname: string;
}

// 「지금」 줄 끝에 붙는, 결과를 보여 주는 탭으로 가는 링크. 할 일의 버튼과 같은 글, 같은 주소를 쓴다
function ResultLink({ action, issueNumber, pathname }: ResultLinkProps) {
  const path = findPersonActionPath(action, issueNumber);
  // 지금 탭으로 가는 링크는 눌러도 화면이 그대로라 그리지 않는다
  if (path === null || path === pathname) {
    return null;
  }
  return (
    <>
      {" "}
      <Link to={path}>{PERSON_ACTION_TEXT[action]}</Link>
    </>
  );
}

interface IssueTodoProps {
  detail: IssueDetail;
  personTodo: PersonGuideWithReason;
  pathname: string;
  tab: string | undefined;
}

// 사람이 할 일이 있는 이슈. 개요 탭에서만 할 일까지 펼치고, 다른 탭에서는 무슨 일인지만 한 줄로 적는다
function IssueTodo({ detail, personTodo, pathname, tab }: IssueTodoProps) {
  const { issue, pullRequest } = detail;
  const { guide } = personTodo;
  if (tab !== "overview") {
    return (
      <dl className={styles.status}>
        <div>
          <dt>지금</dt>
          <dd>
            {guide.whatHappened}
            {hasTodoElsewhere(personTodo, issue.number, pathname) && (
              <>
                {" "}
                <Link to={getIssuePath(issue.number, "overview")}>할 일 보기</Link>
              </>
            )}
          </dd>
        </div>
      </dl>
    );
  }
  const openPullRequest = pullRequest?.state === "open" ? pullRequest : null;
  return (
    <section className={styles.person} aria-label="내가 할 일">
      {/* 단계와 상태는 띠의 지금 칸이 말하므로 카드 머리에 배지를 두지 않는다 */}
      <PersonTodo
        guide={guide}
        issueNumber={issue.number}
        head={null}
        reason={personTodo.reason}
        reasonComment={personTodo.reasonComment}
        openPullRequestNumber={openPullRequest?.number ?? null}
      />
    </section>
  );
}

// 오른쪽 정보 칸
function IssueFacts({
  detail,
  isPullRequestTab,
}: {
  detail: IssueDetail;
  isPullRequestTab: boolean;
}) {
  const { issue, pullRequest, commits } = detail;
  // PR 탭은 가운데에서 PR 을 자세히 보여 주므로 여기서는 뺀다
  const isPullRequestShown = !isPullRequestTab || pullRequest === null;
  return (
    <aside className={styles.side}>
      <dl className={styles.facts}>
        {isPullRequestShown && (
          <>
            <dt>PR</dt>
            <dd>
              {pullRequest === null ? (
                <NoValue />
              ) : (
                <a href={pullRequest.html_url} title={pullRequest.title}>
                  #{pullRequest.number}
                </a>
              )}
            </dd>
          </>
        )}
        <dt>마감</dt>
        <dd>
          <DueDate milestone={issue.milestone} isOpen={issue.state === "open"} />
        </dd>
        <dt>라벨</dt>
        <dd>
          {issue.labels.length === 0 && <NoValue />}
          {issue.labels.map((label) => (
            <LabelChip key={label.name} name={label.name} />
          ))}
        </dd>
        <dt>커밋</dt>
        <dd>{commits.length}개</dd>
        <dt>로그</dt>
        <dd>
          <Link to={getIssueLogsPath(issue.number)}>이 이슈의 실행 로그</Link>
        </dd>
        <dt>만든 때</dt>
        <dd>
          <time dateTime={issue.created_at} title={getFullTimeText(issue.created_at)}>
            {getShortTimeText(issue.created_at)}
          </time>
        </dd>
        <dt>바뀐 때</dt>
        <dd>
          <time dateTime={issue.updated_at} title={getFullTimeText(issue.updated_at)}>
            {getShortTimeText(issue.updated_at)}
          </time>
        </dd>
      </dl>
    </aside>
  );
}

// 엔진이 붙이는 라벨은 이름만 봐서는 뜻을 알기 어려워 뜻을 함께 단다. 사람이 붙인 라벨은 이름만 보인다
function LabelChip({ name }: { name: string }) {
  const info = LABEL_INFOS.find((item) => item.label === name);
  if (info === undefined) {
    return <span className={styles.label}>{name}</span>;
  }
  return (
    <span className={styles.label} title={info.meaning}>
      {name}
      <span className="sr-only"> {info.meaning}</span>
    </span>
  );
}

interface NowLine {
  text: string;
  // 그 일의 결과를 보여 주는 탭으로 가는 버튼
  action?: PersonAction;
}

// 일꾼이 되돌아와 다시 고치는 까닭. 처음 작업과 띠가 똑같이 보여서 「지금」 줄에 적는다
const REFIX_LINES: Partial<Record<Stage, NowLine>> = {
  [Stage.TEST]: { text: "테스트를 통과하지 못해 일꾼이 다시 고쳐요.", action: PersonAction.TEST },
  [Stage.REVIEW]: {
    text: "리뷰에서 고칠 점이 나와 일꾼이 다시 고쳐요.",
    action: PersonAction.REVIEW,
  },
  [Stage.CI]: { text: "자동 검사가 실패해 일꾼이 다시 고쳐요.", action: PersonAction.PR },
};

// 「지금」 줄에 적을 글. 띠가 이미 말한 것(어느 단계에서 도는 중, 기다리는 중)은 다시 적지 않아 null 이다
function findNowLine(state: StageState, detail: IssueDetail): NowLine | null {
  if (state.stage === Stage.WORK) {
    const comments = mergeAllComments(detail);
    const refixStage = findRefixStage(comments);
    const refixLine = refixStage === null ? undefined : REFIX_LINES[refixStage];
    if (refixLine !== undefined && refixStage === Stage.TEST) {
      return { ...refixLine, text: `${refixLine.text}${makeFailedTestNote(comments)}` };
    }
    if (refixLine !== undefined) {
      return refixLine;
    }
  }
  // 닫힌 이슈는 PR 이 병합됐는지
  const { pullRequest } = detail;
  if (state.stage !== Stage.CLOSED || pullRequest === null) {
    return null;
  }
  if (pullRequest.merged_at === null) {
    return { text: `PR #${pullRequest.number} 은 병합되지 않았어요` };
  }
  return { text: `PR #${pullRequest.number} 병합됨` };
}

// 마지막 테스트 보고에 실패한 테스트의 이름이 있으면 「지금」 줄 뒤에 붙일 글. 예: 「 실패한 테스트: 음수 수량을 거부한다 외 1개.」
// 글의 꼴은 테스트 화면(tests.ts 의 makeVerdictNote)과 같게 둔다. 이름이 없는 옛 보고에서는 빈 글이다
function makeFailedTestNote(comments: Comment[]): string {
  const report = comments.findLast(isTestComment);
  const failedTests = report === undefined ? [] : readFailedTests(report.body);
  if (failedTests.length === 0) {
    return "";
  }
  const firstName = failedTests[0].name;
  const otherCount = failedTests.length - 1;
  if (otherCount === 0) {
    return ` 실패한 테스트: ${firstName}.`;
  }
  return ` 실패한 테스트: ${firstName} 외 ${otherCount}개.`;
}

// 지금 탭 말고 다른 곳에 누를 것이 있는가. 병합 대기의 PR 탭처럼 할 일이 지금 탭에 있거나,
// 한도로 쉴 때처럼 할 일이 없으면 「할 일 보기」로 개요에 보내지 않는다
function hasTodoElsewhere(
  personTodo: PersonGuideWithReason,
  issueNumber: number,
  pathname: string,
): boolean {
  const { guide, reasonComment } = personTodo;
  const links = makePersonLinks(guide.actions, issueNumber, reasonComment);
  const hasLinkToOtherPlace = links.some((link) => link.path !== pathname);
  // 「다시 돌리기」는 링크가 아니라 개요 탭의 할 일에서 누르는 버튼이다
  return hasLinkToOtherPlace || guide.actions.includes(PersonAction.RERUN);
}
