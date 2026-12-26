/** 엔진이 풀지 못한 import 입니다. from 파일의 spec 이 어디를 가리키는지 몰라요. */
export interface ImpactUnresolved {
  readonly from: string;
  readonly spec: string;
}
