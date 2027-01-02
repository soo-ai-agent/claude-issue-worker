# 설정

작업 저장소마다 다른 역할, 스킬, 테스트 명령, 리뷰 기준을 엔진을 고치지 않고 바꾸는 방법이다.

## 바꾸는 방법

엔진은 작업 저장소의 폴더 구조를 가정하지 않는다.  
저장소마다 다른 것은 작업 저장소의 설정 파일 `.github/claude.yml` 에 적는다.

```yaml
CLAUDE_NODE_AGENTS: "code=lead fix=lead"        # 일꾼의 역할 (.claude/agents/lead.md)
CLAUDE_WORK_SKILLS: "agentic-coding"            # 일꾼에게 늘 싣는 스킬
CLAUDE_REVIEW_AGENT: "reviewer"                 # 리뷰어의 역할
CLAUDE_REVIEW_RULES_DIR: "docs/code-review"     # 리뷰 규칙 문서 폴더
```

- 항목은 전부 선택이다.  
  파일이 없거나 비어 있어도 엔진 기본값으로 돈다.
- 작업 저장소를 다른 구조로 바꾸면 그 저장소의 `.github/claude.yml` 만 고친다.
- 역할은 작업 저장소의 `.claude/agents/<이름>.md`, 스킬은 `.claude/skills/<이름>/SKILL.md` 에서 찾는다.
- 작업 저장소의 `CLAUDE.md` 와 `.claude/` 는 설정에 적지 않아도 Claude 가 읽는다.
- 테스터와 리뷰어는 PR 브랜치가 아니라 기본 브랜치의 설정 파일과 `.mcp.json` 을 읽는다.  
  그래서 바꾼 설정이 열린 PR 에도 다음 실행부터 들고, PR 이 제 테스트 명령이나 리뷰 설정을 고쳐 쓸 수 없다.

복사해 쓸 설정 파일은 [shared/template/.github/claude.yml](../shared/template/.github/claude.yml)이다.  
자주 쓰는 항목이 예시 값과 함께 주석으로 꺼져 있다.  
`CLAUDE_TEST_SKILLS`(`minimal-tests`)와 `CLAUDE_REVIEW_SKILLS`(`code-reviewer`)만 켜져 있다.

## 하고 싶은 일로 찾기

| 하고 싶은 일                                       | 고치는 항목                                                        | 대시보드에서는                                |
|----------------------------------------------------|--------------------------------------------------------------------|-----------------------------------------------|
| 일꾼이 특정 역할로 일하게 하기                     | `CLAUDE_NODE_AGENTS`                                               | 설정 > 에이전트                               |
| 일꾼, 테스터, 리뷰어에게 스킬 싣기                 | `CLAUDE_WORK_SKILLS`, `CLAUDE_TEST_SKILLS`, `CLAUDE_REVIEW_SKILLS` | 설정 > 스킬                                   |
| 이슈의 종류와 분야 더하기, 분야마다 다른 스킬 싣기 | `CLAUDE_ISSUE_KINDS`, `CLAUDE_ISSUE_AREAS`                         | 설정 > 이슈 자동화 > 이슈 분류                |
| 새 이슈 대화에 스킬 싣기                           | `CLAUDE_ISSUE_SKILLS`                                              | 설정 > 스킬                                   |
| 테스트 통과를 명령으로 판정하기                    | `CLAUDE_TEST_COMMAND`                                              | E2E 테스트 > 설정                             |
| 리뷰어가 특정 역할로 리뷰하게 하기                 | `CLAUDE_REVIEW_AGENT`                                              | 설정 > 에이전트                               |
| 리뷰 규칙 문서를 리뷰어에게 주기                   | `CLAUDE_REVIEW_RULES_DIR`                                          | 없다                                          |
| 통과 기준 바꾸기                                   | `CLAUDE_REVIEW_BAR`                                                | 없다                                          |
| 일꾼과 테스터가 쓸 명령 허용하기                   | `CLAUDE_ALLOWED_TOOLS`                                             | 없다                                          |
| 커밋 메시지 규칙 바꾸기                            | `CLAUDE_COMMIT_RULE`                                               | 없다                                          |
| 역할마다 모델 고르기                               | `CLAUDE_MODEL`, `CLAUDE_WORK_MODEL` 등                             | 설정 > 에이전트                               |
| 멈추기까지의 실패 횟수 정하기                      | `CLAUDE_MAX_ROUNDS`, `CLAUDE_CI_FIX_MAX`                           | 설정 > 이슈 자동화 > 다시 고치기, CI 지켜보기 |
| 자동 병합을 켜고 상한 정하기                       | `CLAUDE_AUTO_MERGE`, `CLAUDE_MERGE_TO_DEFAULT` 등                  | 설정 > 이슈 자동화 > 자동 병합                |
| 스킬 채점 기준 바꾸기                              | `CLAUDE_EVAL_MODEL`, `CLAUDE_EVAL_MARGIN` 등                       | 설정 > 이슈 자동화 > 스킬 채점(Eval)          |
| MCP 서버 쓰기                                      | `.mcp.json`, Secret `CLAUDE_MCP_ENV`                               | 설정 > MCP 서버                               |
| 공유 스킬 저장소 잇기                              | `CLAUDE_SKILLS_REPO`, `CLAUDE_SKILLS_GROUPS`                       | 스킬 > 저장소, 분류                           |

