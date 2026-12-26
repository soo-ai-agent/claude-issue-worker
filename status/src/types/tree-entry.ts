export interface TreeEntry {
  readonly path: string;
  readonly type: string;
  // 폴더에는 크기가 없다
  readonly size?: number;
  // 내용 번호(git 의 blob sha)와 파일 모드. GitHub 의 git/trees 가 준다. 직접 고쳐 커밋할 때 쓴다
  readonly sha?: string;
  readonly mode?: string;
}
