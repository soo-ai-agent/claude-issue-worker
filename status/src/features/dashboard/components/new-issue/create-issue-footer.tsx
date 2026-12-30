// 초안 칸의 바닥 줄. 초안을 이슈로 맡기고, 맡긴 뒤에는 다음에 할 일을 보여 준다
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import { ISSUE_DRAFT_WORKSPACE } from "@/config/dashboard";
import { ISSUES_PATH, TOKEN_PATH, getIssuePath } from "@/config/paths";
import styles from "@/features/dashboard/components/new-issue/issue-draft.module.css";
import { PromptToolbar } from "@/features/prompt/components/prompt-toolbar";
import { usePromptChoice } from "@/features/prompt/hooks/use-prompt-choice";
import { PromptReader } from "@/features/prompt/types";
import { addPromptOptions } from "@/features/prompt/utils/prompt-options";
import { boardOptions } from "@/lib/github/board";
import { createIssue } from "@/lib/github/issue";
import { saveThreadIssue, threadsOptions, workspaceQueryKeys } from "@/lib/github/workspace";
import type { Issue } from "@/types/github";
import type { Thread } from "@/types/shared";
import { hasClaudeLabel } from "@/utils/claude-label";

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

export function CreateIssueFooter({
  threadId,
  threadIssue,
  title,
  body,
  checklistCount,
  isReady,
  isLoading,
  isBusy,
  onRemoveSavedDraft,
}: CreateIssueFooterProps) {
  const queryClient = useQueryClient();
  const choice = usePromptChoice();
  const [isSkillsOpen, setIsSkillsOpen] = useState(false);
  const creation = useMutation({
    mutationFn: createIssue,
    onSuccess: async (issue) => {
      onRemoveSavedDraft();
      saveIssueToThreadCache(issue.number);
      await queryClient.invalidateQueries({ queryKey: boardOptions().queryKey });
      void markThread(issue);
    },
  });
  const createdIssue = creation.data;
  // 방금 만든 이슈가 없으면 전에 이 대화로 만든 이슈를 쓴다. 한 대화로 이슈를 두 번 만들지 않는다
  const issueNumber = createdIssue?.number ?? threadIssue;
  const canCreate = isReady && !isLoading && !isBusy && !creation.isPending;

  // 읽어 둔 대화에 이슈 번호를 바로 적는다. 다시 읽기를 기다리면 그 사이에 떠났다 돌아왔을 때
  // 맡기기가 켜져 있다. 한 마디도 보내지 않은 대화는 읽어 둔 것이 없어 그대로 둔다
  function saveIssueToThreadCache(issueNumber: number) {
    const threadKey = workspaceQueryKeys.thread(ISSUE_DRAFT_WORKSPACE, threadId);
    queryClient.setQueryData<Thread | null>(threadKey, (thread) => {
      if (thread === undefined || thread === null) {
        return thread;
      }
      return { ...thread, issue: issueNumber };
    });
  }

  // ponytail: 대화에 「이슈로 만듦」을 적지 못해도 이슈는 이미 생겼으니 성공으로 둔다.
  // 그때는 이 대화를 다시 열면 맡기기 버튼이 다시 켜진다
  async function markThread(issue: Issue) {
    try {
      await saveThreadIssue(ISSUE_DRAFT_WORKSPACE, threadId, issue.number);
    } catch {
      return;
    }
    // 대화 파일에 적기 전에 다시 읽은 옛 대화가 번호를 덮었을 수 있어 한 번 더 적는다
    saveIssueToThreadCache(issue.number);
    await queryClient.invalidateQueries({
      queryKey: threadsOptions(ISSUE_DRAFT_WORKSPACE).queryKey,
    });
  }

  function create() {
    creation.mutate({
      title: title.trim(),
      body: addPromptOptions(body, { ...choice, skills: [] }),
    });
  }

  if (issueNumber === null) {
    return (
      <>
        <div className={styles.workerChoice}>
          <PromptToolbar
            reader={PromptReader.WORKER}
            calledSkills={[]}
            isSkillsOpen={isSkillsOpen}
            onToggleSkills={setIsSkillsOpen}
          />
        </div>
        <footer className={styles.panelFoot}>
          <span className={styles.hint}>{getCreateHint(title, body, checklistCount, isBusy)}</span>
          <Link className="button" to={ISSUES_PATH} onClick={onRemoveSavedDraft}>
            취소
          </Link>
          <Button data-variant="primary" disabled={!canCreate} onClick={create}>
            이슈로 맡기기
          </Button>
        </footer>
        {creation.error !== null && <QueryErrorNotice error={creation.error} />}
      </>
    );
  }
  if (createdIssue !== undefined && !hasClaudeLabel(createdIssue)) {
    return (
      <>
        <footer className={styles.panelFoot}>
          <span ref={focusNotice} className={styles.hint} tabIndex={-1} role="status">
            #<span className="data">{issueNumber}</span> 이슈를 만들었지만 Claude 가 맡지 않아요.
          </span>
          <Link className="button" data-variant="primary" to={TOKEN_PATH}>
            토큰 바꾸기
          </Link>
        </footer>
        <p role="alert">
          토큰에 쓰기 권한이 없어 claude 라벨이 빠졌어요. 쓰기 권한이 있는 토큰으로 바꾼 뒤 GitHub
          에서 claude 라벨을 붙여 주세요.{" "}
          <a href={createdIssue.html_url} target="_blank" rel="noopener noreferrer">
            GitHub 에서 이슈 열기(새 탭)
          </a>
        </p>
      </>
    );
  }
  const isJustCreated = createdIssue !== undefined;
  return (
    <footer className={styles.panelFoot}>
      <span
        ref={isJustCreated ? focusNotice : undefined}
        className={styles.hint}
        tabIndex={-1}
        role="status"
      >
        #<span className="data">{issueNumber}</span> 이슈로 맡겼어요.{" "}
        {isJustCreated ? "차례가 오면 Claude 가 시작해요." : "다른 일은 새 대화로 시작해 주세요."}
      </span>
      <Link className="button" data-variant="primary" to={getIssuePath(issueNumber, "overview")}>
        진행 상황 보기
      </Link>
    </footer>
  );
}

// 맡기기 버튼이 사라지므로 초점을 결과 알림으로 옮긴다
function focusNotice(notice: HTMLElement | null) {
  notice?.focus();
}

function getCreateHint(
  title: string,
  body: string,
  checklistCount: number,
  isBusy: boolean,
): string {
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
