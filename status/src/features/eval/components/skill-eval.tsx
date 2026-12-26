import type { JSX } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { EvalCompare } from "@/features/eval/components/eval-compare";
import { SourcePicker } from "@/features/eval/components/source-picker";
import { type SkillEvalView, useSkillEval } from "@/features/eval/hooks/use-skill-eval";
import styles from "./eval-board.module.css";

/** 스킬 하나의 결과입니다. 후보와 기준을 고르고, 둘을 견준 것을 봐요. */
export function SkillEval({ skill }: { readonly skill: string }): JSX.Element {
  const view: SkillEvalView = useSkillEval(skill);
  if (view.status === "pending") {
    return <QueryLoading />;
  }
  if (view.status === "error") {
    return <QueryErrorNotice error={view.error} />;
  }
  return (
    <>
      <div className={styles.pickers}>
        <SourcePicker label="후보" value={view.candidateParam} options={view.candidateOptions} onChange={view.chooseCandidate} />
        <SourcePicker label="기준" value={view.baselineParam} options={view.baselineOptions} onChange={view.chooseBaseline} />
      </div>
      <p className={styles.pickerHint}>
        <strong>후보</strong>는 지금 볼 결과, <strong>기준</strong>은 견줄 앞 결과예요.
      </p>
      {view.candidate === null
        ? <EmptyState title="이 후보의 결과가 없어요." description="다른 후보를 고르거나 「Eval 돌리기」를 눌러 보세요." />
        : (
          // 견주는 둘이 바뀌면 key 로 열어 둔 사례를 닫는다
          <EvalCompare
            key={`${view.candidateParam}:${view.baselineParam}`}
            skill={skill}
            candidate={view.candidate}
            candidateSource={view.candidateSource}
            baseline={view.baseline}
            baselineSource={view.baselineSource}
            history={view.history}
          />
        )}
    </>
  );
}
