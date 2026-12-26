/** 「Claude 대화」 탭이 본문을 그리는 쪽에 넘기는 값입니다. 본문은 다른 기능의 컴포넌트라 라우트 화면이 이어요. */
export interface ClaudeLogBody {
  // .jsonl 원문
  readonly text: string;
  // 마지막 몇 항목까지 그릴지
  readonly limit: number;
  // 참이면 도구 결과를 첫 줄만 보여요
  readonly compact: boolean;
  // 참이면 긴 줄을 바꿔 다 보여요
  readonly wrap: boolean;
}