대시보드에서 저장하면 작업 저장소의 `.github/claude.yml` 에(MCP 서버는 `.mcp.json` 에) 커밋된다.  
Secret 은 대시보드가 저장하지 않으므로 GitHub 에서 넣는다.  
「없다」인 항목은 설정 파일을 직접 고친다.  
자동화를 켜고 끄는 일은 설정 항목이 아니다.  
대시보드의 「자동화」 메뉴에서 한다.

## 이슈의 종류와 분야

이슈 본문에 종류와 분야를 적으면 일꾼과 리뷰어가 그에 맞춰 일한다.  
대시보드의 「새 이슈」와 GitHub 이슈 양식에서 고르면 본문에 저절로 들어간다.  
적지 않은 이슈는 종류별 지시 없이 일한다.

```markdown
## 종류

버그 수정

## 분야

프론트엔드, 백엔드
```

| 기본 종류   | 일꾼이 지킬 것                          |
|-------------|-----------------------------------------|
| 기능 추가   | 완료 기준에 없는 기능은 넣지 않는다     |
| 버그 수정   | 원인을 먼저 찾고 그 원인을 고친다       |
| 테스트 추가 | 테스트만 쓰고 제품 코드는 고치지 않는다 |
| 구조 개선   | 겉으로 보이는 동작을 바꾸지 않는다      |

기본 분야는 프론트엔드, 백엔드, 모바일이다.  
더 쓸 것은 한 줄에 하나씩 `이름: 내용` 으로 적는다.

```yaml
CLAUDE_ISSUE_KINDS: |
  문서 정리: 문서만 고치고 코드는 고치지 않는다.
CLAUDE_ISSUE_AREAS: |
  백엔드: api-rules,db-rules
  데이터: sql-rules
```

- `CLAUDE_ISSUE_KINDS` 의 내용은 일꾼이 지킬 것이다.  
  리뷰어는 그것을 어긴 변경을 지적한다.
- `CLAUDE_ISSUE_AREAS` 의 내용은 그 분야의 이슈에서만 일꾼과 리뷰어가 더 읽는 스킬이다.  
  여러 개면 쉼표로 나누고, 없으면 비운다.
- 기본 이름을 다시 적으면 그 내용이 바뀐다.  
  기본 이름을 없앨 수는 없다.
- 이름에는 쉼표와 쌍점을 쓸 수 없다.
- GitHub 이슈 양식은 설정을 읽지 못한다.  
  양식에서도 고르려면 `.github/ISSUE_TEMPLATE/claude-task.yml` 의 `options` 에 같은 이름을 더한다.

## 일꾼 항목

