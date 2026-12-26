/** 줄을 마지막으로 고친 커밋 하나입니다. GitHub 에서 온 값은 확인한 뒤에만 담아요. */
export interface LineChange {
  readonly sha: string;
  // 커밋 메시지의 첫 줄
  readonly title: string;
  // ISO 시각
  readonly committedAt: string;
  // GitHub 계정 이름. 계정을 알 수 없으면 커밋에 적힌 이름, 그것도 없으면 빈 글자
  readonly author: string;
  // GitHub 의 그 커밋 화면. 응답의 주소를 쓰지 않고 sha 로 만든다
  readonly url: string;
}
