# eval — 스킬 Eval

> 하는 일: `.claude/evals/<스킬>` 의 사례로 `.claude/skills/<스킬>` 을 채점하고, 기본 브랜치의 마지막 결과보다 떨어진 PR 을 막는다<br>
> 띄우는 곳: 작업 저장소의 `claude-eval.yml` (스킬이나 사례를 고친 PR, 기본 브랜치 push, 손으로 실행)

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
    h --> i[대시보드 Eval 화면]
    i -->|실패 로그로 고치기| j[claude 이슈 → 일꾼이 스킬만 고친 PR]
    j --> b
```

| 단계   | 맡는 것 | 하는 일 |
|--------|---------|---------|
| 사례   | `.claude/evals/<스킬>/<사례>/prompt.md` | 스킬에 줄 요청. 코드 리뷰 스킬은 결함을 심은 diff 와 문제없는 diff |
| 실행기 | `claude plugin eval` | 사례마다 깨끗한 `claude -p` 를 `CLAUDE_EVAL_RUNS` 번 돌린다. 스킬과 사례를 임시 플러그인으로 감싸서 넘긴다 |
| 채점기 | `<사례>/graders/<기준>-<이름>.md` | regex(글자로 확인)와 llm(채점 기준을 모델이 셋이 투표해 판정) |
| 리포트 | `compare.js` | 기준별 점수, 사례별 실패 사유, 앞선 결과와의 차이, 실패 로그 |

## 기준

채점기 파일 이름의 앞부분이 기준이다. 기준 점수는 그 기준 채점기가 통과한 비율이다.

| 기준 | 채점기 이름 | 보는 것 |
|------|-------------|---------|
| 결함 탐지 | `detect-*` | 심은 결함(코드 설명 주석, 어려운 동사 이름, 버그)을 짚었나 |
| 오탐 없음 | `fp-*` | 문제없는 변경과 변경 전부터 있던 문제를 이번 지적으로 올리지 않았나 |
| 근거 정확성 | `evidence-*` | 지적의 위치(`파일:줄`)가 맞고, 근거(스킬과 절)와 고친 코드가 있나 |

## 개선과 회귀 확인

1. 대시보드 「Eval」 화면에서 「실패 로그로 Skill 고치기」를 누르면, 실패 로그(요청, 실패한 채점과 기준, 스킬의 답)를 붙인 `claude` 이슈가 생긴다.
2. 일꾼이 `SKILL.md` 만 고친 PR 을 연다. 사례와 채점기는 고치지 않는다.
3. PR 에서 `claude-eval` 이 같은 모델, 채점 모델, 반복으로 다시 돌려 기본 브랜치 결과와 견준다.  
   기준 하나라도 `CLAUDE_EVAL_MARGIN` 을 넘게 떨어지면 체크가 실패한다. PR 이 사례까지 고쳤으면 그 사실을 보고에 적는다.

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
python3 -m unittest tests.test_roles -k Eval
```