| 항목                      | 뜻                                                                              | 적지 않으면                                                                       |
|---------------------------|---------------------------------------------------------------------------------|-----------------------------------------------------------------------------------|
| `CLAUDE_NODE_AGENTS`      | 노드가 쓸 역할(`"code=lead fix=lead"`)                                          | 역할 없이 돈다                                                                    |
| `CLAUDE_WORK_SKILLS`      | 늘 싣는 스킬 이름(쉼표로 나눈다)                                                | `markdown-style` 만 싣는다                                                        |
| `CLAUDE_NODE_CODE`        | 구현할 때 지시 앞에 붙는 글                                                     | 붙이지 않는다                                                                     |
| `CLAUDE_NODE_FIX`         | 리뷰 지적, 테스트 실패, CI 실패를 고칠 때 지시 앞에 붙는 글                     | "그 지적만 고친다"                                                                |
| `CLAUDE_COMMIT_RULE`      | 커밋 메시지 규칙                                                                | `<type>:<제목>` 형식                                                              |
| `CLAUDE_ALLOWED_TOOLS`    | Claude 가 묻지 않고 쓸 명령(커밋과 `CLAUDE_TEST_COMMAND` 의 명령은 늘 허용된다) | venv, pip, npm 설치와 빌드, `npx tsc`, 파이썬 문법 검사, Playwright 브라우저 설치 |
| `CLAUDE_CONTRACT_PROJECT` | `CONTRACT.md` 를 받아 올 다른 저장소(`<소유자>/<저장소>`)                       | 받지 않는다                                                                       |
| `CLAUDE_DEV_MODE`         | 개발 방식(`sdd` 나 `tdd`, 고르는 법은 [하네스](harness.md))                     | `sdd`                                                                             |

- `CLAUDE_BASE_BRANCH` 에 브랜치 이름(예: `develop`)을 적으면 일꾼이 그 브랜치에서 시작해 그 브랜치로 PR 을 연다.  
  적지 않으면 저장소의 기본 브랜치를 쓴다.  
  그 브랜치는 미리 만들어 둔다.
- 노드는 일의 종류다.  
  이슈에서 온 일은 `code`, 테스터, 리뷰어, 지켜보기가 다시 고치라고 맡긴 일은 `fix` 다.
- 설정에 적은 역할 파일이 없으면 역할 없이 계속한다.

## 테스터 항목

작업 저장소에 `claude-test.yml` 을 복사했을 때만 쓰인다.

| 항목                  | 뜻                                                | 적지 않으면                |
|-----------------------|---------------------------------------------------|----------------------------|
| `CLAUDE_TEST_AGENT`   | 테스터 역할                                       | 역할 없이 테스트한다       |
| `CLAUDE_TEST_SKILLS`  | 늘 싣는 스킬 이름(쉼표로 나눈다)                  | `markdown-style` 만 싣는다 |
| `CLAUDE_TEST_COMMAND` | 테스터가 끝난 뒤 엔진이 돌려 통과를 판정하는 명령 | 테스트하지 않고 멈춘다     |
| `CLAUDE_TEST_PATHS`   | 테스트 파일의 경로 패턴(공백으로 나눈다)          | 테스트하지 않고 멈춘다     |

- 설정에 적은 역할 파일이 없으면 테스트하지 않고 실패로 끝난다.
- `CLAUDE_TEST_COMMAND` 는 테스터를 쓰는 저장소에서 필수다.  
  비어 있으면 PR 에 알리고 `claude-halted` 로 멈춘다.
- `CLAUDE_TEST_COMMAND` 는 `bash -c` 로 저장소 맨 위에서 실행한다.  
  종료 코드가 0 이 아니면 실패다.  
  의존성 설치부터 적는다.  
  예: `npm ci && npx tsc --noEmit && npm test`
- `CLAUDE_TEST_PATHS` 도 테스터를 쓰는 저장소에서 필수다.  
  예: `tests/* *.test.ts`.  
  `*` 는 `/` 도 포함한다.  
  테스터가 이 경로 밖의 파일을 고치면 push 하지 않고 멈춘다.  
  일꾼이 이 경로의 파일을 고쳐도 push 하지 않고 멈춘다.  
  종류가 「테스트 추가」인 이슈의 일꾼은 고칠 수 있다.  
  사람이 push 한 변경은 테스트 명령만 돌리므로 이 항목이 없어도 된다.
