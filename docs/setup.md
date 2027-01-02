# 작업 저장소에 Claude 자동화 켜기

> **이 문서는 사람이 읽습니다.**

이 문서를 따라 하면 작업 저장소의 GitHub 이슈(Issues 탭)에 `claude` 라벨을 붙였을 때 Claude 가 PR 을 올린다.  
자동화가 어떻게 도는지는 [동작 흐름](flow.md)에 그림으로 있다.

작업 저장소는 어떤 구조여도 된다.  
엔진이 요구하는 것은 아래에서 복사하는 파일뿐이다.  
4단계에서 대시보드를 켜면 뒤의 설정과 확인을 화면에서 한다.

## 1단계: 엔진 저장소 올리기

1. 이 저장소를 GitHub 공개 저장소 하나로 올린다.  
   워크플로가 토큰 없이 엔진을 clone 한다.
2. 파일에 적힌 엔진 주소 `soo-ai-agent/claude-issue-worker` 를 올린 주소로 바꾼다.  
   바꿀 곳은 세 종류다.
   - `.github/workflows/*.yml` 의 `ENGINE_REPOSITORY`.  
     아홉 파일에 한 줄씩 있다.
   - `<모듈>/template/.github/workflows/*.yml` 의 `uses:` 와 맨 위 주석.  
     여섯 파일에 있다.
   - `status/src/config/dashboard.ts` 의 `ENGINE_REPOSITORY_URL`.  
     대시보드가 넣을 파일과 문서로 가는 링크에 쓴다.

   저장소 맨 위에서 아래 명령으로 한 번에 바꾼다.  
   `<소유자>/<저장소>` 자리에 올린 주소를 적는다.

   ```bash
   grep -rl 'soo-ai-agent/claude-issue-worker' .github */template status/src \
     | xargs perl -pi -e 's#soo-ai-agent/claude-issue-worker#<소유자>/<저장소>#g'
   ```

한 번만 하면 된다.  
작업 저장소가 늘어도 엔진 저장소는 하나다.

## 2단계: 작업 저장소에 파일 복사하기

복사할 파일은 모듈마다 `template/` 폴더에 있다.  
엔진 저장소 맨 위에서 아래 명령으로 한 번에 작업 저장소 맨 위로 합쳐 복사하고, 기본 브랜치에 올린다.  
`<작업 저장소>` 자리에 그 폴더의 경로를 적는다.

```bash
for module in shared dispatch work review test workspace eval; do
  cp -r "$module/template/." "<작업 저장소>/"
done
```

같은 이름의 파일이 있으면 덮어쓴다.  
작업 저장소에 이미 `CLAUDE.md` 나 `.claude/settings.json` 이 있으면 먼저 커밋해 두고, 복사한 뒤 두 내용을 합친다.

`test`, `workspace`, `eval` 은 선택이다.  
쓰지 않을 모듈은 명령에서 이름을 뺀다.  
`brain/` 도 선택이다.  
대시보드의 「브레인」 메뉴와 일꾼의 개발일지를 쓰지 않으려면 복사한 뒤 지운다.

`test` 를 빼면 테스터를 쓰지 않는다.  
그러면 일꾼이 올린 PR 은 바로 리뷰된다.  
테스터를 쓰면 `.github/claude.yml` 의 `CLAUDE_TEST_COMMAND` 에 그 저장소의 타입 검사와 테스트 명령을 꼭 적는다.  
`CLAUDE_TEST_PATHS` 에는 테스트 파일의 경로 패턴을 적는다.  
둘 중 하나라도 없으면 테스터가 테스트하지 않고 멈춘다.

Eval 을 쓰면 `claude-eval.yml` 의 `branches: [main]` 을 작업 저장소의 기본 브랜치 이름으로 바꾼다.

