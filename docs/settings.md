# 설정

작업 저장소마다 다른 역할, 스킬, 테스트 명령, 리뷰 기준을 엔진을 고치지 않고 바꾸는 방법이다.

## 바꾸는 방법

엔진은 작업 저장소의 폴더 구조를 가정하지 않는다. 저장소마다 다른 것은 작업 저장소의 설정 파일
`.github/claude.yml` 에 적는다.

```yaml
CLAUDE_NODE_AGENTS: "code=lead fix=lead"        # 일꾼의 역할 (.claude/agents/lead.md)
CLAUDE_WORK_SKILLS: "core-principles"           # 일꾼에게 늘 싣는 스킬
CLAUDE_REVIEW_AGENT: "reviewer"                 # 리뷰어의 역할
CLAUDE_REVIEW_RULES_DIR: "docs/code-review"     # 리뷰 규칙 문서 폴더
```

- 항목은 전부 선택이다. 파일이 없거나 비어 있어도 엔진 기본값으로 돈다.
- 작업 저장소를 다른 구조로 바꾸면 그 저장소의 `.github/claude.yml` 만 고친다.
- 역할은 작업 저장소의 `.claude/agents/<이름>.md`, 스킬은 `.claude/skills/<이름>/SKILL.md` 에서 찾는다.
- 작업 저장소의 `CLAUDE.md` 와 `.claude/` 는 설정에 적지 않아도 Claude 가 읽는다.

복사해 쓸 설정 파일은 [template/.github/claude.yml](../template/.github/claude.yml)이다.
모든 항목이 예시 값과 함께 주석으로 꺼져 있다.

## 하고 싶은 일로 찾기

| 하고 싶은 일                       | 고치는 항목                                                        |
|------------------------------------|--------------------------------------------------------------------|
| 일꾼이 특정 역할로 일하게 하기     | `CLAUDE_NODE_AGENTS`                                               |
| 일꾼, 테스터, 리뷰어에게 스킬 싣기 | `CLAUDE_WORK_SKILLS`, `CLAUDE_TEST_SKILLS`, `CLAUDE_REVIEW_SKILLS` |
| 테스트 통과를 명령으로 판정하기    | `CLAUDE_TEST_COMMAND`                                              |
| 리뷰어가 특정 역할로 리뷰하게 하기 | `CLAUDE_REVIEW_AGENT`                                              |
| 리뷰 규칙 문서를 리뷰어에게 주기   | `CLAUDE_REVIEW_RULES_DIR`                                          |
| 통과 기준 바꾸기                   | `CLAUDE_REVIEW_BAR`                                                |
| 일꾼과 테스터가 쓸 명령 허용하기   | `CLAUDE_ALLOWED_TOOLS`                                             |
| 커밋 메시지 규칙 바꾸기            | `CLAUDE_COMMIT_RULE`                                               |

## 일꾼 항목

| 항목                      | 뜻                                                        | 적지 않으면                |
|---------------------------|-----------------------------------------------------------|----------------------------|
| `CLAUDE_NODE_AGENTS`      | 노드가 쓸 역할. `"code=lead fix=lead"`                    | 역할 없이 돈다             |
| `CLAUDE_WORK_SKILLS`      | 늘 싣는 스킬 이름. 쉼표로 나눈다                          | 따로 싣지 않는다           |
| `CLAUDE_NODE_CODE`        | 구현할 때 지시 앞에 붙는 글                               | 붙이지 않는다              |
| `CLAUDE_NODE_FIX`         | 리뷰 지적이나 테스트 실패를 고칠 때 지시 앞에 붙는 글     | "그 지적만 고친다"         |
| `CLAUDE_COMMIT_RULE`      | 커밋 메시지 규칙                                          | `<type>:<제목>` 형식       |
| `CLAUDE_ALLOWED_TOOLS`    | Claude 가 묻지 않고 쓸 명령. git 명령은 늘 허용된다       | venv, pip, npm 설치와 빌드 |
| `CLAUDE_CONTRACT_PROJECT` | `CONTRACT.md` 를 받아 올 다른 저장소(`<소유자>/<저장소>`) | 받지 않는다                |

- `CLAUDE_BASE_BRANCH` 에 브랜치 이름(예: `develop`)을 적으면 일꾼이 그 브랜치에서 시작해 그 브랜치로 PR 을 연다.
  적지 않으면 저장소의 기본 브랜치를 쓴다. 그 브랜치는 미리 만들어 둔다.
- 노드는 일의 종류다. 이슈에서 온 일은 `code`, 테스터나 리뷰어가 맡긴 재작업은 `fix` 다.
- 설정에 적은 역할 파일이 없으면 역할 없이 계속한다.

## 테스터 항목

작업 저장소에 `claude-test.yml` 을 복사했을 때만 쓰인다.

| 항목                  | 뜻                                                | 적지 않으면            |
|-----------------------|---------------------------------------------------|------------------------|
| `CLAUDE_TEST_AGENT`   | 테스터 역할                                       | 역할 없이 테스트한다   |
| `CLAUDE_TEST_SKILLS`  | 늘 싣는 스킬 이름. 쉼표로 나눈다                  | 따로 싣지 않는다       |
| `CLAUDE_TEST_COMMAND` | 테스터가 끝난 뒤 엔진이 돌려 통과를 판정하는 명령 | 테스트하지 않고 멈춘다 |
| `CLAUDE_TEST_PATHS`   | 테스트 파일의 경로 패턴. 공백으로 나눈다          | 테스트하지 않고 멈춘다 |

