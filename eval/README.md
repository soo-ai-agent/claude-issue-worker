# eval — 스킬 Eval

> 하는 일: `.claude/evals/<스킬>` 의 사례로 `.claude/skills/<스킬>` 을 채점하고, 기본 브랜치의 마지막 결과보다 떨어진 PR 을 막는다<br>
> 띄우는 곳: 작업 저장소의 `claude-eval.yml` (스킬이나 사례를 고친 PR, 기본 브랜치 push, 손으로 실행, 대시보드 「Eval」 화면의 「Eval 돌리기」)

## 흐름

```mermaid
flowchart LR
    a[평가 사례<br>.claude/evals/스킬] --> b[실행기<br>claude plugin eval]
    s[스킬<br>.claude/skills/스킬] --> b
    b --> c[채점기<br>regex · LLM]
    c --> d[요약<br>compare.js summary]
    d --> e{앞선 결과와 견주기<br>compare.js report}
    e -->|떨어짐| f[체크 실패 · PR 코멘트]
    e -->|그대로이거나 오름| g[통과]
    g -->|기본 브랜치| h[claude-eval 브랜치에 쌓기]
    d -->|PR| k[claude-eval 브랜치 pr 폴더에 남기기]
    h --> i[대시보드 Eval 화면<br>기준 ↔ 후보]
    k --> i
    i -->|실패 로그로 고치기| j[claude 이슈 → 일꾼이 스킬만 고친 PR]
    j --> b
```

| 단계   | 맡는 것 | 하는 일 |
|--------|---------|---------|
| 사례   | `.claude/evals/<스킬>/<사례>/prompt.md`, 없으면 공유 스킬 저장소의 `evals/<스킬>/<사례>/prompt.md` | 스킬에 줄 요청. 코드 리뷰 스킬은 결함을 심은 diff 와 문제없는 diff |
| 실행기 | `claude plugin eval` | 사례마다 깨끗한 `claude -p` 를 `CLAUDE_EVAL_RUNS` 번 돌린다. 스킬과 사례를 임시 플러그인으로 감싸서 넘긴다 |
| 채점기 | `<사례>/graders/<기준>-<이름>.md` | regex(글자로 확인)와 llm(채점 기준을 모델이 셋이 투표해 판정) |
| 리포트 | `compare.js` | 기준별 점수, 사례별 실패 사유, 앞선 결과와의 차이, 실패 로그 |

### 공유 사례

여러 팀이 함께 쓰는 스킬은 사례도 공유 스킬 저장소(`CLAUDE_SKILLS_REPO`)의 맨 위 `evals/<스킬>/` 에 둔다.
사례를 스킬 폴더 안에 두지 않는 까닭은, 스킬 폴더가 통째로 Claude 에 실려 채점 기준(답)이 보이기 때문이다.

- 작업 저장소의 `.claude/evals/<스킬>` 이 있으면 그쪽이 먼저다. 프로젝트마다 사례를 덮어쓸 수 있다.
- 이 프로젝트가 이은 스킬(`CLAUDE_SKILLS_GROUPS`)의 사례만 돈다.
- 공유 사례는 `CLAUDE_SKILLS_REF` 로 고정되므로, 그 값을 올리는 PR 에서 다시 채점해 전후를 견준다.
- 워크플로는 `eval/eval --list` 로 돌릴 스킬을 고른다.

## 기준

채점기 파일 이름의 앞부분이 기준이다. 기준 점수는 그 기준 채점기가 통과한 비율이다.

| 기준 | 채점기 이름 | 보는 것 |
|------|-------------|---------|
| 결함 탐지 | `detect-*` | 심은 결함(코드 설명 주석, 어려운 동사 이름, 버그)을 짚었나 |
| 오탐 없음 | `fp-*` | 문제없는 변경과 변경 전부터 있던 문제를 이번 지적으로 올리지 않았나 |
| 근거 정확성 | `evidence-*` | 지적의 위치(`파일:줄`)가 맞고, 근거(스킬과 절)와 고친 코드가 있나 |

## 요약 파일

`compare.js summary` 가 내는 요약(`summary.json`)에 들어가는 값이다. 대시보드가 이 값만 읽는다.

| 값 | 뜻 |
|----|----|
| `overall`, `criteria` | 전체 점수와 기준별 점수(그 기준 채점기가 통과한 비율) |
| `gatePassRate` | 채점 통과율. 사례 × 채점기 × 회차 칸 가운데 통과한 비율 |
| `allGatesPass` | 전체 통과. 모든 채점기를 모든 회차에서 통과하고 실행 오류도 없는 사례의 비율 |
| `judgeRepro` | 채점 일관성. llm 채점기의 판정 가운데 채점 모델의 세 표(`judgeVotes`)가 같았던 비율. regex 채점기는 빼고, 없으면 `null` |
| `latencyP50` | 회차마다 걸린 시간(`durationSeconds`)의 중앙값(초) |
| `costUsd`, `margin`, `pr` | 비용, 막는 여유(`CLAUDE_EVAL_MARGIN`), PR 결과면 PR 번호 |
| `cases[].graders` | 채점기마다 `type`(regex, llm), `criterion`, `passRate`, `runs`, 판정 수(`judged`)와 만장일치 수(`unanimous`), 근거(`explanation`), 채점 기준(`rubric`) |
| `cases[].output` | 첫 회차의 스킬의 답(채점기의 evidence). 4000자까지 |
| `cases[].description`, `tags` | 사례 `prompt.md` 머리말의 `description:`, `tags: [a, b]` |
| `cases[].allPassed`, `failures` | 다 통과했는지, 실패한 채점과 사유 |

