# 동작 흐름

이슈에 `claude` 라벨을 붙인 뒤 머지되기까지 엔진이 하는 일이다.  
켜는 방법은 [켜기](setup.md)에 있다.  
엔진을 쓰기만 한다면 「사람이 하는 일」까지와 맨 아래의 라벨 표만 읽어도 된다.

## 한눈에 보기

```mermaid
flowchart TD
    start([사람이 이슈에 claude 라벨을 붙인다])
    dispatch[착수 dispatch<br>이슈 하나를 골라 맡긴다]
    work[일꾼 work<br>코드를 고쳐 PR 을 올린다]
    test[테스터 test<br>테스트를 쓰고 돌린다]
    testPassed{테스트 통과?}
    review[리뷰어 review<br>명세와 구현을 대조한다]
    reviewPassed{리뷰 통과?}
    limit{같은 역할의<br>3번째 지적인가?}
    watch[지켜보기 watch<br>CI 와 병합 관문을 본다]
    ciPassed{CI 통과?}
    merge([사람이 머지한다<br>이슈가 닫힌다])
    halted([멈춘다<br>사람이 PR 을 확인한다])

    start --> dispatch --> work --> test --> testPassed
    testPassed -->|예| review --> reviewPassed
    reviewPassed -->|예| watch --> ciPassed
    ciPassed -->|예| merge
    ciPassed -->|아니오: 2번까지 다시 고친다| work
    ciPassed -->|2번 고쳐도 실패| halted
    testPassed -->|아니오| limit
    reviewPassed -->|아니오| limit
    limit -->|아니오: 다시 고친다| work
    limit -->|예| halted
```

git 과 Claude 를 언제 부르는지는 아래 「누가 누구를 부르나」부터 차례로 그렸다.  
설정과 파일 목록은 역할의 문서에 있다: [dispatch](../dispatch/README.md), [work](../work/README.md), [test](../test/README.md), [review](../review/README.md), [cleanup](../cleanup/README.md).

- 네모는 역할, 마름모는 판정, 둥근 칸은 사람이 하는 일이다.
- 대시보드는 지켜보기가 CI 를 보는 단계를 「자동 검사」라고 부른다.
- 재작업 횟수는 테스트 실패와 리뷰 지적을 따로 센다.  
  3번째 실패나 지적이면 일꾼을 다시 띄우지 않고 멈춘다.  
  상한은 설정 `CLAUDE_MAX_ROUNDS`(기본 3)와 `CLAUDE_CI_FIX_MAX`(기본 2)로 바꾼다.
- 정리(cleanup)는 이 흐름 밖에서 돈다.  
  닫히지 않은 이슈와 버려진 PR 을 닫는다.
- 일꾼이 코드를 고칠 때마다 테스터부터 다시 거친다.  
  리뷰어는 테스트를 통과한 코드만 본다.
- 세 역할은 같은 명세를 본다.  
  일꾼이 이슈의 완료 기준을 PR 본문에 옮기고, 테스터는 그 기준으로 테스트를 쓰고, 리뷰어는 그 기준과 구현을 대조한다.
- 테스터가 있으면 테스트 코드는 테스터만 쓴다.
- 테스터는 선택이다.  
  작업 저장소에 `claude-test.yml` 이 없으면 일꾼이 올린 PR 은 바로 리뷰어에게 간다.
- 사람이 `claude/issue-N` 브랜치에 직접 올린 커밋(대시보드 「파일」 메뉴에서 이슈의 작업 코드를 골라 올린 커밋 포함)에도 테스터와 리뷰어가 다시 돌지 않고 PR 의 라벨도 그대로 남는다.  
  대시보드가 커밋 뒤에 이를 알리고 테스터를 다시 띄우는 버튼을 준다.  
  자동 병합은 리뷰한 커밋과 머리 커밋이 다르면 하지 않는다(병합 관문).  
  사람이 누르는 병합 버튼은 막지 않으므로, 대시보드는 통과로 보이는 PR 의 머리 커밋이 리뷰 표식(`claude-review sha=`)과 다르면 「파일」 메뉴와 이슈의 「PR」 탭, 병합 확인 창에서 알린다.
- 대시보드 「파일」 메뉴에서 기본 브랜치를 골라 올린 커밋은 테스터와 리뷰어를 거치지 않고 바로 반영된다.  
  템플릿 워크플로 가운데 기본 브랜치의 push 에 반응하는 것은 스킬과 설정 파일이 바뀔 때 도는 `claude-eval.yml` 뿐이다.  
  대시보드는 올리기 전에 한 번 더 묻는다.
- 사람이 올린 PR 은 테스터와 리뷰어가 자동으로 받지 않는다.  
  받게 하려면 작업 저장소 워크플로에 `pull_request` 트리거를 더한다(`review/README.md` 「사람이 올린 PR 도 받게 하기」).