| 파일                                        | 모듈        | 하는 일                                                                       |
|---------------------------------------------|-------------|-------------------------------------------------------------------------------|
| `.github/workflows/claude-dispatch.yml`     | `dispatch`  | 이슈가 바뀌거나 역할이 끝날 때 착수하고, 정리하고, PR 의 CI 를 지켜본다(필수) |
| `.github/workflows/claude-work.yml`         | `work`      | 착수, 테스터, 리뷰어, 지켜보기가 띄울 때 코드를 고친다(필수)                  |
| `.github/workflows/claude-test.yml`         | `test`      | 일꾼이 PR 을 올리면 테스트를 쓰고 돌린다(선택)                                |
| `.github/workflows/claude-review.yml`       | `review`    | PR 이 테스트를 통과하면(테스터가 없으면 PR 이 올라오면) 리뷰한다(필수)        |
| `.github/workflows/claude-workspace.yml`    | `workspace` | 대시보드의 「새 이슈」에서 초안 대화를 할 때 띄운다(선택)                     |
| `.github/workflows/claude-eval.yml`         | `eval`      | 스킬이나 평가 사례를 고치면 스킬을 채점한다(선택, 「Eval」 메뉴가 읽는다)     |
| `.github/ISSUE_TEMPLATE/claude-task.yml`    | `dispatch`  | GitHub 에서 새 이슈를 만들 때 쓰는 양식(선택, `claude` 라벨이 붙는다)         |
| `.github/claude.yml`                        | `shared`    | 역할, 스킬, 리뷰 기준 설정(전부 선택이다)                                     |
| `.claude/skills/claude-issue/SKILL.md`      | `dispatch`  | 요구사항을 GitHub 이슈로 올리는 로컬 스킬(선택)                               |
| `.claude/skills/minimal-tests/SKILL.md`     | `test`      | 테스터가 테스트를 쓰는 기준(`claude.yml` 의 `CLAUDE_TEST_SKILLS` 가 싣는다)   |
| `.claude/skills/code-reviewer/SKILL.md`     | `review`    | 리뷰어가 PR 을 읽는 기준(`claude.yml` 의 `CLAUDE_REVIEW_SKILLS` 가 싣는다)    |
| `.claude/skills/agentic-coding/SKILL.md`    | `work`      | 코딩 일을 맡았을 때의 순서, 확인, 보고 방식(선택)                             |
| `.claude/skills/commit-convention/SKILL.md` | `work`      | 커밋 메시지 형식과 커밋 단위(선택)                                            |
| `.claude/skills/commit-splitting/`          | `work`      | 섞인 변경을 역할별 커밋으로 나누는 절차(선택)                                 |
| `.claude/skills/markdown-style/SKILL.md`    | `shared`    | Markdown 파일의 줄 길이, 표, 목록 형식(선택)                                  |
| `.claude/evals/code-reviewer/`              | `eval`      | `code-reviewer` 스킬을 채점할 평가 사례(선택, Eval 을 쓸 때만 쓰인다)         |
| `.claude/settings.json`, `.claude/hooks/`   | `shared`    | 위험한 명령과 설정 파일 편집을 막고 편집마다 체크포인트를 남기는 훅(선택)     |
| `CLAUDE.md`                                 | `shared`    | 프로젝트 기억(선택, `<채우기>` 를 저장소에 맞게 고친다)                       |
| `brain/`                                    | `work`      | 설계 결정과 개발일지 노트(선택, 대시보드의 「브레인」 메뉴가 보여 준다)       |

`claude-issue` 는 로컬 Claude Code 가 쓰는 스킬이다.  
Claude Code 에 "이 요구사항을 GitHub 이슈로 올려줘" 라고 하면:

1. 요구사항을 `## 목표`, `## 배경`, `## 고칠 범위`, `## 완료 기준` 절이 있는 GitHub 이슈 본문으로 쓴다.  
   정하지 못한 완료 기준은 사용자에게 묻는다.
2. 제목과 본문을 보여 주고 승인을 받는다.
3. `gh issue create --label claude` 로 작업 저장소의 Issues 탭에 GitHub 이슈를 만든다.  
   `claude` 라벨이 붙었으므로 바로 착수된다.

