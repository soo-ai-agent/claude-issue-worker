import { useState } from "react";
import { useLocation } from "react-router-dom";

import { useCreateComment } from "@/features/dashboard/hooks/use-create-comment";

export interface CommentFormView {
  body: string;
  changeBody: (body: string) => void;
  canSubmit: boolean;
  submit: () => void;
  error: Error | null;
  scrollRequestKey: string | null;
}

export function useCommentForm(issueNumber: number): CommentFormView {
  const [body, setBody] = useState("");
  const creation = useCreateComment(issueNumber);
  const location = useLocation();

  function submit() {
    creation.mutate(body.trim(), { onSuccess: () => setBody("") });
  }

  return {
    body,
    changeBody: setBody,
    canSubmit: !creation.isPending && body.trim() !== "",
    submit,
    error: creation.error,
    scrollRequestKey: location.state?.toComment === true ? location.key : null,
  };
}
