export interface LogLine {
  // 1부터. 머리말 줄은 세지 않아요
  readonly number: number;
  readonly text: string;
  readonly isError: boolean;
}