이미 있는 이슈 번호를 주면 새로 만들지 않고 그 이슈의 본문을 같은 형식으로 고친다(`gh issue edit`).  
`gh` CLI 로그인(`gh auth login`)과 작업 저장소 쓰기 권한이 필요하다.

워크플로 파일 이름은 바꾸지 않는다.  
엔진이 이 이름으로 워크플로를 띄운다.

## 3단계: GitHub 웹에서 설정하기

| 위치                                       | 설정                                                                                |
|--------------------------------------------|-------------------------------------------------------------------------------------|
| Settings > Secrets and variables > Actions | Secret `CLAUDE_CODE_OAUTH_TOKEN`(로컬에서 `claude setup-token` 으로 발급)           |
| Settings > Secrets and variables > Actions | 선택: Secret `CLAUDE_MCP_ENV`(`.mcp.json` 의 `${이름}` 값을 한 줄에 `이름=값` 으로) |
| Settings > Secrets and variables > Actions | 선택: Secret `CLAUDE_SKILLS_TOKEN`(비공개 공유 스킬 저장소를 읽을 토큰)             |
| Settings > Actions > General               | "Allow GitHub Actions to create and approve pull requests" 켜기                     |
| Settings > General > Pull Requests         | "Automatically delete head branches" 켜기                                           |
| Settings > Secrets and variables > Actions | 선택: Secret `ANTHROPIC_API_KEY`(Eval 을 API 키로 돌릴 때만)                        |
| Issues > Labels                            | `claude` 만들기(다른 `claude-*` 라벨은 엔진이 처음 붙일 때 생긴다)                  |
| Settings > Branches                        | 기본 브랜치에 PR 없이 push 하지 못하게 보호 규칙 추가                               |

엔진을 돌리는 데는 개인 접근 토큰(PAT)이 필요 없다.  
워크플로가 실행마다 받는 `GITHUB_TOKEN` 을 쓴다.  
토큰은 대시보드(4단계)와 비공개 공유 스킬 저장소(5단계)를 쓸 때만 만든다.

## 4단계: 대시보드 켜기

선택이다.  
[대시보드](../status/README.md)는 이슈가 어느 단계에 있는지 보여 주고, 새 이슈 맡기기와 설정 고치기, 설치 점검을 화면에서 하게 해 준다.  
켜지 않아도 엔진은 돈다.

