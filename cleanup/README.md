# cleanup - 정리

끝난 작업이 남긴 이슈와 PR 을 닫는다.  
Claude 를 쓰지 않는다.

전체 흐름에서의 자리는 [동작 흐름](../docs/flow.md)에 그림으로 있다.

## 하는 일

![정리가 하는 동작: 끝난 일을 찾아 이슈와 PR 을 닫는다](steps.svg)

착수 다음에 실행되어 두 가지를 찾아 닫는다.

| 찾는 것                           | 하는 일                       |
|-----------------------------------|-------------------------------|
| PR 은 머지됐는데 이슈가 열려 있다 | 이슈에 코멘트를 남기고 닫는다 |
| 이슈는 닫혔는데 PR 이 열려 있다   | PR 을 닫고 브랜치를 지운다    |

이슈 N 의 PR 은 브랜치 이름 `claude/issue-N` 으로 찾는다.

아래는 건드리지 않는다.

- 작업 중인 이슈(`claude-working` 라벨이 붙은 지 2시간 안)와 그 PR
- 사용량 한도로 멈춘 이슈(`claude-limit`)와, 마지막 착수 뒤에 쓰기 권한자가 남긴 글에 아직 답하지 않은 이슈
- PR 이 병합된 뒤에 다시 착수한 이슈.  
  새 PR 이 병합되면 닫는다
- 머지된 적 없는 PR 의 이슈.  
  사람이 판단한다
- 포크에서 온 PR 과 `claude/issue-` 로 시작하지 않는 브랜치의 PR
- 머지된 PR 의 브랜치.  
  저장소 설정 "Automatically delete head branches" 가 지운다

## Claude, Git, GitHub 를 쓰는 곳

| 이름   | 하는 일                                                              |
|--------|----------------------------------------------------------------------|
| Claude | 쓰지 않는다                                                          |
| Git    | 엔진을 내려받을 때만 쓴다                                            |
| GitHub | 이슈와 PR 을 읽고 코멘트를 남기고 닫는다. 닫은 PR 의 브랜치를 지운다 |

## 파일

| 파일                               | 하는 일                                  |
|------------------------------------|------------------------------------------|
| `cleanup`                          | 아래 둘을 차례로 부르고 한 일을 남긴다   |
| `close_issues.py`                  | PR 이 병합된 이슈를 닫는다               |
| `close_prs.py`                     | 이슈가 닫힌 PR 을 닫고 브랜치를 지운다   |
| `branch_prs.py`                    | 이슈 번호와 브랜치 이름으로 PR 을 찾는다 |
| `../shared/github.py`              | GitHub 에 요청을 보낸다                  |
| `../shared/issues.py`              | 이슈에 남은 일이 있는지 본다             |
| `tests/test_cleanup.py`            | 닫을 것과 남길 것을 가르는 검사          |
| `../.github/workflows/cleanup.yml` | 프로그램을 GitHub Actions 에서 돌린다    |

## 작업 저장소에서 부르기

[`claude-dispatch.yml`](../dispatch/template/.github/workflows/claude-dispatch.yml)을 복사하면 착수 다음 잡으로 들어 있다.

```yaml
jobs:
  cleanup:
    needs: dispatch
    if: always()
    permissions:
      contents: write
      issues: write
      pull-requests: write
    uses: soo-ai-agent/claude-issue-worker/.github/workflows/cleanup.yml@main
```

착수 뒤에 두어 같은 실행에서 차례대로 본다.  
머지된 이슈에 답하지 않은 추가 요청이 있으면, 착수가 아직 시작하지 못했어도 닫지 않는다.

## 직접 실행하기

```bash
export GITHUB_REPOSITORY=<소유자>/<저장소> GITHUB_TOKEN=<토큰>
<받은 폴더>/cleanup
```

미리 보기 옵션은 없다.  
실행하면 실제로 이슈와 PR 을 닫는다.

## 검사

```bash
python3 -m unittest discover -s tests
```
