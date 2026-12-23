/** 등록한 작업 공간입니다. Claude 는 branch 에 커밋을 올립니다. folder 는 파일 탭에 보일 범위이고, Claude 에게는 그 폴더 위주로 고치라고만 알립니다. */
export interface Workspace {
  readonly name: string;
  readonly branch: string;
  readonly folder: string;
}

export enum TurnState {
  RUNNING = "running",
  DONE = "done",
  FAILED = "failed",
  LIMITED = "limited",
}

export interface TurnCommit {
  readonly sha: string;
  readonly message: string;
}

/** 사람이 한 번 보내고 Claude 가 한 번 답한 차례입니다. 작업 공간 역할이 기록 브랜치에 씁니다. */
export interface Turn {
  readonly run: number;
  readonly at: string;
  readonly prompt: string;
  readonly state: TurnState;
  readonly reply: string;
  readonly activity: string;
  readonly commits: readonly TurnCommit[];
}

export interface Thread {
  readonly id: string;
  readonly title: string;
  readonly turns: readonly Turn[];
  // 이슈 초안 대화로 만든 이슈 번호. 대시보드가 적고, 역할은 기록을 쓸 때 그대로 둔다
  readonly issue?: number;
}

export interface Message {
  readonly workspace: Workspace;
  readonly threadId: string;
  readonly prompt: string;
  // issue-draft 면 코드를 읽기만 하며 이슈 초안을 다듬는다. 없으면 보통 작업 공간
  readonly mode?: string;
}

export interface TreeEntry {
  readonly path: string;
  readonly type: string;
  // 폴더에는 크기가 없다
  readonly size?: number;
  // 내용 번호(git 의 blob sha)와 파일 모드. GitHub 의 git/trees 가 준다. 직접 고쳐 커밋할 때 쓴다
  readonly sha?: string;
  readonly mode?: string;
}

/** 커밋 하나의 파일 목록(GitHub 의 git/trees 응답)입니다. */
export interface CodeTree {
  readonly tree: readonly TreeEntry[];
  // 저장소가 너무 커서 GitHub 이 목록의 일부만 줬다
  readonly truncated: boolean;
}

export interface ChangedFile {
  readonly filename: string;
  readonly status: string;
  readonly additions: number;
  readonly deletions: number;
  // 바이너리이거나 너무 큰 변경은 GitHub 이 patch 를 보내지 않는다
  readonly patch?: string;
}
