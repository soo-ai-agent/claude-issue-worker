// 엔진(작업 저장소의 워크플로와 역할)이 쓰는 이름과, 「동작 방식」 화면이 그리는 역할 설명입니다.
// 이름은 엔진 코드와 같아야 해요. 엔진의 라벨이나 워크플로 이름이 바뀌면 여기만 고치면 돼요.

/** 엔진이 이슈와 PR 에 붙이는 라벨입니다. */
export enum EngineLabel {
  CLAUDE = "claude",
  SENT = "claude-sent",
  WORKING = "claude-working",
  LIMIT = "claude-limit",
  TESTING = "claude-testing",
  REVIEWING = "claude-reviewing",
  FIXING = "claude-fixing",
  CI = "claude-ci",
  PASSED = "claude-passed",
  HALTED = "claude-halted",
}

/** 작업 저장소의 .github/workflows 에 두는 워크플로 파일입니다. */
export enum EngineWorkflow {
  DISPATCH = "claude-dispatch.yml",
  WORK = "claude-work.yml",
  TEST = "claude-test.yml",
  REVIEW = "claude-review.yml",
  EVAL = "claude-eval.yml",
  WORKSPACE = "claude-workspace.yml",
}

export enum RoleKey {
  DISPATCH = "dispatch",
  WORK = "work",
  TEST = "test",
  REVIEW = "review",
  WATCH = "watch",
  CLEANUP = "cleanup",
  EVAL = "eval",
  WORKSPACE = "workspace",
}

export interface Handoff {
  // 어떤 때 넘기는지
  readonly when: string;
  // 이때 붙이는 라벨. 없으면 빈 목록
  readonly labels: readonly EngineLabel[];
  // 다음 역할. null 이면 사람이 이어받아요
  readonly next: RoleKey | null;
}

export interface Role {
  readonly key: RoleKey;
  readonly name: string;
  // 이 역할이 하는 일 한 줄. 로그 화면에서 역할 탭을 고르면 보여요
  readonly about: string;
  readonly workflow: EngineWorkflow;
  readonly trigger: string;
  // 실제 명령은 `…` 로 감싸요. 화면이 코드 글꼴로 보여 줘요
  readonly steps: readonly string[];
  readonly handoffs: readonly Handoff[];
}