- `claude-test.yml` 이 있는데 테스터를 띄우지 못하면 리뷰어로 넘기지 않는다.  
  PR 에 알리고 `claude-halted` 로 멈춘다.

## 사람이 하는 일

사람이 나서는 때는 네 가지다.

| 언제                                                          | 하는 일                                                                    | 대시보드에서        |
|---------------------------------------------------------------|----------------------------------------------------------------------------|---------------------|
| 일을 맡길 때                                                  | 이슈 본문에 `## 완료 기준` 과 항목을 하나 이상 적고 `claude` 라벨을 붙인다 | 홈의 「새 이슈」    |
| 착수가 `❓` 로 되물을 때                                      | 그 이슈에 코멘트로 답한다. 본문만 고치면 다시 보지 않는다                  | 그 이슈의 「개요」  |
| `⚠️` 코멘트가 달려 멈출 때(PR 이면 `claude-halted` 도 붙는다) | 마지막 `⚠️` 코멘트의 「사람이 할 일」을 한다                               | 홈의 「내가 할 일」 |
| PR 이 `claude-passed` 가 될 때                                | 병합 관문 결과를 보고 병합한다                                             | 그 이슈의 「PR」 탭 |

- 착수는 쓰기 권한(`admin`, `write`)이 있는 사람이 붙인 라벨과 마지막으로 쓴 글만 읽는다.  
  읽는 조건은 [dispatch](../dispatch/README.md) 의 「읽는 글」에 있다.
- 일꾼은 계획을 이슈에 코멘트로 남기지만 승인을 기다리지 않고 바로 구현한다.  
  계획이 생각과 다르면 그 이슈에 코멘트를 단다.  
  작업이 끝난 뒤 이어서 반영한다.
- 자동 병합(`CLAUDE_AUTO_MERGE: "on"`)을 켜면 병합 관문을 모두 지난 PR 은 watch 가 병합한다.

여기부터는 엔진이 안에서 하는 일이다.  
쓰기만 한다면 맨 아래의 라벨 표(「이슈 라벨 세 개」, 「PR 단계 라벨 여섯 개」)로 건너뛴다.

## 역할별로 한눈에

역할마다 언제 돌고, 무엇을 하고, 어떤 라벨을 남기는지 모았다.

| 역할             | 언제 도나                                       | 하는 일 (실제 명령)                                                                                                                                                                   | 남기는 라벨 → 넘겨줌                                                                                                                  |
|------------------|-------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------|
| 착수(dispatch)   | `claude` 라벨, 코멘트, 10분마다, 역할이 끝날 때 | ① `claude` 이슈를 읽는다 ② 작업 중이거나 한도면 멈춘다 ③ 완료 기준이 없으면 `❓` 질문을 남긴다 ④ 있으면 `claude-work.yml` 실행을 띄우고 `🤖 착수했어요`를 남긴다                      | `claude-sent`, `claude-working` → 일꾼                                                                                                |
| 일꾼(work)       | 착수, 테스터, 리뷰어, watch가 띄운다            | ① `git checkout`과 기준 브랜치 merge ② `claude -p`로 계획(읽기 전용) ③ `claude -p`로 고침(git add/commit만 허용), 10초마다 push ④ `git push`와 `POST pulls`로 PR ⑤ 다음 역할을 띄운다 | 끝나면 `claude-working`을 뗀다. 설정이나 테스트 파일을 건드리면 push 하지 않고 알린다(PR이면 `claude-halted`) → 테스터(없으면 리뷰어) |
| 테스터(test)     | 일꾼이 띄운다                                   | ① PR diff를 읽는다 ② `claude -p`가 테스트를 쓴다 ③ `CLAUDE_TEST_COMMAND`를 돌린다 ④ `## 🧪` 코멘트와 `claude-tests` 브랜치에 결과를 남긴다                                            | `claude-testing` → 통과면 리뷰어, 실패면 `claude-fixing`으로 일꾼, 횟수가 다 차면 `claude-halted`                                     |
| 리뷰어(review)   | 일꾼이나 테스터가 띄운다                        | ① diff와 규칙을 읽는다 ② `claude -p`(읽기 전용) ③ `## 🔍` 코멘트에 VERDICT를 남긴다                                                                                                   | `claude-reviewing` → 승인이면 `claude-ci`로 watch, 수정 요청이면 `claude-fixing`으로 일꾼, 이상하면 `claude-halted`                   |
| 지켜보기(watch)  | 착수 job 뒤에                                   | ① `claude-limit`의 리셋 시각이 지나면 `rerun` ② `claude-ci` PR의 check-runs를 본다 ③ 실패면 `## 🛠 CI 실패`를 남기고 일꾼 fix를 띄운다 ④ 성공이면 `## 🚦 병합 관문`, mode=on이면 merge | `claude-passed`(사람이 병합), `claude-fixing`, `claude-halted`                                                                        |
| 정리(cleanup)    | 착수 job 뒤에                                   | ① PR이 머지된 열린 이슈를 닫는다 ② 이슈가 닫힌 `claude/issue-N` PR을 닫고 브랜치를 지운다. 목록은 끝 페이지까지 다 본다                                                               | 없음                                                                                                                                  |
| 실패 알림(공통)  | 일꾼, 테스터, 리뷰어 잡이 실패하거나 취소될 때  | `shared/notify-failure <work\|test\|review>`가 로그 주소와 실패한 단계를 코멘트로 남긴다. 역할이 이미 알렸으면 건너뛴다                                                               | 이슈면 `claude-working`을 뗀다. PR이면 `claude-halted`                                                                                |
| 한도(공통)       | Claude가 사용량 한도에 걸릴 때                  | `claude-limit.js`로 리셋 시각을 읽고 `⏸` 코멘트를 남긴다                                                                                                                              | `claude-limit` → watch가 다시 돌린다                                                                                                  |
| eval / workspace | 스킬 변경 / 대시보드 대화                       | `claude plugin eval` / `claude -p`와 `claude-workspace` 브랜치에 기록                                                                                                                 | 라벨 없음                                                                                                                             |

