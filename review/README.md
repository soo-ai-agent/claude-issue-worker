# review - 리뷰어

PR 을 판정해 코멘트를 남긴다. 고칠 곳이 있으면 일꾼을 다시 띄운다. 코드는 고치지 않는다.

전체 흐름에서의 자리는 [동작 흐름](../docs/flow.md)에 그림으로 있다.

## 하는 일

```mermaid
flowchart TD
    a[PR 의 변경과 리뷰 규칙을 모은다] --> b[Claude 가 판정한다]
    b --> c[리뷰를 PR 에 코멘트로 남긴다]
    c --> v{판정}
    v -->|APPROVED| ok[끝. 머지는 사람이 한다]
    v -->|CHANGES_REQUESTED| n{"리뷰 횟수가 한도(3번)에 닿았다"}
    n -->|아니오| fix[일꾼을 다시 띄운다]
    n -->|예| human[멈추고 사람에게 알린다]
    v -->|BLOCKED| human2[사람에게 넘긴다]
    v -->|판정 없음| fail[PR 에 알리고 실패로 끝난다]
```

- 포크에서 온 PR 과 변경이 없는 PR 은 리뷰하지 않는다.
- Claude 는 파일을 고치는 도구와 Bash 없이 실행된다. 어떤 역할을 써도 같다.
- 리뷰 횟수는 PR 에 달린 리뷰 코멘트 수로 센다.
- 판정 없음은 리뷰가 돌지 않았다는 뜻이다. 통과로 넘기지 않는다.
- 작업 저장소에 테스터 워크플로(`claude-test.yml`)가 있으면 테스트가 없거나 부족하다는 지적은 하지 않는다.
  사람이 올린 PR 은 테스터가 테스트 명령만 돌리고 테스트를 쓰지 않으므로, 그 PR 의 테스트 누락은 아무도 지적하지 않는다.
- PR 본문에 「명세」 절이 있으면 그 완료 기준과 구현을 대조한다.

## 역할, 스킬, 기준 바꾸기

리뷰어가 무엇을 기준으로 볼지는 작업 저장소의 `.github/claude.yml` 이 정한다.
항목과 기본값은 [설정](../docs/settings.md)의 「리뷰어 항목」에 있다.

## 파일

| 파일                              | 하는 일                                      |
|-----------------------------------|----------------------------------------------|
| `review`                          | 리뷰 프로그램. `main()` 의 한 줄이 한 단계다 |
| `review-contract.md`              | 판정 형식 기본값. 리뷰어에게 그대로 넘어간다 |
| `notify-failure`                  | 리뷰가 끝까지 가지 못하면 PR 에 알린다       |
| `../.github/workflows/review.yml` | 프로그램을 GitHub Actions 에서 돌린다        |

## 작업 저장소에서 부르기

`template/.github/workflows/claude-review.yml` 을 복사하면 된다. 파일 이름을 바꾸지 않는다.
테스터와 일꾼이 이 이름으로 리뷰어를 띄운다.

리뷰가 시작되는 경우는 둘이다.

- 일꾼이 PR 을 올리거나 갱신했을 때: 테스트를 통과하면 테스터가 띄운다. 테스터를 쓰지 않는 저장소에서는 일꾼이 직접 띄운다.
- 사람이 PR 을 올리거나 갱신했을 때: GitHub 의 `pull_request` 이벤트가 띄운다.
  테스터를 쓰는 저장소에서는 같은 이벤트를 테스터가 받고, 테스트 명령이 통과하면 테스터가 리뷰어를 띄운다.
  이때 이벤트로 깨어난 리뷰어는 아무것도 하지 않고 끝난다.

둘로 나뉜 이유는 `GITHUB_TOKEN` 으로 한 push 가 `pull_request` 이벤트를 일으키지 않기 때문이다.

작업 저장소에 필요한 것은 둘이다.

- Secret `CLAUDE_CODE_OAUTH_TOKEN`
- `claude-work.yml`: 재작업을 맡길 일꾼 워크플로

## 직접 실행하기

작업 저장소의 맨 위 폴더에서, PR 의 브랜치를 체크아웃한 상태로 실행한다.
Claude Code CLI(`claude`), `node`, `python3` 와 PyYAML 이 필요하다.

```bash
export GITHUB_API_URL=https://api.github.com GITHUB_REPOSITORY=<소유자>/<저장소> GITHUB_TOKEN=<토큰>
export CLAUDE_DEFAULT_BRANCH=main CLAUDE_CODE_OAUTH_TOKEN=<토큰>

<받은 폴더>/review --pr 17
<받은 폴더>/review --pr 17 --agent reviewer --skills code-reviewer
```

- `--agent` 와 `--skills` 는 이번 실행에만 설정 파일의 값을 바꾼다.
- 실행하면 실제로 PR 에 코멘트를 남기고, 고칠 곳이 있으면 일꾼을 띄운다.
- 리뷰 본문은 `/tmp/review.md` 에 남는다.
