export const EVAL_BRANCH: string = "claude-eval";

export const EVAL_WORKFLOW: string = "claude-eval.yml";

export function evalWorkflowOf(values: Readonly<Record<string, string>>): string {
  return values.CLAUDE_EVAL_WORKFLOW || EVAL_WORKFLOW;
}