- `CLAUDE_TEST_CAPTURE_DIR` 에는 테스트 명령이 캡처를 남기는 폴더(예: `e2e/screenshots`)를 적는다.  
  폴더를 적으면 그 안의 캡처를 Actions 아티팩트 `test-captures` 로 90일 보관하고, PR 의 테스트 코멘트에 실행 주소를 적는다.  
  그 폴더는 `.gitignore` 에 넣는다.  
  캡처를 만드는 일은 테스트 명령이 한다.  
  엔진은 보관만 한다.
- 테스터는 끝날 때마다 결과를 브랜치 `claude-tests` 의 `tests/pr-번호/` 에 덮어 올린다.  
  `result.json`, `report.md`, `command.log`(마지막 400줄), `captures/`(그림만, 한 장 2MB, 40장까지)다.  
  영향 범위를 계산했으면 `impact.json` 과 `graph.json` 도 올린다.  
  대시보드의 E2E 테스트 화면이 이것을 읽는다.  
  올리지 못해도 테스터는 멈추지 않는다.  
  캡처가 기록에 쌓이지 않게 이 브랜치는 늘 커밋 하나로 갈아 끼운다(force push).
- 검사 명령의 출력이 브랜치에 올라가므로, 검사 명령은 토큰과 `CLAUDE_MCP_ENV` 의 값을 받지 않는다.
- 설정 파일은 사람만 고친다.  
  일꾼이나 테스터가 설정 파일을 고치면 push 하지 않고 멈춘다.  
  설정 파일이 테스트 명령과 테스트 경로를 정하기 때문이다.
- 테스터가 묻지 않고 쓸 명령은 일꾼 항목의 `CLAUDE_ALLOWED_TOOLS` 를 함께 쓴다.  
  적지 않으면 venv, pip, pytest, unittest, npm 설치와 빌드, Playwright 브라우저 설치, `npm test`, `npx tsc` 가 허용된다.
- 테스트가 몇 번째 실패에서 멈추는지는 리뷰어 항목의 `CLAUDE_MAX_ROUNDS` 를 함께 쓴다.  
  횟수는 리뷰와 따로 센다.

## 리뷰어 항목

| 항목                      | 뜻                               | 적지 않으면                              |
|---------------------------|----------------------------------|------------------------------------------|
| `CLAUDE_REVIEW_AGENT`     | 리뷰어 역할                      | 역할 없이 리뷰한다                       |
| `CLAUDE_REVIEW_SKILLS`    | 늘 싣는 스킬 이름(쉼표로 나눈다) | `markdown-style` 만 싣는다               |
| `CLAUDE_REVIEW_RULES_DIR` | 리뷰 규칙 문서(`*.md`)가 든 폴더 | `CLAUDE.md` 와 저장소 스킬만으로 본다    |
| `CLAUDE_REVIEW_BAR`       | 무엇이 통과인지 적은 글          | 고쳐야 할 지적이 한 건이라도 있으면 수정 |
| `CLAUDE_REVIEW_CONTRACT`  | 판정 형식 문서                   | 엔진의 `review/review-contract.md`       |
| `CLAUDE_MAX_ROUNDS`       | 이 횟수째 실패나 리뷰에서 멈춘다 | 3                                        |

- 설정에 적은 역할 파일이 없으면 리뷰하지 않고 실패로 끝난다.
- 어떤 역할을 써도 리뷰어는 파일을 고치는 도구와 Bash 없이 실행된다.
- `CLAUDE_MAX_ROUNDS` 는 일꾼이 다시 고치는 횟수가 아니라 멈추는 차례다.  
  3 이면 두 번까지 다시 고치고, 3번째 테스트 실패나 고칠 점이 남은 3번째 리뷰에서 일꾼을 다시 띄우지 않고 `claude-halted` 로 멈춘다.  
  1 이면 한 번도 다시 고치지 않는다.  
  테스트 실패와 리뷰를 따로 센다.  
  `CLAUDE_CI_FIX_MAX` 는 다르다.  
  적은 수만큼 실제로 고친 뒤에 멈춘다.
