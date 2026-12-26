import type { ChangeEvent, JSX } from "react";

import { PageHeader } from "@/components/layouts/page-header";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { RunEvalDialogButton } from "@/features/eval/components/run-eval-dialog-button";
import { SkillEval } from "@/features/eval/components/skill-eval";
import { type EvalBoardView, useEvalBoard } from "@/features/eval/hooks/use-eval-board";
import styles from "./eval-board.module.css";

/** 스킬을 고르고 그 스킬의 채점 결과를 봅니다. 결과가 쌓인 스킬이 없으면 채우는 법을 알려요. */
export function EvalBoard(): JSX.Element {
  const board: EvalBoardView = useEvalBoard();
  if (board.status === "pending") {
    return <QueryLoading />;
  }
  if (board.status === "error") {
    return <QueryErrorNotice error={board.error} />;
  }
  return (
    <section className={styles.page}>
      <PageHeader title="Eval" description="스킬을 채점한 결과예요. PR 에서 점수가 떨어지면 병합이 막혀요.">
        {board.skills.length > 1
          ? (
            <select aria-label="스킬" value={board.skill ?? undefined} onChange={(event: ChangeEvent<HTMLSelectElement>): void => board.pickSkill(event.target.value)}>
              {board.skills.map((name: string): JSX.Element => <option key={name} value={name}>{name}</option>)}
            </select>
          )
          : null}
        <RunEvalDialogButton />
      </PageHeader>
      {board.skill === null
        ? (
          <EmptyState
            title="아직 Eval 결과가 없어요."
            description={(
              <>
                평가 사례(<code>.claude/evals/&lt;스킬&gt;</code>)가 있으면 「Eval 돌리기」로 채울 수 있어요.
              </>
            )}
          />
        )
        : <SkillEval key={board.skill} skill={board.skill} />}
    </section>
  );
}
