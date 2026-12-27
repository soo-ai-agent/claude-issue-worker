export const EVAL_BRANCH = "claude-eval";

export const DEFAULT_EVAL_WORKFLOW = "claude-eval.yml";

export function getEvalWorkflow(values: Record<string, string>): string {
  return values.CLAUDE_EVAL_WORKFLOW || DEFAULT_EVAL_WORKFLOW;
}
