/** 등록한 작업 공간입니다. Claude 는 branch 에 커밋을 올립니다. folder 는 파일 탭에 보일 범위이고, Claude 에게는 그 폴더 위주로 고치라고만 알립니다. */
export interface Workspace {
  readonly name: string;
  readonly branch: string;
  readonly folder: string;
}
