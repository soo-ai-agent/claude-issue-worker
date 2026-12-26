/** 엔진의 eval 역할이 기본 브랜치의 결과를 쌓는 브랜치입니다. */
export const EVAL_BRANCH: string = "claude-eval";

/** 작업 저장소에 복사해 두는 Eval 워크플로입니다. 설정의 CLAUDE_EVAL_WORKFLOW 로 바꿀 수 있습니다. */
export const EVAL_WORKFLOW: string = "claude-eval.yml";

/** 설정에 적은 Eval 워크플로 파일 이름입니다. 엔진의 next-role.sh, watch 와 같은 값을 씁니다. */
export function evalWorkflowOf(values: Readonly<Record<string, string>>): string {
  return values.CLAUDE_EVAL_WORKFLOW || EVAL_WORKFLOW;
}