- 판정 형식 문서를 직접 쓸 때도 첫 줄은 `VERDICT: APPROVED`, `VERDICT: CHANGES_REQUESTED`, `VERDICT: BLOCKED` 중 하나여야 한다.  
  엔진이 이 줄로 다음 일을 정한다.

## 지켜보기(watch) 항목

리뷰를 통과한 PR 의 CI 와 병합 관문을 정한다.  
watch 는 작업 저장소 `claude-dispatch.yml` 의 `watch` 잡으로 돈다.

| 항목                      | 뜻                                                                       | 적지 않으면  |
|---------------------------|--------------------------------------------------------------------------|--------------|
| `CLAUDE_AUTO_MERGE`       | 병합 관문 모드(`off`, `observe`, `on` 중 하나이고 `"true"` 는 `on` 이다) | `observe`    |
| `CLAUDE_CI_FIX_MAX`       | CI 실패로 일꾼을 다시 띄우는 횟수                                        | 2            |
| `CLAUDE_MERGE_MAX_LINES`  | 자동 병합할 PR 의 바뀐 줄 수(더하기 + 빼기) 상한                         | 500          |
| `CLAUDE_MERGE_MAX_FILES`  | 자동 병합할 PR 의 바뀐 파일 수 상한                                      | 30           |
| `CLAUDE_MERGE_RISK_PATHS` | 위험 경로에 더할 패턴(공백으로 나누고, `*` 는 `/` 도 넘는다)             | 고정 목록만  |
| `CLAUDE_MERGE_DAILY_CAP`  | 하루에 자동 병합할 PR 수                                                 | 10           |
| `CLAUDE_MERGE_METHOD`     | 머지 방식(`merge`, `squash`, `rebase`)                                   | `merge`      |
| `CLAUDE_TIME_ZONE`        | 「하루」와 한도 리셋 시각을 셀 시간대                                    | `Asia/Seoul` |

- `off` 는 관문을 보지 않고 `claude-passed` 만 붙인다.  
  `observe` 는 관문 결과를 코멘트로 남기지만 머지하지 않는다.  
  `on` 은 관문을 모두 지난 PR 을 리뷰한 커밋 그대로 머지한다.  
  먼저 `observe` 로 지켜본 뒤 올린다.
- 관문 항목은 다음과 같다.
  - 기본 브랜치로 가지 않음
  - 리뷰한 커밋이 지금 커밋과 같음
  - CI 통과
  - 바뀐 줄과 파일 수
  - 위험 경로 없음
  - 충돌과 보호 규칙 없음(`mergeable_state` 가 `clean`)
  - 오늘 자동 병합 수가 상한 아래
- 위험 경로 고정 목록은 CI, `.claude/`, `CLAUDE.md`, 마이그레이션과 SQL, `.env` 와 키 파일, 배포 설정, 의존성 파일과 lock 이다.  
  전체는 [watch/gate.py](../watch/gate.py) 의 `RISK_PATHS` 에 있다.
- 기본 브랜치로 가는 PR 은 자동 병합하지 않는다.  
  그래서 `on` 은 `CLAUDE_BASE_BRANCH` 와 함께 쓰거나, `CLAUDE_MERGE_TO_DEFAULT` 를 `"true"` 로 적어 기본 브랜치로 가는 PR 도 병합하게 한다.  
  대시보드에서는 앞의 것이 설정 > 대상 프로젝트의 「개발 브랜치」, 뒤의 것이 설정 > 이슈 자동화 > 자동 병합의 「배포 브랜치로 가는 PR 도 자동 병합」이다.

## 일꾼, 테스터, 리뷰어가 함께 쓰는 항목