GitHub Pages 에 올리므로 작업 저장소가 공개이거나 Pages 를 쓸 수 있는 요금제여야 한다.  
무료 요금제의 비공개 저장소면 `status` 잡의 주석을 풀지 않고 내 컴퓨터에서 [직접 실행](../status/README.md#직접-실행하기)한다.

1. 작업 저장소 Settings > Pages 의 Source 를 "GitHub Actions" 로 바꾼다.
2. 그다음에 `claude-dispatch.yml` 맨 아래 `status` 잡의 주석을 풀어 기본 브랜치에 올린다.  
   Source 를 바꾸기 전에 `status` 잡이 돌면 그 실행은 실패로 남는다.  
   2단계의 파일을 아직 올리지 않았다면 1번을 먼저 하고 같은 커밋에 넣어도 된다.
3. Actions 탭 > `claude-dispatch` > "Run workflow" 로 한 번 띄운다.  
   주소는 `https://<소유자>.github.io/<저장소>/` 다.
4. 그 주소를 열어 토큰을 넣는다.  
   토큰 화면의 「GitHub 에서 토큰 만들기」 버튼이 필요한 권한을 미리 채워 준다.

## 5단계: 저장소에 맞게 설정하기

`.github/claude.yml` 의 항목은 `CLAUDE_TEST_SKILLS` 와 `CLAUDE_REVIEW_SKILLS` 만 켜져 있고 나머지는 주석으로 꺼져 있다.  
꺼진 항목은 엔진 기본값으로 돈다.  
작업 저장소에 역할이나 스킬이 있으면 필요한 줄의 주석을 풀고 값을 적는다.

항목과 기본값은 [설정](settings.md)에 있다.  
대시보드를 켰으면 대부분의 값을 「설정」 메뉴에서 고친다.  
거기에 없는 항목은 `.github/claude.yml` 을 직접 고친다.  
저장하면 `.github/claude.yml` 에 커밋된다.  
테스터의 검사 명령과 테스트 경로는 「E2E 테스트」 > 「설정」의 「빠른 설정」이 저장소를 보고 추천한다.

### 공유 스킬 저장소 쓰기

여러 작업 저장소가 같은 스킬을 쓰면 스킬을 별도 GitHub 저장소 하나에 모은다.

1. 스킬 저장소를 `skills/<그룹>/<이름>/SKILL.md` 구조로 만든다.  
   `SKILL.md` 맨 위에 `name`, `description` 을 적고, 출처를 남기려면 옆에 `PURPOSE.md` 를 둔다.  
   스킬 이름은 그룹이 달라도 저장소 전체에서 겹치지 않게 짓는다.
2. 작업 저장소의 `.github/claude.yml` 에 적는다.

   ```yaml
   CLAUDE_SKILLS_REPO: "my-org/agent-skills"
   CLAUDE_SKILLS_REF: "main"           # 비우면 기본 브랜치. 태그나 커밋 sha 로 고정해도 된다
   CLAUDE_SKILLS_GROUPS: "common,react,react-web" # 비우면 모든 그룹
   CLAUDE_WORK_SKILLS: "agentic-coding,commit-convention"
   ```

3. 스킬 저장소가 비공개면 그 저장소의 Contents 읽기 권한만 있는 fine-grained 토큰을 만들어 작업 저장소의 Actions Secret `CLAUDE_SKILLS_TOKEN` 에 넣는다.  
   공개 저장소면 넣지 않아도 된다.

어느 그룹을 쓸지는 대시보드의 「스킬」 메뉴 「분류」 탭이 작업 저장소의 코드를 보고 추천한다.  
위 예시는 React 웹 프로젝트의 값이다(화면 계층 스킬 `layer-*` 는 `react-web` 그룹에 있다).

엔진이 실행마다 그 저장소를 받아 고른 그룹의 스킬을 Claude 에 싣는다.  
받은 스킬은 작업 저장소에 커밋되지 않는다.  
같은 이름의 로컬 스킬이 있으면 로컬이 이긴다.  
대시보드에서 공유 스킬을 고치면 기본 브랜치에 바로 쓰지 않고 `skills/<create|update|delete>-<이름>-<시각>` 브랜치와 PR 로 올린다.

스킬 저장소를 git submodule 로 넣고 그 저장소의 `apply.sh` 로 `.claude/skills` 에 링크하는 방식은 로컬 Claude Code 에서만 돈다.  
엔진의 워크플로는 submodule 을 받지 않아 링크한 스킬을 읽지 못한다.

## 6단계: 확인하기

대시보드를 켰으면 화면에서 확인한다.

1. 「설정」 > 「시스템」의 「설치 점검」 요약이 "엔진이 돌 준비가 됐어요" 인지 본다.  
   「선택」이 붙은 줄은 그 기능을 쓸 때만 있으면 된다.  
   「PR 열기 허용」 줄은 대시보드가 읽을 수 없는 설정이라 늘 "직접 확인" 이다.  
   3단계에서 켰는지 직접 본다.
2. 홈의 「새 이슈」로 첫 이슈를 맡긴다.  
   하고 싶은 일을 적으면 Claude 가 초안을 써 준다(`claude-workspace.yml` 이 있을 때).  
   제목과 본문을 직접 적어도 된다.  
   본문에 `## 완료 기준` 과 항목이 하나 이상 있어야 착수한다.
3. 홈의 「이슈가 지나는 순서」에서 「시작 전」의 수가 늘고, 착수되면 「지금 처리 중」에 그 이슈가 나타나는지 본다.  
   사람이 나서야 할 일은 홈의 「내가 할 일」에 뜬다.

대시보드를 켜지 않았으면 GitHub 웹에서 확인한다.

1. 작업 저장소의 Issues 탭에서 GitHub 이슈를 두 개 만든다.  
   본문에 `## 완료 기준` 과 항목을 하나 이상 적고 `claude` 라벨을 붙인다.
2. Actions 탭에 `claude-dispatch` 실행이 라벨을 붙인 직후에 생기는지 본다.
3. 번호가 작은 이슈에만 "🤖 착수했어요" 코멘트와 `claude-working` 라벨이 붙는지 본다.
4. 그 이슈의 PR 이 올라온 뒤, 일꾼이 끝나며 뜬 `claude-dispatch` 에서 둘째 이슈가 착수되는지 본다.
5. PR 에 "🧪 Claude 테스트" 코멘트가 달리고, 통과한 뒤 "🔍 Claude 코드 리뷰" 코멘트가 달리는지 본다.

안 될 때는 다음 순서로 본다.  
대시보드를 켰으면 먼저 「설치 점검」에서 없거나 꺼진 것을 본다.

1. Actions 탭에 `claude-dispatch` 실행이 있는가.  
   없으면 워크플로 파일이 기본 브랜치에 없다.  
   예약(`schedule`)으로 뜬 실행이 없는 것은 고장이 아니다.  
   GitHub 은 예약을 제때 띄운다고 보장하지 않는다.  
   `*/10` 으로 적은 저장소에서 실제 간격은 중앙값 116분, 가장 길 때 26시간이었다.  
   그래서 착수는 이벤트로 돈다.
2. 이슈에 `claude-sent` 라벨이 붙었는가.  
   붙지 않았으면 먼저 `claude-working` 이나 `claude-limit` 이 붙은 다른 이슈나 PR 이 있는지 본다.  
   있으면 차례를 기다리는 것이다.  
   없으면 쓰기 권한자가 `claude` 라벨을 붙였는지 본다.  
   `❓` 코멘트가 달렸으면 본문에 `## 완료 기준` 이 있는지, 본문을 마지막으로 고친 사람이 쓰기 권한자인지 본다.
3. `claude-work` 실행 로그에 인증 오류가 있는가.  
   있으면 `CLAUDE_CODE_OAUTH_TOKEN` 을 다시 발급한다.

## 켠 다음 자주 하는 일

| 하고 싶은 일       | GitHub 에서                                                          | 대시보드에서                                   |
|--------------------|----------------------------------------------------------------------|------------------------------------------------|
| 새 이슈 맡기기     | 이슈 본문에 `## 완료 기준` 을 적고 `claude` 라벨을 붙인다            | 홈이나 「이슈」의 「새 이슈」                  |
| 다음 개발 추천받기 | 없다                                                                 | 홈 맨 아래의 「Claude 에게 추천받기」          |
| 자동 착수 끄기     | Actions 탭 > `claude-dispatch` > "Disable workflow"                  | 「자동화」의 「자동화 끄기」                   |
| 확인 주기 바꾸기   | `claude-dispatch.yml` 의 `cron`                                      | 없다                                           |
| 이슈를 다시 시키기 | 그 이슈에 코멘트를 단다(라벨은 건드리지 않는다)                      | 그 이슈의 「개요」에서 코멘트를 남긴다         |
| 멈춘 작업 풀기     | 이슈에서 `claude-working` 라벨을 뗀다(그대로 둬도 2시간 뒤에 풀린다) | 없다                                           |
| 멈춘 PR 찾기       | PR 목록에서 `label:claude-halted` 로 거른다                          | 홈의 「내가 할 일」, 「이슈」 > 「내가 할 일」 |
| 손으로 일 시키기   | Actions 탭 > `claude-work` > "Run workflow" 에 지시를 적는다         | 없다                                           |
| 빠진 설치 찾기     | 위 「안 될 때」의 순서로 본다                                        | 「설정」 > 「시스템」의 「설치 점검」          |
