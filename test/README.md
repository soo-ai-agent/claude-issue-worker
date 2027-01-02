# test - 테스터

PR 본문에 적힌 명세의 완료 기준으로 테스트를 쓰고 돌려 통과인지 실패인지 판정한다.  
통과하면 리뷰어를, 실패하면 일꾼을 띄운다.  
제품 코드는 고치지 않는다.

전체 흐름에서의 자리는 [동작 흐름](../docs/flow.md)에 그림으로 있다.

테스터는 선택이다.  
작업 저장소에 `claude-test.yml` 이 없으면 일꾼이 리뷰어를 바로 띄운다.

## 하는 일

```mermaid
flowchart TD
    a[PR 의 명세와 변경을 모은다] --> b[Claude 가 완료 기준마다 테스트를 쓰고 돌린다]
    b --> c[설정에 적힌 테스트 명령을 돌린다]
    c --> d[쓴 테스트를 PR 브랜치에 push 한다]
    d --> e[결과를 PR 에 코멘트로 남긴다]
    e --> v{판정}
    v -->|PASSED| ok[리뷰어를 띄운다]
    v -->|FAILED| n{"실패 횟수가 한도(3번)에 닿았다"}
    n -->|아니오| fix[일꾼을 다시 띄운다]
    n -->|예| human[멈추고 사람에게 알린다]
    v -->|BLOCKED 또는 판정 없음| fail[PR 에 알리고 실패로 끝난다]
```

- 포크에서 온 PR 과 변경이 없는 PR 은 테스트하지 않는다.
- 테스트는 구현이 아니라 명세에서 끌어낸다.  
  명세는 일꾼이 PR 본문의 「명세」 절에 적은 것이다.  
  저장소에 `specs/` 폴더가 있으면 그 안의 스펙이 앞선다.
