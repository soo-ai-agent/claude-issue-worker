# 지켜보기 (watch)

착수 워크플로(`claude-dispatch.yml`)가 돌 때마다 `watch` 잡으로 함께 돈다.  
Claude 를 부르지 않고 GitHub API 만 쓴다.  
표준 라이브러리와 PyYAML(설정 파일 읽기)만 쓴다.

## 하는 일

![지켜보기가 하는 동작: 자동 검사를 확인하고, 합쳐도 되는지 점검해 사람에게 넘긴다](steps.svg)

1. **사용량 한도로 멈춘 실행 다시 돌리기.** `claude-limit` 라벨이 붙은 이슈나 PR 을 본다.  
   거기서 엔진이 남긴 마지막 `<!-- claude-resume at=<리셋 시각> run=<실행 번호> -->` 를 찾는다.  
   리셋 시각이 지났으면 그 실행을 다시 돌리고 (`actions/runs/<번호>/rerun`) 라벨을 뗀다.  
   이슈면 `claude-working` 을 먼저 붙인다.  
   그래야 일꾼이 뜨기 전에 착수가 다른 이슈를 시작하지 않는다.  
   봇이 쓴 코멘트의 표시만 믿는다.  
   GitHub 이 거절하면 라벨을 떼고 사람에게 넘긴다.
2. **CI 확인.** `claude-ci` 라벨이 붙은 PR 의 지금 커밋에서 검사와 커밋 상태를 본다.  
   엔진 워크플로(`claude-*`)의 검사는 빼고, Eval(`claude-eval`)은 넣는다.  
   이슈에 남은 일(작업 중, 한도로 멈춤, 답하지 않은 새 요청)이 있으면 끝날 때까지 기다린다.
   - 실패: 일꾼 수정 노드를 띄우고, 실패한 검사와 로그 끝(검사 세 개까지, 60줄씩)을 `## 🛠 CI 실패` 코멘트로 남긴다.  
     일꾼을 띄우지 못하면 횟수로 세지 않고 `claude-halted` 로 멈춘다.  
     `CLAUDE_CI_FIX_MAX`(기본 2) 번을 넘으면 `claude-halted` 로 멈춘다.
   - 도는 중: 다음 확인까지 기다린다.
   - 통과, 또는 CI 없음: 병합 관문을 본다.
3. **병합 관문.** 모드(`CLAUDE_AUTO_MERGE`)와 항목은 [설정](../docs/settings.md)의 「지켜보기(watch) 항목」에 있다.  
   결과를 `## 🚦 병합 관문` 코멘트로 남기고 `claude-passed` 를 붙인다.  
   `on` 이고 모두 지나면 리뷰한 커밋으로 머지한다.  
   GitHub 이 거절하면 다시 시도하지 않고 `claude-halted` 로 멈춘다.

## 파일

`watch` -> `ci.py` -> `gate.py` -> `merge.py` 순서로 읽는다.

| 파일                             | 하는 일                                                      |
|----------------------------------|--------------------------------------------------------------|
| `watch`                          | 지켜보기 프로그램(`main()` 이 라벨 붙은 것을 모아 나눠 준다) |
| `resume.py`                      | 사용량 한도로 멈춘 실행을 다시 돌린다                        |
| `ci.py`                          | CI 를 보고, 실패하면 일꾼에게 고쳐 달라고 한다               |
| `gate.py`                        | 자동으로 병합해도 되는지 병합 관문을 본다                    |
| `merge.py`                       | 병합하고 이슈를 닫는다                                       |
| `settings.py`                    | 작업 저장소의 설정을 읽는다                                  |
| `notes.py`                       | 라벨, 멈춤 코멘트, 이번에 한 일의 기록                       |
| `../shared/github.py`            | GitHub 에 요청을 보낸다                                      |
| `../shared/issues.py`            | 이슈에 남은 일이 있는지 본다                                 |
| `tests/test_watch.py`            | 판정 검사                                                    |
| `../.github/workflows/watch.yml` | 프로그램을 GitHub Actions 에서 돌린다                        |

## 검사

```bash
cd watch && python3 -m unittest discover -s tests
```
