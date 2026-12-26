export interface ClaudeLogBody {
  readonly text: string;
  readonly limit: number;
  readonly compact: boolean;
  readonly wrap: boolean;
}
