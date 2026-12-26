/** 활동 기록의 한 줄입니다. */
export interface ActivityLineView {
  // 처음부터 센 줄 번호. 창이 밀려도 같은 줄은 같은 번호라 새 줄만 더해진다
  readonly key: number;
  readonly text: string;
  // 줄 머리의 표시로 가린 종류(warn, done, fail, say). 표시가 없으면 null
  readonly kind: string | null;
}
