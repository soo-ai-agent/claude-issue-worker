import type { JSX } from "react";
import type { PromptChoice } from "@/features/prompt/types/prompt-choice";
import { useMutation, useQueryClient, type QueryClient, type UseMutationResult } from "@tanstack/react-query";
import { useNavigate, type NavigateFunction } from "react-router";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import { ISSUE_DRAFT_WORKSPACE } from "@/config/dashboard";
import { ISSUES_PATH, TOKEN_PATH, getIssuePath } from "@/config/paths";
import styles from "@/features/dashboard/components/new-issue/issue-draft.module.css";
import { usePromptChoice } from "@/features/prompt/hooks/use-prompt-choice";
import { addPromptOptions, makeOptionsText } from "@/features/prompt/utils/prompt-options";
import { boardOptions } from "@/lib/github/board";
import { createIssue } from "@/lib/github/issue";
import { saveThreadIssue, threadsOptions, workspaceQueryKeys } from "@/lib/github/workspace";
import type { Issue } from "@/types/github/issue";
import type { NewIssue } from "@/types/new-issue";
import type { Thread } from "@/types/thread";
import { hasClaudeLabel } from "@/utils/claude-label";
import baseStyles from "@/components/ui/base.module.css";
import { ButtonLink } from "@/components/ui/button-link";

interface CreateIssueFooterProps {
  threadId: string;
  threadIssue: number | null;
  title: string;
  body: string;
  checklistCount: number;
  isReady: boolean;
  isLoading: boolean;
  isBusy: boolean;
  onRemoveSavedDraft: () => void;
}

export function CreateIssueFooter({ threadId, threadIssue, title, body, checklistCount, isReady, isLoading, isBusy, onRemoveSavedDraft }: CreateIssueFooterProps): JSX.Element {
  const navigate: NavigateFunction = useNavigate();
  const queryClient: QueryClient = useQueryClient();
  const choice: PromptChoice = usePromptChoice();
  const creation: UseMutationResult<Issue, Error, NewIssue> = useMutation({
    mutationFn: createIssue,
    onSuccess: (issue: Issue): void => {
      onRemoveSavedDraft();
      saveIssueToThreadCache(issue.number);
      void queryClient.invalidateQueries({ queryKey: boardOptions().queryKey });
      void markThread(issue);
    },
  });
  const createdIssue: Issue | undefined = creation.data;
  const issueNumber: number | null = createdIssue?.number ?? threadIssue;
  const canCreate: boolean = isReady && !isLoading && !isBusy && !creation.isPending;

  // 다시 읽기를 기다리면 그 사이에 떠났다 돌아왔을 때 이슈를 또 만들 수 있다
  function saveIssueToThreadCache(issueNumber: number): void {
    const threadKey: readonly ["workspace-thread", string, string] = workspaceQueryKeys.thread(ISSUE_DRAFT_WORKSPACE, threadId);
    queryClient.setQueryData<Thread | null>(threadKey, (thread: NoInfer<Thread | null> | undefined) => {
      if (thread === undefined || thread === null) {
        return thread;
      }
      return { ...thread, issue: issueNumber };
    });
  }

  // ponytail: 대화에 「이슈로 만듦」을 적지 못해도 이슈는 이미 생겼으니 성공으로 둔다.
  // 그때는 이 대화를 다시 열면 맡기기 버튼이 다시 켜진다
  async function markThread(issue: Issue): Promise<void> {
    try {
      await saveThreadIssue(ISSUE_DRAFT_WORKSPACE, threadId, issue.number);
    } catch {
      return;
    }
    // 그 사이 다시 읽은 옛 대화가 번호를 덮었을 수 있다
    saveIssueToThreadCache(issue.number);
    await queryClient.invalidateQueries({
      queryKey: threadsOptions(ISSUE_DRAFT_WORKSPACE).queryKey,
    });
  }

  const options = { ...choice, skills: [] };
  const choiceText: string = makeOptionsText(options);

  function create(): void {
    const newIssue = { title: title.trim(), body: addPromptOptions(body, options) };
    creation.mutate(newIssue, { onSuccess: openIssue });
  }

  function openIssue(issue: Issue): void {
    // 라벨이 빠진 이슈는 Claude 가 맡지 않으므로 이 화면에 남아 고치는 법을 보여 준다
    if (hasClaudeLabel(issue)) {
      navigate(getIssuePath(issue.number, "overview"));
    }
  }

  if (issueNumber === null) {
    return (
      <>
        <footer className={styles.panelFoot}>
          <span className={styles.hint}>
            {getCreateHint(title, body, checklistCount, isBusy)}
            {canCreate && choiceText !== "" && ` (${choiceText})`}
          </span>
          <ButtonLink to={ISSUES_PATH} onClick={onRemoveSavedDraft}>
            취소
          </ButtonLink>
          <Button data-variant="primary" disabled={!canCreate} onClick={create}>
            이슈로 맡기기
          </Button>
        </footer>
        {creation.error !== null ? <QueryErrorNotice error={creation.error} /> : <></>}
      </>
    );
  }
  if (createdIssue !== undefined && !hasClaudeLabel(createdIssue)) {
    return (
      <>
        <footer className={styles.panelFoot}>
          <span ref={focusNotice} className={styles.hint} tabIndex={-1} role="status">
            #<span className={baseStyles.data}>{issueNumber}</span> 이슈를 만들었지만 Claude 가 맡지 않아요.
          </span>
          <ButtonLink data-variant="primary" to={TOKEN_PATH}>
            토큰 바꾸기
          </ButtonLink>
        </footer>
        <p role="alert">
          토큰에 쓰기 권한이 없어 claude 라벨이 빠졌어요. 쓰기 권한이 있는 토큰으로 바꾼 뒤 GitHub 에서 claude 라벨을 붙여 주세요.{" "}
          <a href={createdIssue.html_url} target="_blank" rel="noopener noreferrer">
            GitHub 에서 이슈 열기(새 탭)
          </a>
        </p>
      </>
    );
  }
  return (
    <footer className={styles.panelFoot}>
      <span className={styles.hint} role="status">
        #<span className={baseStyles.data}>{issueNumber}</span> 이슈로 맡겼어요. 다른 일은 새 대화로 시작해 주세요.
      </span>
      <ButtonLink data-variant="primary" to={getIssuePath(issueNumber, "overview")}>
        진행 상황 보기
      </ButtonLink>
    </footer>
  );
}

function focusNotice(notice: HTMLElement | null): void {
  notice?.focus();
}

function getCreateHint(title: string, body: string, checklistCount: number, isBusy: boolean): string {
  if (isBusy) {
    return "Claude 가 답하는 중이에요. 답을 받은 뒤 고치거나 맡길 수 있어요.";
  }
  if (title === "" && body === "") {
    return "「대화」 칸에 하고 싶은 일을 적으면 Claude 가 완료 기준까지 써 줘요. 직접 써도 돼요.";
  }
  if (checklistCount === 0) {
    return "본문에 '## 완료 기준' 아래 '- 항목' 이 1개 이상 있어야 맡길 수 있어요.";
  }
  if (title.trim() === "") {
    return "제목을 적어야 맡길 수 있어요.";
  }
  return "맡기면 Claude 가 작업, 테스트, 리뷰까지 이어서 해요.";
}