- 설정에 적은 역할 파일이 없으면 테스트하지 않고 실패로 끝난다.
- `CLAUDE_TEST_COMMAND` 는 테스터를 쓰는 저장소에서 필수다. 비어 있으면 PR 에 알리고 `claude-halted` 로 멈춘다.
- `CLAUDE_TEST_COMMAND` 는 `bash -c` 로 저장소 맨 위에서 실행한다. 종료 코드가 0 이 아니면 실패다.
  의존성 설치부터 적는다. 예: `npm ci && npx tsc --noEmit && npm test`
- `CLAUDE_TEST_PATHS` 도 테스터를 쓰는 저장소에서 필수다. 예: `tests/* *.test.ts`. `*` 는 `/` 도 포함한다.
  테스터가 이 경로 밖의 파일을 고치면 push 하지 않고 멈춘다. 일꾼이 이 경로의 파일을 고쳐도 push 하지 않고 멈춘다.
  사람이 push 한 변경은 테스트 명령만 돌리므로 이 항목이 없어도 된다.
- `CLAUDE_TEST_CAPTURE_DIR` 에 폴더(예: `e2e/screenshots`)를 적으면 테스트 명령이 그 폴더에 남긴 캡처를
  Actions 아티팩트 `test-captures` 로 90일 보관하고, PR 의 테스트 코멘트에 실행 주소를 적는다.
  그 폴더는 `.gitignore` 에 넣는다. 캡처를 만드는 일은 테스트 명령이 한다. 엔진은 보관만 한다.
- 설정 파일은 사람만 고친다. 일꾼이나 테스터가 설정 파일을 고치면 push 하지 않고 멈춘다.
  설정 파일이 테스트 명령과 테스트 경로를 정하기 때문이다.
- 테스터가 묻지 않고 쓸 명령은 일꾼 항목의 `CLAUDE_ALLOWED_TOOLS` 를 함께 쓴다.
  적지 않으면 venv, pip, pytest, unittest, npm 설치와 빌드, `npm test`, `npx tsc` 가 허용된다.
- 테스트 실패로 일꾼을 다시 띄우는 횟수는 리뷰어 항목의 `CLAUDE_MAX_ROUNDS` 를 함께 쓴다. 횟수는 리뷰와 따로 센다.

## 리뷰어 항목

| 항목                      | 뜻                               | 적지 않으면                              |
|---------------------------|----------------------------------|------------------------------------------|
| `CLAUDE_REVIEW_AGENT`     | 리뷰어 역할                      | 역할 없이 리뷰한다                       |
| `CLAUDE_REVIEW_SKILLS`    | 늘 싣는 스킬 이름. 쉼표로 나눈다 | 따로 싣지 않는다                         |
| `CLAUDE_REVIEW_RULES_DIR` | 리뷰 규칙 문서(`*.md`)가 든 폴더 | `CLAUDE.md` 와 저장소 스킬만으로 본다    |
| `CLAUDE_REVIEW_BAR`       | 무엇이 통과인지 적은 글          | 고쳐야 할 지적이 한 건이라도 있으면 수정 |
| `CLAUDE_REVIEW_CONTRACT`  | 판정 형식 문서                   | 엔진의 `review/review-contract.md`       |
| `CLAUDE_MAX_ROUNDS`       | 일꾼을 다시 띄우는 횟수          | 3                                        |

- `CLAUDE_AUTO_MERGE` 를 `"true"` 로 적으면 리뷰가 통과한 PR 을 자동으로 머지한다.
  기본 브랜치로 가는 PR 은 머지하지 않으므로 `CLAUDE_BASE_BRANCH` 와 함께 쓴다.
  작업 저장소 `claude-review.yml` 의 `contents` 권한을 `write` 로 바꿔야 한다.
  기본 브랜치로 올리는 일(예: `develop` -> `main` PR)은 사람이 한다.
- 설정에 적은 역할 파일이 없으면 리뷰하지 않고 실패로 끝난다.
- 어떤 역할을 써도 리뷰어는 파일을 고치는 도구와 Bash 없이 실행된다.
- 판정 형식 문서를 직접 쓸 때도 첫 줄은 `VERDICT: APPROVED`, `VERDICT: CHANGES_REQUESTED`, `VERDICT: BLOCKED`
  중 하나여야 한다. 엔진이 이 줄로 다음 일을 정한다.

## 일꾼, 테스터, 리뷰어가 함께 쓰는 항목

| 항목               | 뜻                                            | 적지 않으면          |
|--------------------|-----------------------------------------------|----------------------|
| `CLAUDE_ADD_DIRS`  | `.claude/` 가 있는 하위 폴더. 공백으로 나눈다 | 저장소 맨 위만 본다  |
| `CLAUDE_MAX_TURNS` | Claude 한 번 실행의 턴 수 상한                | 시간 제한만 적용된다 |

## 설정 파일을 다른 경로에 두기

작업 저장소의 `claude-work.yml`, `claude-test.yml`, `claude-review.yml` 의 `with:` 에 한 줄을 더한다.

```yaml
    with:
      settings: config/claude.yml
```

## 한 번만 다른 값으로 실행하기

프로그램을 직접 실행할 때 `--agent` 와 `--skills` 를 주면 이번 실행에만 설정 파일의 값을 바꾼다.

```bash
<받은 폴더>/work --prompt "..." --agent lead --skills core-principles,object-design
<받은 폴더>/test --pr 17 --agent tester --skills minimal-tests
<받은 폴더>/review --pr 17 --agent reviewer --skills code-reviewer
```