- `claude -p`는 모두 `shared/run-claude.sh`의 `run_claude_cli` 하나로 부른다.  
  권한(허용, 금지 도구)은 역할마다 다르다.
- 셸 역할이 PR에 알리고 멈출 때는 `stop_pr`로 `⚠️` 코멘트와 `claude-halted`를 남긴다.  
  watch는 같은 형식의 코멘트를 따로 남긴다.
- 멈춤 코멘트는 코드를 모르는 사람이 읽는다.  
  첫 줄에 무슨 일인지 한 문장, 그 아래에 `왜`와 `사람이 할 일`을 쉬운 말로 적는다.  
  `사람이 할 일`은 사람에게 하는 부탁 하나다.  
  「~해 주세요」로 끝나는 한 문장이고, 무엇을 할지(검사, 파일, 설정 이름)를 문장 안에 적는다.  
  첫 줄의 `⚠️`와 첫 낱말(일꾼, 작업, 테스트, 테스터, 리뷰, CI, 관문)은 대시보드가 읽는 표식이라 바꾸지 않는다.  
  문구를 바꾸면 대시보드의 `status/src/features/dashboard/utils/person-guide-text.ts`도 함께 고친다.
- `왜`에는 구체적인 까닭을 그 자리에 적는다.  
  「바로 위 결과에 있어요」처럼 다른 곳을 가리키지 않는다.  
  엔진이 아는 값(검사 이름, 파일 이름, 설정 이름, 종료 코드)을 넣는다.  
  테스터와 리뷰어는 판정 줄 아래에 `REASON: ` 으로 시작하는 까닭 한 줄을 내고, 엔진이 그 줄을 `왜`에 넣는다.  
  까닭 줄이 없는 보고면 예전 문장(「바로 위 … 에 있어요」)으로 돌아간다.  
  까닭 줄은 판정 줄처럼 코멘트에 싣는 보고에서는 뺀다.
- 통과가 아닌 보고에는 까닭 줄 아래에 `ASK: ` 로 시작하는 부탁 한 줄을 더 내고, 엔진이 그 줄을 `사람이 할 일`에 넣는다(`get_ask_or`).  
  부탁 줄이 없거나 「주세요」로 끝나지 않으면 경우마다 정한 문장을 쓴다.  
  이 줄도 코멘트에 싣는 보고에서는 뺀다.
- 재작업 횟수가 다 차서 멈출 때도 `stop_pr`를 쓴다.  
  이미 PR에 알렸으므로 같은 잡이 뒤에 실패해도 실패 알림은 남기지 않는다.

## 누가 누구를 부르나

역할은 서로를 직접 부르지 않는다.  
GitHub 에 "이 워크플로를 돌려 달라"고 요청하고, GitHub Actions 가 새 실행을 띄운다.

```mermaid
sequenceDiagram
    actor H as 사람
    participant G as GitHub
    participant D as 착수 dispatch
    participant W as 일꾼 work
    participant T as 테스터 test
    participant R as 리뷰어 review

    H->>G: 이슈에 claude 라벨을 붙인다
    G->>D: 이슈가 바뀌면 바로 띄운다
    D->>G: 일꾼 워크플로를 돌려 달라고 요청한다
    G->>W: 띄운다
    W->>G: 브랜치를 push 하고 PR 을 만든다
    W->>G: 테스터 워크플로를 돌려 달라고 요청한다
    G->>T: 띄운다
    alt 테스트 통과
        T->>G: 리뷰어 워크플로를 돌려 달라고 요청한다
        G->>R: 띄운다
        alt 리뷰 통과
            R->>G: PR 에 claude-ci 라벨을 붙인다
            D->>G: (watch) CI 를 보고 병합 관문을 본다
            H->>G: 관문 결과를 보고 PR 을 머지한다 (자동 병합을 켜면 watch 가 머지한다)
        else 리뷰 지적
            R->>G: 일꾼 워크플로를 돌려 달라고 요청한다 (node=fix)
            G->>W: 띄운다
        end
    else 테스트 실패
        T->>G: 일꾼 워크플로를 돌려 달라고 요청한다 (node=fix)
        G->>W: 띄운다
    end
```

