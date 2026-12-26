/** 사람에게 하는 부탁 한 문장입니다. 「~해 주세요」로 끝나요. GitHub 에서 온 말만 데이터 색으로 그리려고 셋으로 나눠 둬요. */
export interface PersonAsk {
  readonly before: string;
  // 코멘트에서 뽑은 대상(완료 기준, 검사 이름, 파일 이름)이나 엔진이 적은 부탁 문장. 없으면 null
  readonly target: string | null;
  readonly after: string;
}
