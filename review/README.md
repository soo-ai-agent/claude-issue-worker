# review - 리뷰어

PR 을 판정해 코멘트를 남긴다.  
고칠 곳이 있으면 일꾼을 다시 띄운다.  
코드는 고치지 않는다.

전체 흐름에서의 자리는 [동작 흐름](../docs/flow.md)에 그림으로 있다.

## 하는 일

```mermaid
flowchart TD
    a[PR 의 변경과 리뷰 규칙을 모은다] --> b[Claude 가 판정한다]
    b --> c[리뷰를 PR 에 코멘트로 남긴다]
    c --> v{판정}
    v -->|APPROVED| ok[claude-ci 를 붙인다. CI 와 병합 관문은 watch 가 본다]
    v -->|CHANGES_REQUESTED| n{"리뷰 횟수가 한도(3번)에 닿았다"}
    n -->|아니오| fix[일꾼을 다시 띄운다]
    n -->|예| human[멈추고 사람에게 알린다]
    v -->|BLOCKED| human2[사람에게 넘긴다]
    v -->|판정 없음| fail[PR 에 알리고 실패로 끝난다]
```

- 포크에서 온 PR 과 변경이 없는 PR 은 리뷰하지 않는다.
- Claude 는 파일을 고치는 도구와 Bash 없이 실행된다.  
  어떤 역할을 써도 같다.
- 리뷰 횟수는 PR 에 달린 리뷰 코멘트 수로 센다.
- 판정 없음은 리뷰가 돌지 않았다는 뜻이다.  
  통과로 넘기지 않는다.
- 작업 저장소에 테스터 워크플로(`claude-test.yml`)가 있으면 테스트가 없거나 부족하다는 지적은 하지 않는다.  
  사람이 올린 PR 을 받게 한 저장소에서는 테스터가 그 PR 의 테스트를 쓰지 않으므로, 테스트 누락은 아무도 지적하지 않는다.  
  테스트 코드의 문제도 판정에 넣지 않고 「확인하지 못한 것」에 적는다.  
  테스트 코드는 일꾼이 고칠 수 없어서, 지적하면 재작업이 끝나지 않는다.
- 판정은 통과 기준(`CLAUDE_REVIEW_BAR`)으로만 정한다.  
  스킬이 판정 규칙을 다르게 정해 두었어도 통과 기준이 이긴다.
- PR 본문에 「명세」 절이 있으면 그 완료 기준과 구현을 대조한다.
- JS/TS 저장소면 바뀐 파일을 import 하는 파일 목록(`영향 범위`)을 함께 받고, 리뷰 코멘트 끝에 그 요약 한 줄이 남는다.  
  자세한 내용은 [하네스](../docs/harness.md)의 「코드 영향 범위」에 있다.
- 리뷰어가 받은 프롬프트(`🧭`)와 Claude 가 한 일의 마지막 40줄(`📡`)을 PR 코멘트로 올린다.

## 역할, 스킬, 기준 바꾸기

리뷰어가 무엇을 기준으로 볼지는 작업 저장소의 `.github/claude.yml` 이 정한다.  
항목과 기본값은 [설정](../docs/settings.md)의 「리뷰어 항목」에 있다.

## 파일

| 파일                              | 하는 일                                         |
|-----------------------------------|-------------------------------------------------|
| `review`                          | 리뷰 프로그램(`main()` 의 한 줄이 한 단계다)    |
| `review-contract.md`              | 판정 형식 기본값(리뷰어에게 그대로 넘어간다)    |
| `review-prompt.md`                | 리뷰어에게 주는 지시문(끝에 판정 형식이 붙는다) |
| `specs-prompt.md`                 | `specs/` 스펙이 있을 때 지시문에 끼우는 글      |
| `tester-prompt.md`                | 테스터가 있을 때 지시문에 끼우는 글             |
| `impact-prompt.md`                | 영향 범위를 계산했을 때 지시문에 끼우는 글      |
| `../shared/fill-prompt.sh`        | 지시문의 `{{이름}}` 자리에 값을 채운다          |
| `../shared/notify-failure review` | 리뷰가 끝까지 가지 못하면 PR 에 알린다          |
| `tests/test_review.py`            | 리뷰어가 처음부터 끝까지 하는 일 검사           |
| `template/`                       | 작업 저장소에 복사할 파일: 워크플로, 리뷰 스킬  |
| `../.github/workflows/review.yml` | 프로그램을 GitHub Actions 에서 돌린다           |

## 작업 저장소에서 부르기

`template/` 의 파일을 작업 저장소에 복사하면 된다.  
파일 이름을 바꾸지 않는다.  
테스터와 일꾼이 이 이름으로 리뷰어를 띄운다.

리뷰는 일꾼이 PR 을 올리거나 갱신했을 때 시작된다.  
테스트를 통과하면 테스터가 띄우고, 테스터를 쓰지 않는 저장소에서는 일꾼이 직접 띄운다.  
`GITHUB_TOKEN` 으로 한 push 는 `pull_request` 이벤트를 일으키지 않으므로 이벤트에 기대지 않는다.

### 사람이 올린 PR 도 받게 하기

템플릿은 사람이 올린 PR 을 받지 않는다.  
받게 하려면 작업 저장소의 `claude-review.yml` 과 `claude-test.yml` 에 `pull_request` 트리거를 더한다.  
PR 번호는 `github.event.pull_request.number` 에서도 읽게 한다.  
`claude-test.yml` 은 그 이벤트일 때 `command_only: true` 를 넘긴다.

- 테스터를 쓰는 저장소에서는 이벤트로 깨어난 리뷰어가 아무것도 하지 않고 끝나고, 테스트 명령이 통과하면 테스터가 리뷰어를 띄운다.
- 일꾼이 올린 PR 은 작성자가 봇이라, 그 이벤트로 뜬 실행이 사람 승인을 기다리다 실패로 쌓인다.  
  자동화 결과와는 무관한 표시다.

작업 저장소에 필요한 것은 둘이다.

- Secret `CLAUDE_CODE_OAUTH_TOKEN`
- `claude-work.yml`: 재작업을 맡길 일꾼 워크플로

## 직접 실행하기

작업 저장소의 맨 위 폴더에서, PR 의 브랜치를 체크아웃한 상태로 실행한다.  
Claude Code CLI(`claude`), `node`, `jq`, `python3` 와 PyYAML 이 필요하다.

```bash
export GITHUB_API_URL=https://api.github.com GITHUB_REPOSITORY=<소유자>/<저장소> GITHUB_TOKEN=<토큰>
export CLAUDE_DEFAULT_BRANCH=main CLAUDE_CODE_OAUTH_TOKEN=<토큰>

<받은 폴더>/review --pr 17
<받은 폴더>/review --pr 17 --agent reviewer --skills code-reviewer
```

- `--agent` 와 `--skills` 는 이번 실행에만 설정 파일의 값을 바꾼다.
- 실행하면 실제로 PR 에 코멘트를 남기고, 고칠 곳이 있으면 일꾼을 띄운다.
- 개인 토큰으로 남긴 결과는 고치기 횟수에 들지 않는다.  
  엔진 계정(`CLAUDE_BOT_LOGIN`)의 코멘트만 센다.
- 리뷰 본문은 `/tmp/review.md` 에 남는다.