- "돌려 달라고 요청한다"는 GitHub API `POST actions/workflows/<파일>/dispatches` 호출이다.
- 템플릿은 `pull_request` 트리거를 넣지 않는다.  
  일꾼이 올린 PR 은 작성자가 봇이라, 그 이벤트로 뜬 실행이 사람 승인을 기다리다 실패로 쌓이기 때문이다.
- 재작업으로 띄워진 일꾼은 같은 브랜치에 push 하고, 다시 테스터부터 거친다.

### 누가 누구를 띄우나

역할을 띄우는 곳은 하나가 아니다.  
일꾼, 테스터, 리뷰어 다음은 `shared/next-role.sh` 가 정하고, 착수와 watch 는 자기 프로그램에서 직접 띄운다.

| 누가                            | 어떤 조건이면                                                                          | 누구를 띄우나                                      | 적힌 곳                                                      |
|---------------------------------|----------------------------------------------------------------------------------------|----------------------------------------------------|--------------------------------------------------------------|
| GitHub                          | 이슈에 라벨이나 코멘트가 달린다, 이슈를 고치거나 닫거나 다시 연다, 10분이 지난다       | 착수. 정리와 watch 가 뒤따라 돈다                  | `template/.github/workflows/claude-dispatch.yml`             |
| 착수                            | 완료 기준이 있는 `claude` 이슈가 있고, 작업 중인 이슈도 사용량 한도로 멈춘 실행도 없다 | 일꾼(새 작업)                                      | `dispatch/dispatch`                                          |
| 일꾼                            | PR 에 코드를 올렸고, 작업 저장소에 `claude-test.yml` 이 있다                           | 테스터                                             | `shared/next-role.sh` 의 `start_next_role_after_work`        |
| 일꾼                            | PR 에 코드를 올렸고, 작업 저장소에 `claude-test.yml` 이 없다                           | 리뷰어                                             | `shared/next-role.sh` 의 `start_next_role_after_work`        |
| 일꾼                            | 스킬이나 평가 사례를 고쳤고, 작업 저장소에 `claude-eval.yml` 이 있다                   | Eval(PR 브랜치)                                    | `shared/next-role.sh` 의 `start_eval_if_skills_changed`      |
| 테스터                          | 테스트가 통과했다                                                                      | 리뷰어                                             | `shared/next-role.sh` 의 `start_next_role_after_test`        |
| 테스터                          | 테스트가 실패했고, 재작업 상한 안이고, 사람이 push 한 변경이 아니다                    | 일꾼(재작업)                                       | `shared/next-role.sh` 의 `ask_worker_to_fix`                 |
| 리뷰어                          | 고칠 점이 있고, 재작업 상한 안이다                                                     | 일꾼(재작업)                                       | `shared/next-role.sh` 의 `ask_worker_to_fix`                 |
| watch                           | 리뷰를 통과한 PR 의 CI 가 실패했고, CI 고치기 상한 안이다                              | 일꾼(재작업)                                       | `watch/ci.py`                                                |
| watch                           | 사용량 한도의 리셋 시각이 지났다                                                       | 멈췄던 그 실행을 다시                              | `watch/resume.py`                                            |
| watch                           | 자동 병합으로 스킬이나 평가 사례가 기본 브랜치에 들어갔다                              | Eval(기본 브랜치)                                  | `watch/merge.py`                                             |
| 일꾼, 테스터, 리뷰어의 워크플로 | 실행이 끝났다. 성공, 실패, 취소 모두                                                   | 착수. 정리와 watch 가 뒤따라 돈다                  | `.github/workflows/` 의 `work.yml`, `test.yml`, `review.yml` |
| 사람                            | 대시보드에서 버튼을 누른다                                                             | 착수, 테스터, Eval, 새 이슈 대화, 끝난 실행을 다시 | `status/src`                                                 |

## 실행 하나가 시작될 때

일꾼, 테스터, 리뷰어의 실행은 모두 같은 준비를 거친 뒤 자기 프로그램을 돌린다.

```mermaid
sequenceDiagram
    participant A as GitHub Actions 실행기
    participant Git as git
    participant P as 역할 프로그램

    A->>Git: 작업 저장소를 내려받는다 (actions/checkout)
    A->>Git: 엔진 저장소를 /tmp/engine 에 내려받는다 (git clone)
    A->>A: Claude CLI 를 설치한다 (npm install -g)
    A->>P: /tmp/engine/<역할>/<역할> 을 실행한다
    P->>P: shared/lib.sh(함께 쓰는 함수 모두)와 shared/next-role.sh 를 읽는다
    P->>P: 작업 저장소의 .github/claude.yml 설정을 읽는다
```

