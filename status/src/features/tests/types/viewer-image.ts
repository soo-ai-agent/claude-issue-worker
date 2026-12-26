/** 크게 볼 그림 하나입니다. */
export interface ViewerImage {
  readonly name: string;
  // 사람이 읽는 이름(테스트 이름)
  readonly title: string;
  readonly blob: Blob;
  readonly width: number;
  readonly height: number;
}