| 항목                                                                                      | 뜻                                                                                 | 적지 않으면                |
|-------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------|----------------------------|
| `CLAUDE_ADD_DIRS`                                                                         | `.claude/` 가 있는 하위 폴더(공백으로 나눈다)                                      | 저장소 맨 위만 본다        |
| `CLAUDE_ISSUE_SKILLS`                                                                     | 새 이슈 대화에 늘 싣는 스킬 이름(쉼표로 나눈다)                                    | `markdown-style` 만 싣는다 |
| `CLAUDE_MAX_TURNS`                                                                        | Claude 한 번 실행의 턴 수 상한                                                     | 시간 제한만 적용된다       |
| `CLAUDE_MODEL`                                                                            | 모든 역할의 모델(`opus`, `sonnet` 이나 모델 ID)                                    | Claude Code 기본 모델      |
| `CLAUDE_WORK_MODEL`, `CLAUDE_TEST_MODEL`, `CLAUDE_REVIEW_MODEL`, `CLAUDE_WORKSPACE_MODEL` | 역할마다 다른 모델                                                                 | `CLAUDE_MODEL`             |
| `CLAUDE_SUBAGENTS`                                                                        | `"on"` 이면 일꾼, 테스터, 새 이슈 대화가 서브 에이전트(`.claude/agents/`)를 부른다 | 부르지 않는다              |

- `markdown-style` 스킬은 적지 않아도 모든 역할에 늘 싣는다.  
  작업 저장소에 같은 이름의 스킬이 있으면 그것을 쓴다.
- 대시보드의 프롬프트 칸에서 고른 모델은 그 요청에서 위 설정을 이긴다.  
  노력은 그 요청에만 쓰이고, 스킬은 설정에 적은 스킬에 더해 읽는다.  
  글의 끝 줄 `<!-- claude-options model=opus effort=high skills=이름 -->` 로 오고, `default` 는 설정을 따른다는 뜻이다.  
  이슈에서는 쓰기 권한자가 가장 나중에 고른 모델과 노력을 따르고, 스킬은 이번에 함께 넘기는 글이 부른 것을 모두 읽는다.  
  테스트나 리뷰 뒤에 다시 고칠 때와 테스터, 리뷰어는 설정을 따른다.
- 작업 저장소 맨 위에 `.mcp.json` 이 있으면 Claude 에 `--mcp-config .mcp.json` 으로 넘기고, 그 서버의 도구를 일꾼과 테스터가 묻지 않고 쓰게 한다.  
  `.mcp.json` 은 커밋되므로 비밀 값은 `${이름}` 으로 적는다.
- `${이름}` 의 값은 작업 저장소의 Actions Secret `CLAUDE_MCP_ENV` 에 한 줄에 `이름=값` 하나씩 적는다.  
  템플릿 워크플로(work, test, review, workspace)가 이 Secret 을 엔진에 넘기고, 엔진이 Claude 를 부르기 전에 내보낸다.

## 공유 스킬 저장소

