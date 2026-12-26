export const EVAL_BRANCH: string = "claude-eval";

export const DEFAULT_EVAL_WORKFLOW: string = "claude-eval.yml";

export function getEvalWorkflow(values: Readonly<Record<string, string>>): string {
  return values.CLAUDE_EVAL_WORKFLOW || DEFAULT_EVAL_WORKFLOW;
}