- 내려받는 브랜치는 역할마다 다르다.  
  일꾼은 기본 브랜치, 테스터와 리뷰어는 그 PR 의 브랜치다.
- 프로그램 단계의 시간 제한은 일꾼 27분, 테스터 27분, 리뷰어 13분이다.  
  넘으면 실패 알림(`shared/notify-failure`)이 PR 에 남는다.

## 일꾼이 하는 일

Claude 를 두 번 부른다.  
첫 번째는 읽기만 해서 계획을 세우고, 두 번째에 코드를 고친다.  
GitHub API 는 프로그램만 부른다.  
기본 설정에서 Claude 는 GitHub 에 쓰는 명령(`git push`, `gh`, `curl`)을 쓸 수 없다.

```mermaid
sequenceDiagram
    participant P as work 프로그램
    participant Git as git
    participant C as Claude
    participant G as GitHub API

    Note over P,G: 1. 준비
    P->>Git: 작업 브랜치를 가져오거나 새로 만든다 (fetch, checkout)
    P->>Git: 기본 브랜치의 최신 변경을 합친다 (merge)
    P->>G: 재작업이면 PR 의 앞선 지적 코멘트를 읽는다

    Note over P,G: 2. 계획 (이슈에서 시작한 작업만)
    P->>C: 지시문 + "계획만 세워라" (읽기 도구만 허용)
    C-->>P: 할 일, 고칠 파일, 검증 방법
    P->>G: 계획을 이슈 코멘트로 남긴다

    Note over P,G: 3. 구현
    P->>C: 지시문 + 계획 (파일 수정과 git add, commit 허용)
    C->>Git: 고친 파일을 커밋한다 (add, commit)
    C-->>P: 결과 보고

    Note over P,G: 4. 올리기
    P->>G: Claude 가 쓴 명세를 이슈 코멘트로 남긴다
    P->>Git: 커밋되지 않은 변경이 남았으면 커밋한다 (add -A, commit)
    P->>Git: 바뀐 파일 목록을 본다 (diff --name-only)
    alt 설정 파일이나 테스트 파일을 고쳤다
        P->>G: 이슈나 PR 에 알린다 (PR 이면 claude-halted 라벨도 붙인다)
    else 문제없다
        P->>Git: 브랜치를 올린다 (push)
        P->>G: 열린 PR 이 없으면 PR 을 만든다
        P->>G: 테스터(없으면 리뷰어) 워크플로를 돌려 달라고 요청한다
    end
    P->>G: 결과 보고를 이슈나 PR 코멘트로 남긴다
    P->>G: 이슈의 claude-working 라벨을 뗀다
```

- Claude 호출은 `claude -p` 한 줄이다.  
  리눅스가 인자 하나를 128KB 까지만 받아 일꾼의 지시문은 표준 입력으로 준다.  
  설정에 `CLAUDE_MAX_TURNS` 가 있으면 `--max-turns` 가 붙는다.
- Claude 가 실패로 끝나도 4번은 거친다.  
  그때까지 한 커밋을 올린 뒤 실패로 끝난다.
- 새 커밋이 하나도 없으면 push 도 PR 도 하지 않고 결과 보고만 남긴다.
- 결과 보고 뒤에는 엔진이 커밋에서 뽑은 「바뀐 코드」 절이 붙는다.  
  커밋을 종류(feat, fix, docs …)별로 묶어 하나씩 바뀐 줄을 보여 주고, 코드 변경이 200줄을 넘는 커밋은 「더 잘게 나눠야 해요」로 표시한다.
- push 가 거절되면 `git pull --rebase` 뒤에 다시 시도한다.  
  세 번 실패하면 이슈나 PR 에 알리고 멈춘다.

## 테스터가 하는 일

Claude 를 한 번 부른다.  
통과 여부는 Claude 의 말이 아니라 엔진이 직접 돌린 테스트 명령의 종료 코드로 정한다.

