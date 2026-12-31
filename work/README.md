# work - 일꾼

작업 지시를 받아 코드를 고치고 PR 을 올린다. 끝까지 가지 못하면 지시가 온 이슈나 PR 에 알린다.

전체 흐름에서의 자리는 [동작 흐름](../docs/flow.md)에 그림으로 있다.

## 하는 일

```mermaid
flowchart TD
    a[작업 브랜치로 옮긴다] --> b[계획을 이슈에 올린다]
    b --> p[프롬프트를 이슈나 PR 에 올린다]
    p --> c[Claude 가 할 일마다 커밋하고 엔진이 push 한다]
    c --> d[남은 커밋을 push 하고 PR 을 만든다]
    d --> e[테스터를 띄운다]
    e --> f[결과를 이슈나 PR 에 남긴다]
    f --> g[claude-working 라벨을 뗀다]
```

- 계획은 이슈에서 온 작업일 때만 올린다. 승인을 기다리지 않고 바로 구현한다.
- 프롬프트는 `🧭` 로 시작하는 코멘트로 이슈나 PR 에 올린다. 이슈를 볼 수 있는 사람은 모두 읽을 수 있다.
- Claude 가 한 일(읽은 파일, 돌린 명령)의 마지막 40줄을 `📡` 로 시작하는 코멘트 하나에 10초마다 고쳐 쓴다.
- 끝까지 가지 못하면 실패 알림에 실패한 단계 이름과 마지막으로 한 일 15줄을 붙인다.
- 계획의 「할 일」은 번호 목록이고, 할 일 하나에 커밋 하나를 만든다. 커밋 본문의 마지막 줄에 `할 일: 2/3` 을 적는다.
- Claude 가 구현하는 동안 엔진이 10초마다 새 커밋을 push 한다. PR 은 구현이 끝난 뒤에 만든다.
  설정 파일이나 테스트 경로의 파일을 고친 커밋이 생기면 그때부터는 push 하지 않는다.
- 그 브랜치로 열린 PR 이 이미 있으면 새로 만들지 않고 이어서 push 한다.
- 작업 저장소에 테스터 워크플로(`claude-test.yml`)가 없으면 리뷰어를 바로 띄운다.
- 테스터 워크플로가 있는데 띄우지 못하면 리뷰어로 넘기지 않는다. PR 에 코멘트를 남기고 `claude-halted` 라벨을 붙인 뒤 실패로 끝난다.
- 테스터 워크플로가 있는데 일꾼이 테스트 경로(`CLAUDE_TEST_PATHS`)의 파일을 고치면 그 커밋부터 push 하지 않고 알린 뒤 실패로 끝난다. 그 앞의 커밋은 브랜치에 이미 올라가 있을 수 있다.
- 수정 노드(`fix`)는 PR 에 달린 앞선 회차의 리뷰 지적과 테스트 실패도 함께 받는다. 같은 방법을 되풀이하지 않게 하기 위해서다.
  엔진 계정이 남긴 코멘트만 읽는다. 남이 리뷰 결과처럼 쓴 코멘트는 넣지 않는다.
- 테스터 워크플로가 있으면 일꾼은 테스트 코드를 쓰지도 고치지도 않는다. 테스트는 테스터가 맡는다.
- PR 본문의 「명세」 절에 작업 지시와 일꾼이 보완한 명세를 적는다. 테스터와 리뷰어가 이 절을 완료 기준으로 쓴다.
- PR 설명에 `Closes #번호` 를 적는다. 사람이 머지하면 이슈가 닫힌다.
- 라벨은 성공이든 실패든 뗀다. 라벨이 떨어져야 착수가 다음 이슈를 시작한다.
- 일꾼은 이슈의 글을 직접 읽지 않는다. 착수가 골라 넘긴 지시만 본다.

## 역할과 스킬 바꾸기

일꾼이 어떤 역할과 스킬로 일할지는 작업 저장소의 `.github/claude.yml` 이 정한다.
항목과 기본값은 [설정](../docs/settings.md)의 「일꾼 항목」에 있다.

저장소에 `specs/` 폴더가 있으면 그 안의 스펙을 완료 기준으로 삼으라고 Claude 에게 알린다.
`CLAUDE_DEV_MODE: "tdd"` 면 TDD 순서를, `brain/Main.md` 가 있으면 개발일지와 ADR 을 남기라고 알린다.
JS/TS 저장소면 고칠 파일을 import 하는 파일을 `shared/impact.js` 로 먼저 확인하라고 알린다.
자세한 내용은 [하네스](../docs/harness.md)에 있다.

