import type { JSX } from "react";
import type { FailedTest } from "@/features/tests/types/failed-test";
import { Link } from "react-router";

import { getIssuePath } from "@/config/paths";
import styles from "@/features/dashboard/components/issue/issue-frame.module.css";
import { PersonTodo } from "@/features/dashboard/components/person-todo";
import { Stage } from "@/features/dashboard/types/stage";
import type { StageState } from "@/features/dashboard/types/stage-state";
import { PERSON_ACTION_TEXT, type PersonGuideWithReason, findPersonActionPath } from "@/features/dashboard/utils/person";
import { PersonAction } from "@/features/dashboard/utils/person-guide-text";
import { makeIssuePersonLinks, type PersonLink } from "@/features/dashboard/utils/person-links";
import { NEXT_TEXT } from "@/features/dashboard/utils/stage";
import { findRefixStage, mergeAllComments } from "@/features/dashboard/utils/work-rounds";
import { readFailedTests } from "@/features/tests/utils/test-report";
import type { Comment } from "@/types/github/comment";
import type { PullRequest } from "@/types/github/pull-request";
import type { IssueDetail } from "@/types/issue-detail";
import { hasClaudeLabel } from "@/utils/claude-label";
import { isTestComment } from "@/utils/comment-kind";

interface NowAndNextProps {
  detail: IssueDetail;
  state: StageState;
  pathname: string;
}

export function NowAndNext({ detail, state, pathname }: NowAndNextProps): JSX.Element {
  const now: NowSentence | null = findNowSentence(state, detail);
  const nextText: string | undefined = NEXT_TEXT[state.stage];
  const isLeftOut: boolean = state.stage === Stage.QUEUE && !hasClaudeLabel(detail.issue);
  if (now === null && nextText === undefined) {
    return <></>;
  }
  return (
    <dl className={styles.status}>
      {now !== null ? (
        <div>
          <dt>지금</dt>
          <dd>
            {now.text}
            {now.action !== undefined ? <ResultLink action={now.action} issueNumber={detail.issue.number} pathname={pathname} /> : <></>}
          </dd>
        </div>
      ) : (
        <></>
      )}
      {isLeftOut ? (
        <div>
          <dt>다음</dt>
          <dd>
            claude 라벨이 없어 자동화가 맡지 않아요. <a href={detail.issue.html_url}>GitHub</a> 에서 claude 라벨을 붙여 주세요.
          </dd>
        </div>
      ) : (
        <></>
      )}
      {!isLeftOut && nextText !== undefined ? (
        <div>
          <dt>다음</dt>
          <dd>
            {nextText}
            {state.stage !== Stage.QUEUE && " 지금 할 일은 없어요."}
          </dd>
        </div>
      ) : (
        <></>
      )}
    </dl>
  );
}

interface ResultLinkProps {
  action: PersonAction;
  issueNumber: number;
  pathname: string;
}

function ResultLink({ action, issueNumber, pathname }: ResultLinkProps): JSX.Element {
  const path: string | null = findPersonActionPath(action, issueNumber);
  if (path === null || path === pathname) {
    return <></>;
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

export function IssueTodo({ detail, personTodo, pathname, tab }: IssueTodoProps): JSX.Element {
  const { issue, pullRequest }: IssueDetail = detail;
  const { guide }: PersonGuideWithReason = personTodo;
  if (tab !== "overview") {
    return (
      <dl className={styles.status}>
        <div>
          <dt>지금</dt>
          <dd>
            {guide.whatHappened}
            {hasTodoElsewhere(personTodo, issue.number, pathname) ? (
              <>
                {" "}
                <Link to={getIssuePath(issue.number, "overview")}>할 일 보기</Link>
              </>
            ) : (
              <></>
            )}
          </dd>
        </div>
      </dl>
    );
  }
  const openPullRequest: PullRequest | null = pullRequest?.state === "open" ? pullRequest : null;
  return (
    <section className={styles.person} aria-label="내가 할 일">
      <PersonTodo
        guide={guide}
        issueNumber={issue.number}
        head={null}
        reason={personTodo.reason}
        reasonComment={personTodo.reasonComment}
        isOnOverview
        openPullRequestNumber={openPullRequest?.number ?? null}
      />
    </section>
  );
}

interface NowSentence {
  text: string;
  action?: PersonAction;
}

const REFIX_SENTENCES: Partial<Record<Stage, NowSentence>> = {
  [Stage.TEST]: { text: "테스트를 통과하지 못해 일꾼이 다시 고쳐요.", action: PersonAction.TEST },
  [Stage.REVIEW]: {
    text: "리뷰에서 고칠 점이 나와 일꾼이 다시 고쳐요.",
    action: PersonAction.REVIEW,
  },
  [Stage.CI]: { text: "자동 검사가 실패해 일꾼이 다시 고쳐요.", action: PersonAction.PR },
};

function findNowSentence(state: StageState, detail: IssueDetail): NowSentence | null {
  if (state.stage === Stage.WORK) {
    return findRefixSentence(mergeAllComments(detail));
  }
  if (state.stage === Stage.CLOSED && detail.pullRequest !== null) {
    return { text: makeClosedText(detail.pullRequest) };
  }
  return null;
}

function findRefixSentence(comments: readonly Comment[]): NowSentence | null {
  const stage: Stage | null = findRefixStage(comments);
  const sentence: NowSentence | undefined = stage === null ? undefined : REFIX_SENTENCES[stage];
  if (sentence === undefined) {
    return null;
  }
  if (stage !== Stage.TEST) {
    return sentence;
  }
  return { ...sentence, text: `${sentence.text}${makeFailedTestNote(comments)}` };
}

function makeClosedText(pullRequest: PullRequest): string {
  if (pullRequest.merged_at === null) {
    return `PR #${pullRequest.number} 은 병합되지 않았어요`;
  }
  return `PR #${pullRequest.number} 병합됨`;
}

function makeFailedTestNote(comments: readonly Comment[]): string {
  const report: Comment | undefined = comments.findLast(isTestComment);
  const failedTests: FailedTest[] = report === undefined ? [] : readFailedTests(report.body);
  if (failedTests.length === 0) {
    return "";
  }
  const firstName: string = failedTests[0].name;
  const otherCount: number = failedTests.length - 1;
  if (otherCount === 0) {
    return ` 실패한 테스트: ${firstName}.`;
  }
  return ` 실패한 테스트: ${firstName} 외 ${otherCount}개.`;
}

function hasTodoElsewhere(personTodo: PersonGuideWithReason, issueNumber: number, pathname: string): boolean {
  const { guide, reasonComment }: PersonGuideWithReason = personTodo;
  const links: PersonLink[] = makeIssuePersonLinks(guide.actions, issueNumber, reasonComment);
  const hasLinkToOtherPlace: boolean = links.some((link: PersonLink): boolean => link.path !== pathname);
  return hasLinkToOtherPlace || guide.actions.includes(PersonAction.RERUN);
}