```mermaid
sequenceDiagram
    participant P as test 프로그램
    participant Git as git
    participant C as Claude
    participant G as GitHub API

    Note over P,G: 1. 준비
    P->>G: PR 의 제목, 본문, 브랜치 이름을 읽는다
    P->>Git: 대상 브랜치와 비교해 변경(diff)을 뽑는다 (fetch, diff)
    P->>G: PR 에 claude-testing 라벨을 붙인다
    P->>P: 설정에 테스트 명령과 테스트 경로가 있는지 본다

    Note over P,G: 2. 테스트 쓰기 (사람이 push 한 변경이면 건너뛴다)
    P->>C: 테스터 지시문 + diff + PR 본문
    C->>Git: 쓴 테스트를 커밋한다 (add, commit)
    C-->>P: 판정(VERDICT)과 보고
    P->>Git: 커밋되지 않은 변경이 남았으면 커밋한다 (add -A, commit)
    P->>Git: 바뀐 파일 목록을 본다 (diff --name-only)

    Note over P,G: 3. 판정
    alt 테스트 경로 밖의 파일이나 설정 파일을 고쳤다
        P->>G: PR 에 알리고 claude-halted 라벨을 붙인다
    else 문제없다
        P->>P: 테스트 명령을 돌린다 (토큰 없이)
        P->>Git: 쓴 테스트를 올린다 (push)
        P->>G: 결과를 PR 코멘트로 남긴다
        alt 통과
            P->>G: 리뷰어 워크플로를 돌려 달라고 요청한다
        else 실패, 재작업 한도 안
            P->>G: 일꾼 워크플로를 돌려 달라고 요청한다 (node=fix)
            P->>G: PR 에 claude-fixing 라벨을 붙인다
        else 실패, 재작업 한도에 닿음
            P->>G: PR 에 알리고 claude-halted 라벨을 붙인다
        end
    end
```

- 최종 판정은 둘을 합친다.  
  Claude 가 통과라고 해도 테스트 명령의 종료 코드가 0 이 아니면 실패다.
- 테스트 명령은 `CLAUDE_TEST_COMMAND` 를 `bash -c` 로 돌린다.  
  명령은 기본 브랜치의 설정에서 읽지만 PR 브랜치의 코드를 실행하므로 토큰을 빼고 돌린다.
- 재작업 횟수는 PR 에 달린 테스트 실패 코멘트 수로 센다.
- 사람이 push 한 변경이 실패하면 일꾼을 띄우지 않고 `claude-halted` 로 멈춘다.

## 리뷰어가 하는 일

Claude 를 한 번 부른다.  
읽기 도구만 주므로 파일을 고치지 못하고, git 에 쓰는 일도 없다.

```mermaid
sequenceDiagram
    participant P as review 프로그램
    participant Git as git
    participant C as Claude
    participant G as GitHub API

    Note over P,G: 1. 준비
    P->>G: PR 의 제목, 본문, 브랜치 이름을 읽는다
    P->>Git: 대상 브랜치와 비교해 변경(diff)을 뽑는다 (fetch, diff)
    P->>G: PR 에 claude-reviewing 라벨을 붙인다
    P->>P: 리뷰 규칙 문서와 판정 계약을 모은다

    Note over P,G: 2. 리뷰
    P->>C: 리뷰 지시문 + diff + PR 본문 + 리뷰 규칙 (읽기 도구만 허용)
    C-->>P: 판정(VERDICT)과 지적

    Note over P,G: 3. 판정
    P->>G: 리뷰를 PR 코멘트로 남긴다
    alt APPROVED
        P->>G: PR 에 claude-ci 라벨을 붙인다 (CI 와 병합 관문은 watch 가 본다)
    else CHANGES_REQUESTED, 재작업 한도 안
        P->>G: 일꾼 워크플로를 돌려 달라고 요청한다 (node=fix)
        P->>G: PR 에 claude-fixing 라벨을 붙인다
    else 한도에 닿음, BLOCKED, 판정 없음
        P->>G: PR 에 claude-halted 라벨을 붙인다
    end
```

- 재작업 횟수는 PR 에 달린 리뷰 코멘트 수로 센다.
- 대상 브랜치를 받지 못하면 Claude 를 부르지 않고 `claude-halted` 로 멈춘다.  
  테스터도 같다.
- 리뷰어는 머지하지 않는다.  
  통과한 PR 은 `claude-ci` 를 달고 watch 에게 넘어간다.
- 리뷰 코멘트 끝에 리뷰한 커밋을 숨겨 남긴다(`<!-- claude-review sha=… -->`).  
  병합 관문이 이 커밋과 PR 의 지금 커밋을 비교한다.

## 지켜보기 (watch)

watch 는 착수 워크플로가 돌 때마다 함께 돈다.  
Claude 를 부르지 않고 GitHub API 만 쓴다.  
설명은 [watch/README.md](../watch/README.md) 에 있다.

- **사용량 한도**: 일꾼, 테스터, 리뷰어가 Claude 사용량 한도에 걸리면 멈춘 곳에 `⏸` 코멘트(리셋 시각과 실행 번호)와 `claude-limit` 라벨을 남기고 조용히 끝난다.  
  watch 가 리셋 시각이 지나면 그 실행을 그대로 다시 돌린다.  
  `claude-limit` 이 붙은 것이 있는 동안 착수는 새 이슈를 넘기지 않는다.
- **CI**: `claude-ci` 가 붙은 PR 의 지금 커밋에서 CI 검사(엔진 워크플로 제외)를 본다.  
  실패하면 실패 로그 끝을 붙여 `## 🛠 CI 실패` 코멘트를 남기고 일꾼 수정 노드를 띄운다(`CLAUDE_CI_FIX_MAX`, 기본 2번).  
  돌고 있으면 다음 확인까지 기다리고, 통과하거나 CI 가 없으면 병합 관문을 본다.