- 구현되지 않은 완료 기준이 있으면 실패다.  
  결과 코멘트에 완료 기준 항목마다 통과 여부를 적는다.  
  테스트마다의 결과도 「쓴 테스트」 표에 적는다.  
  실패한 테스트에는 기대한 것과 실제로 나온 것을 함께 적는다.  
  엔진은 이 표를 읽지 않는다.  
  대시보드가 실패한 테스트의 이름을 여기서 읽으므로, 표의 모양을 바꾸면 대시보드도 함께 고친다([화면이 기대는 것](../status/README.md#화면이-기대는-것)).
- 테스터가 있는 저장소에서는 일꾼이 테스트를 쓰지 않고, 리뷰어는 테스트 누락을 지적하지 않는다.
- JS/TS 저장소면 바뀐 파일을 import 하는 파일 목록(`영향 범위`)을 함께 받아 이 변경이 닿는 기존 테스트를 고른다.  
  자세한 내용은 [하네스](../docs/harness.md)의 「코드 영향 범위」에 있다.  
  같은 목록을 `claude-tests` 브랜치의 `tests/pr-번호/impact.json` 으로 올려 대시보드 PR 탭이 보여 준다(`--command-only` 일 때도).  
  저장소 전체의 「누가 누구를 import 하나」 표도 같은 폴더의 `graph.json` 으로 올린다.  
  대시보드 「파일」 메뉴가 이 표로 아무 파일의 영향 범위를 그린다.
- 테스트 명령(`CLAUDE_TEST_COMMAND`)의 종료 코드가 0 이 아니면 Claude 가 통과라고 해도 실패다.  
  명령을 적지 않으면 테스트하지 않고 PR 에 알린 뒤 멈춘다.
- 테스트 명령은 `GITHUB_TOKEN` 과 `CLAUDE_CODE_OAUTH_TOKEN` 없이 실행된다.
- 실패 횟수는 PR 에 달린 테스트 실패 코멘트 수로 센다.  
  리뷰 횟수와 따로 센다.
- 테스터가 쓴 테스트는 실패했을 때도 push 한다.  
  일꾼이 그 테스트를 통과시키도록 제품 코드를 고친다.
- `command_only: true` 로 부르면 테스트를 쓰지 않고 테스트 명령만 돌린다(`--command-only`).  
  그 브랜치에 push 하지 않는다.  
  사람이 올린 PR 을 받게 할 때 쓴다(`review/README.md` 「사람이 올린 PR 도 받게 하기」).  
  통과하면 리뷰어를 띄우고, 실패하면 일꾼을 띄우지 않고 `claude-halted` 로 멈춘다.
- 테스터가 있는 저장소에서 리뷰어는 테스터가 띄울 때만 돈다.  
  PR 이벤트로 깨어난 리뷰어는 아무것도 하지 않고 끝난다.

테스터가 테스트 경로(`CLAUDE_TEST_PATHS`) 밖의 파일을 고치면 엔진이 push 하지 않고 PR 에 알린 뒤 멈춘다.  
`CLAUDE_TEST_PATHS` 가 비어 있으면 테스트하지 않고 멈춘다.

테스터가 받은 프롬프트(`🧭`)와 Claude 가 한 일의 마지막 40줄(`📡`)을 PR 코멘트로 올린다.

## 역할, 스킬, 테스트 명령 바꾸기

테스터가 무엇을 기준으로 테스트를 쓰고 어떤 명령으로 판정할지는 작업 저장소의 `.github/claude.yml` 이 정한다.  
항목과 기본값은 [설정](../docs/settings.md)의 「테스터 항목」에 있다.

## 파일

| 파일                            | 하는 일                                          |
|---------------------------------|--------------------------------------------------|
| `test`                          | 테스터 프로그램(`main()` 의 한 줄이 한 단계다)   |
| `lib.sh`                        | 최종 판정 함수(`get_final_verdict`)              |
| `dashboard.sh`                  | 테스트 결과를 대시보드가 읽는 브랜치에 올린다    |
| `test-prompt.md`                | 테스터에게 주는 지시문                           |
| `specs-prompt.md`               | `specs/` 스펙이 있을 때 지시문에 끼우는 글       |
| `impact-prompt.md`              | 영향 범위를 계산했을 때 지시문에 끼우는 글       |
| `write-result.ts`               | 대시보드가 읽을 `result.json` 을 쓴다            |
| `add-commit.ts`                 | 영향 범위 JSON 에 지금 커밋을 더한다             |
| `../shared/fill-prompt.sh`      | 지시문의 `{{이름}}` 자리에 값을 채운다           |
| `../shared/notify-failure test` | 테스트가 끝까지 가지 못하면 PR 에 알린다         |
| `tests/test_verdict.py`         | 최종 판정(`get_final_verdict`) 검사              |
| `tests/test_tester.py`          | 테스터가 처음부터 끝까지 하는 일 검사            |
| `template/`                     | 작업 저장소에 복사할 파일: 워크플로, 테스트 스킬 |
| `../.github/workflows/test.yml` | 프로그램을 GitHub Actions 에서 돌린다            |

## 작업 저장소에서 부르기

`template/` 의 파일을 작업 저장소에 복사하면 된다.  
파일 이름을 바꾸지 않는다.  
일꾼이 이 이름으로 테스터를 띄운다.

작업 저장소에 필요한 것은 셋이다.

- Secret `CLAUDE_CODE_OAUTH_TOKEN`
- `claude-review.yml`: 통과했을 때 띄울 리뷰 워크플로
- `claude-work.yml`: 실패했을 때 재작업을 맡길 일꾼 워크플로

## 직접 실행하기

작업 저장소의 맨 위 폴더에서, PR 의 브랜치를 체크아웃한 상태로 실행한다.  
Claude Code CLI(`claude`), `node`, `jq`, `python3` 와 PyYAML 이 필요하다.

```bash
export GITHUB_API_URL=https://api.github.com GITHUB_REPOSITORY=<소유자>/<저장소> GITHUB_TOKEN=<토큰>
export CLAUDE_DEFAULT_BRANCH=main CLAUDE_CODE_OAUTH_TOKEN=<토큰>

<받은 폴더>/test --pr 17
<받은 폴더>/test --pr 17 --agent tester --skills minimal-tests
```

- `--agent` 와 `--skills` 는 이번 실행에만 설정 파일의 값을 바꾼다.
- 실행하면 실제로 PR 브랜치에 push 하고 코멘트를 남기고, 판정에 따라 리뷰어나 일꾼을 띄운다.
- 개인 토큰으로 남긴 결과는 고치기 횟수에 들지 않는다.  
  엔진 계정(`CLAUDE_BOT_LOGIN`)의 코멘트만 센다.
- 커밋되지 않은 변경이 있으면 시작하지 않는다.
- 테스터의 보고는 `/tmp/test-report.md`, 테스트 명령의 출력은 `/tmp/test-command.log` 에 남는다.