## 파일

| 파일                            | 하는 일                                                                                   |
|---------------------------------|-------------------------------------------------------------------------------------------|
| `work`                          | 일꾼 프로그램. `main()` 의 한 줄이 한 단계다                                              |
| `prompt.sh`                     | 지시문을 만들고 계획을 세워 붙인다                                                        |
| `push.sh`                       | 커밋을 push 하고 PR 을 열거나 고친 뒤 다음 역할을 띄운다                                  |
| `*-prompt.md`                   | Claude 에게 주는 지시문 조각. `prompt.sh` 가 이 작업에 맞는 것만 이어 붙인다              |
| `plan-prompt.md`                | 계획만 세우게 할 때 뒤에 붙이는 지시문                                                    |
| `cut-report.js`                 | 너무 긴 결과 보고를 자른다                                                                |
| `pull-request.js`               | PR 을 만들고 고칠 때 보낼 글을 쓰고, 답에서 PR 번호를 꺼낸다                              |
| `../shared/fill-prompt.sh`      | 지시문의 `{{이름}}` 자리에 값을 채운다                                                    |
| `../shared/notify-failure work` | 일꾼이 실패하면 이슈나 PR 에 알리고 작업 중 라벨을 뗀다                                   |
| `../shared/claude-log.js`       | Claude 의 출력을 한 일 한 줄씩으로 줄인다                                                 |
| `../shared/claude-result.js`    | Claude 의 출력에서 마지막 결과 보고를 꺼낸다                                              |
| `../shared/diff-report.js`      | 보고 뒤에 붙일 「바뀐 코드」 절을 커밋 하나씩 뽑는다                                      |
| `../.github/workflows/work.yml` | 프로그램을 GitHub Actions 에서 돌린다                                                     |

## 작업 저장소에서 부르기

`template/.github/workflows/claude-work.yml` 을 복사하면 된다. 파일 이름을 바꾸지 않는다.
착수, 테스터, 리뷰어가 이 이름으로 일꾼을 띄운다.

| 입력             | 뜻                                                                  |
|------------------|---------------------------------------------------------------------|
| `prompt`         | 작업 지시. `@specs/search.md` 처럼 `@경로` 를 주면 그 파일이 지시다 |
| `branch`         | 작업 브랜치. 비우면 새로 만든다                                     |
| `context_type`   | `issue` 또는 `pr`. 결과 코멘트를 남길 자리                          |
| `context_number` | 이슈나 PR 번호                                                      |
| `node`           | 노드 이름. 비우면 `code`                                            |
| `task_code`      | PR 제목 앞에 붙는 작업 코드                                         |
| `settings`       | 설정 파일 경로. 비우면 `.github/claude.yml`                         |

작업 저장소에 필요한 것은 둘이다.

- Secret `CLAUDE_CODE_OAUTH_TOKEN`
- 저장소 설정 "Allow GitHub Actions to create and approve pull requests"

이 역할만 있어도 Actions 탭에서 손으로 띄운 지시대로 작업한다. 이슈를 스스로 찾지는 않는다.

## 직접 실행하기

작업 저장소의 맨 위 폴더에서 실행한다. Claude Code CLI(`claude`), `node`, `python3` 와 PyYAML 이 필요하다.

```bash
export GITHUB_API_URL=https://api.github.com GITHUB_REPOSITORY=<소유자>/<저장소> GITHUB_TOKEN=<토큰>
export CLAUDE_DEFAULT_BRANCH=main CLAUDE_CODE_OAUTH_TOKEN=<토큰>

<받은 폴더>/work --prompt "로그인 버그 고쳐줘"
<받은 폴더>/work --issue 42 --branch claude/issue-42 --prompt "..."
<받은 폴더>/work --prompt "..." --agent lead --skills agentic-coding,commit-convention
```

- `--agent` 와 `--skills` 는 이번 실행에만 설정 파일의 값을 바꾼다.
- 커밋되지 않은 변경이 있으면 시작하지 않는다.

## 실패했을 때

워크플로는 `work` 가 실패하거나 실행이 취소되면 `shared/notify-failure work` 를 돌린다.
이 프로그램은 이슈나 PR 에 실행 로그 주소를 코멘트로 남기고, 이슈면 `claude-working` 라벨을 뗀다.
그래서 대시보드에서 실행을 취소해도 다음 이슈 착수가 막히지 않는다.

잡 전체 시간 제한(30분)에 걸려 강제로 끝나면 `notify-failure` 가 돌지 않을 수 있다.
그때 남은 라벨은 2시간 뒤에 작업 중으로 보지 않는다.