- **병합 관문**: 항목을 모두 지났는지 `## 🚦 병합 관문` 코멘트로 남기고 `claude-passed` 를 붙인다.  
  `CLAUDE_AUTO_MERGE: "on"` 이면 관문을 모두 지난 PR 을 리뷰한 커밋 그대로 머지한다.

## 착수와 정리

착수(dispatch)와 정리(cleanup)는 git 도 Claude 도 부르지 않는다.  
GitHub API 만 쓴다.

```mermaid
sequenceDiagram
    participant D as dispatch 프로그램
    participant G as GitHub API

    D->>G: claude 라벨이 붙은 열린 이슈를 읽는다
    alt 완료 기준이 없다
        D->>G: 완료 기준을 묻는 코멘트를 남긴다
    else 다른 이슈를 작업 중이거나 사용량 한도로 멈춘 실행이 있다
        Note over D: 다음 실행까지 기다린다
    else 착수한다
        D->>G: 일꾼 워크플로를 돌려 달라고 요청한다
        D->>G: 이슈에 claude-sent, claude-working 라벨을 붙인다
        D->>G: 착수했다는 코멘트를 남긴다
    end
```

## 한 번에 한 이슈만 작업한다

이슈가 여러 개여도 번호가 작은 것부터 하나씩 한다.  
일꾼이 PR 을 올리면 다음 이슈를 시작한다.

```mermaid
sequenceDiagram
    participant D as dispatch
    participant W as work
    participant T as test
    participant R as review

    D->>W: 이슈 1 을 맡긴다
    Note over D: 이슈 2 는 기다린다
    W->>T: 이슈 1 의 PR 을 올린다
    D->>W: 이슈 2 를 맡긴다
    T->>R: 이슈 1 의 PR 이 테스트를 통과했다
    R-->>W: 이슈 1 의 PR 을 고쳐 달라고 한다
```

- 다음 이슈는 앞 이슈의 PR 이 **올라오면** 시작한다.  
  머지를 기다리지 않는다.
- 그래서 두 이슈가 같은 파일을 고치면 PR 이 충돌할 수 있다.  
  그런 이슈는 앞 PR 을 머지한 뒤에 라벨을 붙인다.
- 테스트 실패와 리뷰 지적을 고치는 일은 다음 이슈 작업과 동시에 돌 수 있다.

## 이슈 라벨 세 개

| 라벨             | 누가 붙이나 | 뜻                                             |
|------------------|-------------|------------------------------------------------|
| `claude`         | 사람        | 이 이슈를 Claude 에게 맡긴다                   |
| `claude-sent`    | 착수        | 이미 본 이슈다. 사람이 코멘트를 달면 다시 본다 |
| `claude-working` | 착수        | 지금 작업 중이다. 일꾼이 끝나면 뗀다           |

일꾼이 죽어 `claude-working` 이 남으면 2시간 뒤에 작업 중으로 보지 않는다.  
사람이 미리 만들 라벨은 `claude` 하나다.  
나머지는 엔진이 처음 붙일 때 GitHub 이 만든다.

## PR 단계 라벨 여섯 개

PR 이 지금 어느 단계에 있는지 라벨 하나로 보인다.  
각 역할이 시작하거나 끝낼 때 바꾸고, PR 에는 늘 하나만 남는다.  
저장소에 없는 라벨은 처음 붙일 때 GitHub 이 만든다.

| 라벨               | 누가 붙이나                 | 뜻                                                        |
|--------------------|-----------------------------|-----------------------------------------------------------|
| `claude-testing`   | 테스터                      | 테스터가 돌고 있다                                        |
| `claude-reviewing` | 리뷰어                      | 리뷰어가 돌고 있다                                        |
| `claude-fixing`    | 테스터, 리뷰어, watch       | 일꾼에게 재작업을 맡겼다                                  |
| `claude-ci`        | 리뷰어                      | 리뷰를 통과했다. watch 가 CI 와 병합 관문을 본다          |
| `claude-passed`    | watch                       | CI 와 관문까지 봤다. 머지는 관문 결과를 보고 사람이 한다  |
| `claude-halted`    | 일꾼, 테스터, 리뷰어, watch | 자동 진행이 멈췄다. 사람이 PR 의 마지막 코멘트를 확인한다 |

`claude-limit` 은 단계 라벨과 따로 이슈나 PR 에 붙는다.  
일꾼, 테스터, 리뷰어가 Claude 사용량 한도에 걸리면 붙이고, 리셋 시각이 지나 watch 가 그 실행을 다시 돌리면 뗀다.  
사람은 기다리면 된다.  
라벨마다 사람이 할 일은 대시보드 「동작 방식」의 라벨 사전에 있다.

`claude-halted` 가 붙는 경우는 아래와 같다.  
이유는 같은 때에 PR 코멘트로 남는다.

