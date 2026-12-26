import type { UseMutationResult } from "@tanstack/react-query";
import { useState } from "react";
import { type Location, useLocation } from "react-router-dom";

import { useCreateComment } from "@/features/dashboard/hooks/use-create-comment";
import type { ToCommentState } from "@/features/dashboard/types/to-comment-state";
import type { Comment } from "@/types/github/comment";

export interface CommentFormView {
  readonly body: string;
  readonly changeBody: (body: string) => void;
  readonly canSubmit: boolean;
  readonly submit: () => void;
  readonly error: Error | null;
  // 코멘트를 적는 답(부탁 카드)으로 왔으면 그 이동의 key. 아니면 null. 같은 버튼을 다시 눌러도 이동마다 값이 달라요
  readonly askedVisit: string | null;
}

/** 코멘트 칸이 그릴 값입니다. 남기는 데 성공하면 칸을 비워요. */
export function useCommentForm(issueNumber: number): CommentFormView {
  const [body, setBody] = useState<string>("");
  const creation: UseMutationResult<Comment, Error, string> = useCreateComment(issueNumber);
  const location: Location<ToCommentState | null> = useLocation();

  function submit(): void {
    creation.mutate(body.trim(), { onSuccess: (): void => setBody("") });
  }

  return {
    body: body,
    changeBody: setBody,
    canSubmit: !creation.isPending && body.trim() !== "",
    submit: submit,
    error: creation.error,
    askedVisit: location.state?.toComment === true ? location.key : null,
  };
}