사람이 정답을 단 채점 묶음(golden set)은 없다. 그래서 채점 모델이 사람과 얼마나 맞는지는 재지 않고, 같은 답에 같은 판정을 내리는지만 잰다.

## 기록 브랜치

| 경로 | 쓰는 때 | 읽는 곳 |
|------|---------|---------|
| `results/<스킬>/latest.json`, `<sha>.json` | 기본 브랜치 (`CLAUDE_EVAL_SAVE=true`) | 다음 PR 의 기준, 대시보드 |
| `results/<스킬>/history.json` | 기본 브랜치. 점수와 묶음 지표만 한 줄씩 | 대시보드의 추이 |
| `results/<스킬>/failures.md` | 기본 브랜치 | 「실패 로그로 Skill 고치기」 |
| `results/<스킬>/pr/<번호>.json` | PR (`CLAUDE_PR_NUMBER` 가 있고 저장을 켜지 않은 때) | 대시보드의 후보 |

PR 결과는 추이와 다음 PR 의 기준을 바꾸지 않는다. 포크에서 온 PR 은 이 저장소에 쓸 수 없어서, 경고만 남기고 체크 결과는 그대로 둔다.

## 대시보드

「Eval」 화면은 기준과 후보 두 결과를 견준다.

- 후보: 기본 브랜치 최신이나 PR 결과. 기준: 후보가 기본 브랜치 최신이면 앞 기록, PR 이면 기본 브랜치 최신. 바꿀 수 있다
- 모델, 채점 모델, 반복이 다르면 칸의 회귀를 세지 않고 알리기만 한다
- 지표 카드: 전체 통과, 채점 통과율, 기준 점수(기준별 점수 평균, 100점), 채점 일관성, 실행 시간 p50, 비용. 기준과의 차이와 추이를 붙인다
- 신호와 흔들림: 사례를 여러 번 돌렸거나 추이가 둘 이상일 때, 0~1 지표의 차이가 `margin` 안이면 흔들림, 넘으면 신호로 적는다
- 사례 × 기준 표: 열은 채점기(통과/실패)와 기준(강함 S ≥ 80, 보통 A ≥ 50, 약함 W). 떨어진 칸은 빨간 테두리, 오른 칸은 초록 테두리. 기준 칸은 등급이 바뀔 때만 회귀로 센다
- 사례를 누르면 기준과 후보의 답, 칸별 변화, 바뀐 기준의 채점 근거를 옆 창으로 본다

## 개선과 회귀 확인

1. 대시보드 「Eval」 화면에서 「실패 로그로 Skill 고치기」를 누르면, 실패 로그(요청, 실패한 채점과 기준, 스킬의 답)를 붙인 `claude` 이슈가 생긴다.
2. 일꾼이 `SKILL.md` 만 고친 PR 을 연다. 사례와 채점기는 고치지 않는다.
3. PR 에서 `claude-eval` 이 같은 모델, 채점 모델, 반복으로 다시 돌려 기본 브랜치 결과와 견준다.  
   결과는 `pr/<번호>.json` 에 남아 대시보드에서 후보로 고를 수 있다.  
   기준 하나라도 `CLAUDE_EVAL_MARGIN` 을 넘게 떨어지면 체크가 실패한다. PR 이 사례까지 고쳤으면 그 사실을 보고에 적는다.

엔진은 `github.token` 으로 PR 을 열고 머지한다. 이 토큰이 일으킨 이벤트는 다른 워크플로를 띄우지 않으므로,
일꾼이 `.claude/skills` 나 `.claude/evals` 를 고친 PR 을 열거나 고치면 `claude-eval.yml` 을 PR 브랜치에서
`pr_number` 와 함께 `workflow_dispatch` 로 직접 띄운다. 자동 병합 관문이 그런 PR 을 기본 브랜치로 머지하면 기본 브랜치에서 한 번 더 띄워
결과를 쌓는다. 워크플로 파일 이름이 다르면 `CLAUDE_EVAL_WORKFLOW` 로 알려 준다.

로컬에서 전후를 견줄 때는 앞선 요약을 `EVAL_BASELINE` 으로 준다.

```bash
cd 작업저장소 && EVAL_OUT=/tmp/before /path/to/engine/eval/eval
# SKILL.md 를 고친 뒤
EVAL_BASELINE=/tmp/before/summary.json EVAL_OUT=/tmp/after /path/to/engine/eval/eval
```

## 막기

- 체크 이름은 `claude-eval / eval` 이다. 브랜치 보호에서 필수 체크로 두면 점수가 떨어진 PR 은 병합되지 않는다.
- 엔진의 자동 병합 관문도 CI 가 모두 통과해야 병합하므로 같이 막힌다.

## 인증과 비용

- `CLAUDE_CODE_OAUTH_TOKEN` 이나 `ANTHROPIC_API_KEY` 를 저장소 Secret 으로 넣는다. Secret 은 암호화되어 로그에 가려지고, 포크에서 온 PR 에는 넘어가지 않는다.
- 사례 수 × `CLAUDE_EVAL_RUNS` 번 실행하고, llm 채점기마다 채점 모델을 세 번 부른다. 코드 리뷰 사례 5개를 1번씩 돌리면 sonnet/haiku 로 약 $0.6 이었다.
- 플러그인 없이 도는 비교(ablation)는 끈다. 전후 비교에는 필요 없다.

## 검사

```bash
node --test eval/compare.test.js
python3 -m unittest discover -s tests -p test_eval.py
```