- 재작업이 한도(`CLAUDE_MAX_ROUNDS`)에 닿았다.  
  CI 고치기가 한도(`CLAUDE_CI_FIX_MAX`)에 닿았다.
- 병합 관문을 지났지만 GitHub 이 머지를 거절했다.
- 다음 역할을 띄우지 못했거나, 사용량 한도로 멈춘 실행을 다시 돌리지 못했다.
- PR 의 코멘트를 읽지 못해 몇 번 고쳤는지 알 수 없다.
- 대상 브랜치를 받지 못했거나, 일꾼의 커밋이나 테스터가 쓴 테스트를 올리지 못했다.
- 판정을 읽지 못했거나, 리뷰어가 근거 부족(`BLOCKED`)으로 판정했다.
- 테스트 명령(`CLAUDE_TEST_COMMAND`)이 설정에 없다.
- 사람이 push 한 변경이 테스트 명령을 통과하지 못했다.
- 테스트 경로(`CLAUDE_TEST_PATHS`)가 설정에 없다.
- 일꾼이 테스트 파일을 고쳤거나 테스터가 테스트 경로 밖의 파일을 고쳤다.
- 역할이 시간 제한에 걸리는 등 끝까지 가지 못했다.

멈춘 PR 만 보려면 PR 목록에서 `label:claude-halted` 로 거른다.

## 그 밖에 진행을 보는 곳

| 보고 싶은 것               | 보는 곳                                                                   |
|----------------------------|---------------------------------------------------------------------------|
| 어느 실행이 어느 PR 것인가 | Actions 목록의 실행 이름 (`claude-test PR #17`, `claude-work fix pr #17`) |
| 몇 번째 시도인가           | 테스트 실패 코멘트와 리뷰 코멘트 제목의 `(2/3)`                           |
| 한 실행의 판정             | 그 실행 페이지의 요약(Summary)                                            |
| 역할마다 한 일의 전체 로그 | 대시보드, 또는 작업 저장소의 `claude-logs` 브랜치 (아래 「실행 로그」)    |

## 실행 로그

여덟 역할(dispatch, watch, cleanup, work, test, review, eval, workspace)은 실행이 끝날 때마다 로그를 작업 저장소의 `claude-logs` 브랜치에 남긴다.  
성공, 실패, 취소 모두 남긴다.

- `logs/<역할>/<실행 번호>-<시도>.log`: 역할 프로그램의 출력 전체.  
  첫 줄은 역할, 대상 이슈나 PR, 결과, 시작과 끝 시각이다.  
  `# claude-log role= run= attempt= target= issue= status= started= finished=` 꼴이고, `issue` 는 이 실행이 다룬 이슈 번호다.  
  PR 로 도는 테스터와 리뷰어는 PR 의 head 브랜치(`claude/issue-<번호>`)에서 읽고, 알 수 없거나 포크의 브랜치면 이 칸을 뺀다.  
  역할이 출력 끝에 `한 일: <문장>` 줄을 찍었으면 맨 끝에 ` did=<문장>` 칸이 붙는다.  
  문장에 빈칸이 있어 늘 마지막 칸이다.  
  대시보드의 로그 목록이 이 문장을 「한 일」 칸에 보여 준다.
- `logs/<역할>/<실행 번호>-<시도>.jsonl`: Claude 를 돌린 역할만.  
  Claude 의 stream-json 출력이다.  
  일꾼처럼 한 잡에서 Claude 를 여러 번 돌리면(계획, 구현) 모든 실행을 차례로 이어 담는다.
- 브랜치가 없으면 첫 로그를 남길 때 작업 코드와 섞이지 않는 빈 브랜치로 만든다.
- 5MB 를 넘는 로그는 뒤의 5MB 만 남기고 잘린 첫 줄은 버린다.  
  잘랐다는 메모는 `.log` 헤더 바로 뒤에만 적는다.
- 올리기 전에 토큰, API 키, 비밀번호 같은 비밀 값을 `***` 로 가린다(`shared/scrub-secrets.js`). 이름에 TOKEN, KEY, SECRET, PASSWORD, PAT, CREDENTIAL 이 든 환경변수의 값(JSON 안에 이스케이프된 모양 포함), `CLAUDE_MCP_ENV` 의 값, GitHub 토큰과 Anthropic 키 모양, `Authorization` 의 Bearer, token, basic 값이 대상이다.
- 공개 저장소면 Actions 로그처럼 이 로그도 누구나 볼 수 있다.
- 아직 지우는 기능은 없다.  
  쌓인 로그는 브랜치를 지우거나 파일을 지워 정리한다.
- 로그를 남기려면 역할 잡에 `contents: write` 권한이 있어야 한다.  
  템플릿은 모든 역할에 이 권한을 준다.  
  남기지 못해도 잡은 실패하지 않는다.  
  저장 단계는 2분이 지나면 끊고, 실패해도 잡의 결과를 바꾸지 않는다.
