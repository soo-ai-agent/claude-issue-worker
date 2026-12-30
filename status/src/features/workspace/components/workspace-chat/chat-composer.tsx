// 요청을 적어 보내는 칸. 도는 실행이 있으면 보내기를 막고 멈추기 버튼을 보여 준다
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { REPOSITORY } from "@/config/dashboard";
import { EngineMissingNotice } from "@/features/settings/components/engine-missing-notice";
import { isNotFound } from "@/lib/error-message";
import { cancelRun } from "@/lib/github/run";
import { sendMessage, workspaceRunsOptions } from "@/lib/github/workspace";
import { getWritingKey, loadStoredText, saveStoredText } from "@/lib/storage";
import styles from "./workspace-chat.module.css";
import type { WorkflowRun } from "@/types/github";
import type { Workspace } from "@/types/shared";

interface ChatComposerProps {
  workspace: Workspace;
  threadId: string;
  // 이 작업에서 아직 끝나지 않은 실행
  busyRun: WorkflowRun | null;
  // 보냈는데 실행이 아직 목록에 뜨지 않았다
  isWaitingForRun: boolean;
  onSent: () => void;
}

export function ChatComposer({
  workspace,
  threadId,
  busyRun,
  isWaitingForRun,
  onSent,
}: ChatComposerProps) {
  // 「파일」이나 「변경분」 탭을 보고 와도 쓰던 요청이 남게 브라우저에 저장한다
  const promptKey = getWritingKey(REPOSITORY, `workspace-prompt:${workspace.name}`);
  const [prompt, setPrompt] = useState(() => loadStoredText(promptKey));
  const queryClient = useQueryClient();
  const send = useMutation({
    mutationFn: sendMessage,
    // 답이 오기 전에 다른 탭으로 옮겨도 불린다. 보낸 요청이 남아 있다 되살아나면 두 번 보내게 된다
    onSuccess: () => saveStoredText(promptKey, ""),
    onSettled: () => queryClient.invalidateQueries({ queryKey: workspaceRunsOptions().queryKey }),
  });
  // 워크플로 파일이 없는 저장소에 보내면 GitHub 은 404 로 답한다
  const isWorkflowMissing = isNotFound(send.error);

  function changePrompt(text: string) {
    setPrompt(text);
    saveStoredText(promptKey, text);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = { workspace, threadId, prompt: prompt.trim() };
    send.mutate(message, {
      onSuccess: () => {
        setPrompt("");
        onSent();
      },
    });
  }

  return (
    <form className={styles.composer} onSubmit={submit}>
      <label className="sr-only" htmlFor="workspace-prompt">
        요청
      </label>
      <textarea
        id="workspace-prompt"
        required
        rows={3}
        placeholder="무엇을 할까요? 예: README 에 설치 방법을 적어 줘"
        value={prompt}
        onChange={(event) => changePrompt(event.target.value)}
      />
      <div className={styles.composerFoot}>
        <span className={styles.hint}>
          <Hint busyRun={busyRun} isWaitingForRun={isWaitingForRun} />
        </span>
        {busyRun !== null && <StopRunButton run={busyRun} />}
        <Button
          type="submit"
          data-variant="primary"
          disabled={busyRun !== null || isWaitingForRun || send.isPending}
        >
          보내기
        </Button>
      </div>
      {isWorkflowMissing && <EngineMissingNotice />}
      {send.error !== null && !isWorkflowMissing && <QueryErrorNotice error={send.error} />}
    </form>
  );
}

interface HintProps {
  busyRun: WorkflowRun | null;
  isWaitingForRun: boolean;
}

function Hint({ busyRun, isWaitingForRun }: HintProps) {
  if (busyRun !== null) {
    return (
      <>
        이 작업의 실행이 끝나야 보낼 수 있어요. <a href={busyRun.html_url}>GitHub 에서 보기</a>
      </>
    );
  }
  return isWaitingForRun ? "실행이 시작되기를 기다려요." : "한 번에 몇 분 걸려요.";
}

function StopRunButton({ run }: { run: WorkflowRun }) {
  const [isAsking, setIsAsking] = useState(false);
  const queryClient = useQueryClient();
  const stop = useMutation({
    mutationFn: cancelRun,
    onSettled: () => queryClient.invalidateQueries({ queryKey: workspaceRunsOptions().queryKey }),
  });

  function closeConfirm() {
    setIsAsking(false);
  }

  return (
    <>
      <Button onClick={() => setIsAsking(true)}>멈추기</Button>
      {stop.isError && <QueryErrorNotice error={stop.error} />}
      {isAsking && (
        <ConfirmDialog
          title="실행을 멈출까요?"
          confirmLabel="멈추기"
          isPending={stop.isPending}
          onConfirm={() => stop.mutate(run.id, { onSettled: closeConfirm })}
          onClose={closeConfirm}
        >
          <p>지금 멈추면 이번 차례에 Claude 가 만든 커밋은 브랜치에 남지 않고, 답도 받지 못해요.</p>
        </ConfirmDialog>
      )}
    </>
  );
}