export const ROLES: readonly Role[] = [
  {
    key: RoleKey.DISPATCH,
    name: "착수",
    about: "맡을 이슈를 골라 일꾼에게 맡겨요",
    workflow: EngineWorkflow.DISPATCH,
    trigger: "`claude` 라벨을 붙이거나 이슈를 고치거나 코멘트를 달 때, 10분마다, 일꾼·테스터·리뷰어가 끝날 때 돌아요.",
    steps: [
      "`claude` 라벨이 붙은 열린 이슈를 번호가 작은 것부터 읽어요.",
      "완료 기준이 없으면 `❓ 착수 전에 확인할게요` 코멘트로 물어요.",
      "작업 중인 이슈가 있거나 `claude-limit` 이 붙은 곳이 있으면 기다려요. 한 번에 한 이슈만 맡겨요.",
      "`claude-work.yml` 을 띄우고 `🤖 착수했어요` 코멘트를 남겨요.",
    ],
    handoffs: [
      { when: "완료 기준이 없으면", labels: [EngineLabel.SENT], next: null },
      { when: "착수하면", labels: [EngineLabel.SENT, EngineLabel.WORKING], next: RoleKey.WORK },
    ],
  },
  {
    key: RoleKey.WORK,
    name: "일꾼",
    about: "이슈대로 코드를 고쳐 PR 로 올려요",
    workflow: EngineWorkflow.WORK,
    trigger: "착수가 띄울 때, 테스터·리뷰어·지켜보기가 고쳐 달라고 할 때 돌아요.",
    steps: [
      "작업 브랜치(`claude/issue-N`)를 `git checkout` 하고 기준 브랜치를 `git merge` 해요.",
      "첫 회차에만 `claude -p` 로 계획을 세워 `📝` 코멘트로 남겨요. 이때는 읽기만 해요.",
      "`claude -p` 로 코드를 고쳐요. Bash 는 git 커밋 명령과 빌드·테스트 명령만 허락하고, 커밋은 그때그때 `git push` 해요.",
      "PR 이 없으면 새로 열어요(`POST pulls`).",
      "다음 역할을 띄우고 이슈의 `claude-working` 을 떼요.",
    ],
    handoffs: [
      { when: "push 하면", labels: [], next: RoleKey.TEST },
      { when: "테스터를 쓰지 않으면", labels: [], next: RoleKey.REVIEW },
      { when: "변경이 없으면 넘기지 않고", labels: [], next: null },
      { when: "PR 을 고치다 설정이나 테스트 파일을 건드렸으면 push 하지 않고", labels: [EngineLabel.HALTED], next: null },
      { when: "첫 회차에 설정이나 테스트 파일을 건드렸으면 push 하지 않고 이슈에 ⚠️ 만 남겨요", labels: [], next: null },
      { when: "다음 역할을 띄우지 못하면", labels: [EngineLabel.HALTED], next: null },
      { when: "사용량 한도에 걸리면", labels: [EngineLabel.LIMIT], next: RoleKey.WATCH },
    ],
  },
  {
    key: RoleKey.TEST,
    name: "테스터",
    about: "PR 마다 테스트를 쓰고 돌려 통과인지 판정해요",
    workflow: EngineWorkflow.TEST,
    trigger: "일꾼이 PR 을 만들거나 고친 뒤 돌아요.",
    steps: [
      "PR 에 `claude-testing` 을 붙이고, PR 브랜치를 `git checkout` 해 diff 를 읽어요.",
      "`claude -p` 가 완료 기준으로 테스트를 써요. 테스트 경로 밖은 고치지 못해요.",
      "설정의 `CLAUDE_TEST_COMMAND` 를 돌려 통과인지 봐요.",
      "`## 🧪` 코멘트를 남기고 결과와 캡처를 `claude-tests` 브랜치에 올려요.",
    ],
    handoffs: [
      { when: "통과하면", labels: [], next: RoleKey.REVIEW },
      { when: "실패하면", labels: [EngineLabel.FIXING], next: RoleKey.WORK },
      { when: "판정을 못 냈거나, 테스트 밖 파일을 고쳤거나, 고치기를 다 썼으면", labels: [EngineLabel.HALTED], next: null },
    ],
  },
  {
    key: RoleKey.REVIEW,
    name: "리뷰어",
    about: "바뀐 코드를 읽고 고칠 점이 있는지 판정해요",
    workflow: EngineWorkflow.REVIEW,
    trigger: "테스터가 통과시킨 뒤 돌아요. 테스터가 없으면 일꾼이 바로 띄워요.",
    steps: [
      "PR 에 `claude-reviewing` 을 붙이고 diff 와 저장소의 리뷰 규칙을 읽어요.",
      "diff 가 없으면 리뷰하지 않아요.",
      "`claude -p` 가 읽기만 하며 리뷰해요.",
      "`## 🔍` 코멘트에 판정(`VERDICT`)을 남겨요.",
    ],
    handoffs: [
      { when: "승인하면", labels: [EngineLabel.CI], next: RoleKey.WATCH },
      { when: "고칠 점이 있으면", labels: [EngineLabel.FIXING], next: RoleKey.WORK },
      { when: "판정이 없거나 판정 불가(`BLOCKED`)거나 고치기를 다 썼으면", labels: [EngineLabel.HALTED], next: null },
    ],
  },
  {
    key: RoleKey.WATCH,
    name: "지켜보기",
    about: "PR 의 자동 검사를 지켜보다 통과하면 병합해요",
    workflow: EngineWorkflow.DISPATCH,
    trigger: "착수 워크플로가 돌 때마다 함께 돌아요. Claude 는 부르지 않아요.",
    steps: [
      "`claude-limit` 이 붙은 실행은 한도가 풀리면 `rerun` 으로 다시 돌려요.",
      "`claude-ci` PR 의 CI(`check-runs`)를 봐요.",
      "CI 가 실패하면 `## 🛠 CI 실패` 코멘트를 남기고 일꾼을 띄워요.",
      "CI 가 통과하면 `## 🚦 병합 관문` 을 남겨요. 자동 병합이 켜져 있고 관문을 다 지나면 `merge` 해요.",
    ],
    handoffs: [
      { when: "CI 가 통과하고 관문에 걸리거나 관찰 모드면", labels: [EngineLabel.PASSED], next: null },
      { when: "자동 병합이 켜져 있고 관문을 다 지나면 병합하고", labels: [EngineLabel.PASSED], next: RoleKey.CLEANUP },
      { when: "`CLAUDE_AUTO_MERGE` 가 off 면 관문 없이, `CLAUDE_AFTER_PR` 가 off 면 CI 도 보지 않고", labels: [EngineLabel.PASSED], next: null },
      { when: "CI 가 실패하면", labels: [EngineLabel.FIXING], next: RoleKey.WORK },
      { when: "고치기를 다 썼거나 병합에 실패하면", labels: [EngineLabel.HALTED], next: null },
    ],
  },
  {
    key: RoleKey.CLEANUP,
    name: "정리",
    about: "일이 끝난 이슈와 PR 을 닫아요",
    workflow: EngineWorkflow.DISPATCH,
    trigger: "착수 워크플로가 돌 때마다 함께 돌아요.",
    steps: [
      "PR 이 병합된 열린 이슈를 닫아요.",
      "이슈가 닫힌 `claude/issue-N` PR 을 닫고 브랜치를 지워요.",
      "작업 중인 이슈는 건드리지 않아요.",
    ],
    handoffs: [],
  },
  {
    key: RoleKey.EVAL,
    name: "스킬 채점",
    about: "스킬이 바뀌면 사례로 채점해요",
    workflow: EngineWorkflow.EVAL,
    trigger: "스킬이나 평가 사례를 바꾼 PR 과 push 에서 돌아요. 일꾼이 스킬을 고쳐도 띄워요.",
    steps: [
      "스킬마다 평가 사례를 `claude plugin eval` 로 돌려요.",
      "기본 브랜치의 마지막 점수와 견줘 PR 에 코멘트로 남겨요.",
      "점수를 `claude-eval` 브랜치에 쌓아요. 떨어졌으면 실패로 끝내 PR 을 막아요.",
    ],
    handoffs: [],
  },
  {
    key: RoleKey.WORKSPACE,
    name: "대화로 작업",
    about: "대화로 부탁받은 일을 해요",
    workflow: EngineWorkflow.WORKSPACE,
    trigger: "대시보드의 「대화로 작업」이나 새 이슈 화면에서 말을 걸 때 돌아요.",
    steps: [
      "등록한 작업의 브랜치를 `git checkout` 해요. 이슈 초안을 다듬을 때는 읽기만 해요.",
      "`claude -p` 가 요청을 처리하고 고친 곳은 `git commit` 해요.",
      "그 브랜치에 `git push` 하고 대화를 `claude-workspace` 브랜치에 남겨요.",
    ],
    handoffs: [],
  },
];