여러 작업 저장소가 함께 쓰는 스킬을 별도 GitHub 저장소(`skills/<그룹>/<이름>/SKILL.md`)에 두고, 실행마다 받아 쓴다.  
설정법은 [작업 저장소에 Claude 자동화 켜기](setup.md#공유-스킬-저장소-쓰기).

| 항목                         | 뜻                                                      | 적지 않으면                |
|------------------------------|---------------------------------------------------------|----------------------------|
| `CLAUDE_SKILLS_REPO`         | 공유 스킬 저장소(`owner/name`)                          | 받지 않는다(기능 꺼짐)     |
| `CLAUDE_SKILLS_REF`          | 받을 브랜치, 태그나 커밋 sha 전체                       | 그 저장소의 기본 브랜치    |
| `CLAUDE_SKILLS_GROUPS`       | 쓸 그룹 이름(쉼표로 나눈다)                             | 모든 그룹                  |
| Secret `CLAUDE_SKILLS_TOKEN` | 비공개 공유 스킬 저장소를 읽을 토큰(Contents 읽기 권한) | `GITHUB_TOKEN` 으로 받는다 |

- 일꾼, 테스터, 리뷰어, 새 이슈 대화, Eval 이 시작할 때 저장소를 작업 트리 밖(`/tmp/claude-skills`)에 받아 고른 그룹의 스킬만 잇고 `CLAUDE_ADD_DIRS` 에 더한다.  
  받은 스킬은 작업 저장소에 커밋되지 않는다.
- `CLAUDE_*_SKILLS` 에 공유 스킬 이름을 그대로 적는다.  
  같은 이름의 로컬 스킬(`.claude/skills/<이름>`)이 있으면 로컬이 이긴다.  
  잡 로그에 이은 스킬과 건너뛴 스킬이 찍힌다.
- 없는 그룹을 적거나 저장소를 받지 못하면 Claude 를 부르기 전에 멈춘다.

대시보드의 스킬 > 분류는 스킬 저장소의 `vocabulary.yml`(용어집)과 스킬의 `applies-to` 로 이 저장소에 맞는 그룹을 추천한다.  
추천한 그룹은 버튼 하나로 `CLAUDE_SKILLS_GROUPS` 에 저장한다.  
용어집 형식은 스킬 저장소 README 의 「용어집」 절을 따른다.

## PR 뒤 자동화와 배포 브랜치

| 항목                      | 뜻                                                                         | 적지 않으면 |
|---------------------------|----------------------------------------------------------------------------|-------------|
| `CLAUDE_AFTER_PR`         | `"off"` 면 리뷰를 통과한 PR 의 CI 와 관문을 보지 않고 바로 사람에게 넘긴다 | `on`        |
| `CLAUDE_MERGE_TO_DEFAULT` | `"true"` 면 기본(배포) 브랜치로 가는 PR 도 관문을 지나면 자동 병합한다     | `false`     |

## 스킬 Eval

`.claude/evals/<스킬>` 의 사례로 `.claude/skills/<스킬>` 을 채점한다.  
로컬 사례가 없는 공유 스킬은 공유 스킬 저장소의 `evals/<스킬>` 사례로 채점한다.  
자세한 흐름은 [eval/README.md](../eval/README.md).  
전후를 견주려면 아래 셋(모델, 채점 모델, 반복)을 고정한다.  
바꾸면 그다음 한 번은 견주지 않고 알리기만 한다.

| 항목                      | 뜻                                                            | 적지 않으면       |
|---------------------------|---------------------------------------------------------------|-------------------|
| `CLAUDE_EVAL_MODEL`       | 스킬을 돌릴 모델                                              | `sonnet`          |
| `CLAUDE_EVAL_JUDGE_MODEL` | LLM 채점기의 모델                                             | `haiku`           |
| `CLAUDE_EVAL_RUNS`        | 사례당 반복 횟수                                              | `3`               |
| `CLAUDE_EVAL_MARGIN`      | 기준 점수가 이전보다 이만큼(0~1)을 넘게 떨어지면 PR 을 막는다 | `0.1`             |
| `CLAUDE_EVAL_MIN_SCORE`   | 전체 점수가 이보다 낮으면 막는다                              | `0`               |
| `CLAUDE_EVAL_MAX_COST`    | 한 번 실행의 비용 상한(USD)이고, 넘으면 일부만 돌고 막는다    | 없음              |
| `CLAUDE_EVAL_WORKFLOW`    | Eval 을 띄울 워크플로 파일 이름(`.github/workflows` 안)       | `claude-eval.yml` |
| `CLAUDE_EVAL_CONCURRENCY` | 동시에 돌릴 실행 수(1~8)                                      | `3`               |

## 설정 파일을 다른 경로에 두기

작업 저장소의 워크플로마다 `with:` 에 한 줄을 더한다.  
`claude-work.yml`, `claude-test.yml`, `claude-review.yml`, `claude-workspace.yml`, `claude-eval.yml` 이다.  
`claude-dispatch.yml` 은 `watch` 잡에만 더하고, `with:` 가 없으므로 함께 적는다.

```yaml
    with:
      settings: config/claude.yml
```

상태 페이지(대시보드)는 `.github/claude.yml` 만 읽고 고친다.  
다른 경로를 쓰면 설정은 그 파일에서 직접 고친다.

## 한 번만 다른 값으로 실행하기

프로그램을 직접 실행할 때 `--agent` 와 `--skills` 를 주면 이번 실행에만 설정 파일의 값을 바꾼다.

```bash
<엔진 폴더>/work/work --prompt "..." --agent lead --skills agentic-coding,commit-convention
<엔진 폴더>/test/test --pr 17 --agent tester --skills minimal-tests
<엔진 폴더>/review/review --pr 17 --agent reviewer --skills code-reviewer
```