export interface LabelInfo {
  readonly label: EngineLabel;
  readonly where: string;
  readonly by: string;
  readonly meaning: string;
  readonly personTodo: string;
}

export const LABEL_INFOS: readonly LabelInfo[] = [
  { label: EngineLabel.CLAUDE, where: "이슈", by: "사람", meaning: "Claude 에게 맡긴 이슈예요.", personTodo: "완료 기준을 적고 붙여요." },
  { label: EngineLabel.SENT, where: "이슈", by: "착수", meaning: "착수했거나 질문했어요. 같은 이슈를 두 번 맡기지 않아요.", personTodo: "질문이 있으면 코멘트로 답해요." },
  { label: EngineLabel.WORKING, where: "이슈", by: "착수", meaning: "일꾼이 일하는 중이에요. 일꾼이 끝나면 떼요.", personTodo: "기다려요." },
  { label: EngineLabel.LIMIT, where: "이슈·PR", by: "일꾼·테스터·리뷰어", meaning: "사용량 한도로 쉬어요. 풀리면 지켜보기가 다시 돌려요.", personTodo: "기다려요." },
  { label: EngineLabel.TESTING, where: "PR", by: "테스터", meaning: "테스트 중이에요.", personTodo: "기다려요." },
  { label: EngineLabel.REVIEWING, where: "PR", by: "리뷰어", meaning: "리뷰 중이에요.", personTodo: "기다려요." },
  { label: EngineLabel.FIXING, where: "PR", by: "테스터·리뷰어·지켜보기", meaning: "일꾼이 다시 고치는 중이에요.", personTodo: "기다려요." },
  { label: EngineLabel.CI, where: "PR", by: "리뷰어", meaning: "리뷰를 통과해 CI 를 기다려요.", personTodo: "기다려요." },
  { label: EngineLabel.PASSED, where: "PR", by: "지켜보기", meaning: "모두 통과했어요.", personTodo: "관문 결과를 보고 병합해요." },
  { label: EngineLabel.HALTED, where: "PR", by: "일꾼·테스터·리뷰어·지켜보기", meaning: "자동으로 더 하지 않고 멈췄어요.", personTodo: "멈춘 이유를 읽고 이슈에 코멘트로 어떻게 할지 알려 줘요." },
];

// 커밋 하나의 코드 변경(더한 줄 + 뺀 줄, 문서 제외)이 이 수를 넘으면 「더 잘게 나눠야 해요」로 알려요.
// 출처: 엔진 work/work 의 COMMIT_MAX_LINES (shared/diff-report.js 의 MAX_COMMIT_LINES 와 같은 값)
export const COMMIT_MAX_LINES: number = 200;

// 커밋 제목의 type 과 그 이름. 이 순서로 묶어 보여 줘요. 출처: 엔진 shared/diff-report.js 의 TYPES
export const COMMIT_TYPES: readonly (readonly [string, string])[] = [
  ["feat", "기능 추가"], ["fix", "버그 수정"], ["refactor", "구조 개선"], ["remove", "삭제"], ["rename", "이름 바꾸기"],
  ["style", "형식"], ["test", "테스트"], ["docs", "문서"], ["comment", "주석"], ["chore", "기타 유지보수"],
];
export const NO_COMMIT_TYPE: string = "type 없음";

/** 작업 저장소에서 세컨브레인 노트를 두는 폴더입니다. */
export const BRAIN_FOLDER: string = "brain";
