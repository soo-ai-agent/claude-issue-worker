# 구조

엔진을 고치는 사람이 읽는 문서다.  
엔진을 쓰기만 한다면 [동작 흐름](flow.md)과 [켜기](setup.md)로 충분하다.

## 폴더

| 폴더                                                           | 내용                                               |
|----------------------------------------------------------------|----------------------------------------------------|
| `dispatch/`, `work/`, `test/`, `review/`, `cleanup/`, `watch/` | 역할 하나의 프로그램과 README                      |
| `workspace/`                                                   | 대시보드의 새 이슈 대화를 하는 프로그램            |
| `eval/`                                                        | 스킬을 평가 사례로 채점하는 프로그램               |
| `status/`                                                      | 대시보드 화면(React, Vite 로 빌드한다)             |
| `shared/`                                                      | 역할 프로그램이 함께 쓰는 셸 함수와 작은 프로그램  |
| `tests/`                                                       | 역할 프로그램을 끝까지 돌려 보는 검사              |
| `.github/workflows/`                                           | 역할을 GitHub Actions 에서 돌리는 워크플로 아홉 개 |
| `template/`                                                    | 작업 저장소에 복사할 파일                          |
| `docs/`                                                        | 문서                                               |

역할 폴더끼리는 서로의 파일을 읽지 않는다.  
함께 쓰는 것은 `shared/` 에만 둔다.

## shared 의 파일

역할 프로그램은 `shared/lib.sh` 하나만 불러온다.  
`lib.sh` 가 같은 폴더의 아래 셸 파일을 모두 불러온다.  
일꾼은 `/tmp/agent-run/shared` 의 사본에서, 나머지는 엔진 폴더에서 돈다.

| 셸 파일              | 하는 일                                                                                      |
|----------------------|----------------------------------------------------------------------------------------------|
| `run-log.sh`         | 실행 로그의 단계 머리줄, 「한 일」 문장, GitHub 실행 화면의 요약을 남긴다                    |
| `github.sh`          | GitHub 에 요청을 보낸다(코멘트, 단계 라벨, 계약 문서 받기)                                   |
| `stop.sh`            | 일을 더 할 수 없을 때 사람에게 알리고 멈춘다                                                 |
| `settings.sh`        | 환경변수와 설정 파일(`.github/claude.yml`)을 읽고, 비밀 값이 Claude 에만 닿게 한다           |
| `skills.sh`          | 공유 스킬을 받고, 역할의 스킬을 한 파일로 잇는다                                             |
| `changed-files.sh`   | 커밋이 고친 파일을 테스트 파일, 설정 파일, 그 밖의 파일로 가른다                             |
| `pull-request.sh`    | PR 의 요청, 바뀐 부분(diff), 영향 범위를 모아 테스터와 리뷰어의 Claude 에게 줄 자료를 만든다 |
| `activity.sh`        | Claude 가 받은 지시문과 지금 하는 일을 코멘트로 보여 준다                                    |
| `request-options.sh` | 이번 요청에서만 고른 모델, 노력, 스킬을 글의 끝 줄에서 읽는다                                |
| `run-claude.sh`      | Claude 를 돌린다(넘기는 설정, 쓸 수 있는 도구, 사용량 한도)                                  |
| `verdict.sh`         | Claude 의 보고에서 판정, 까닭, 사람에게 할 부탁을 꺼낸다                                     |

아래 파일은 쓰는 역할만 `lib.sh` 다음에 따로 불러온다.

| 셸 파일          | 하는 일                                                                             |
|------------------|-------------------------------------------------------------------------------------|
| `next-role.sh`   | 다음 역할을 띄운다(워크플로 파일 이름, 코멘트 제목, 재작업 횟수와 상한도 여기 있다) |
| `fill-prompt.sh` | 지시문 파일(`.md`)의 `{{이름}}` 자리에 값을 채운다                                  |

워크플로가 역할이 끝난 뒤 따로 돌리는 프로그램이다.

| 프로그램         | 하는 일                                                             |
|------------------|---------------------------------------------------------------------|
| `notify-failure` | 일꾼, 테스터, 리뷰어가 실패하거나 취소되면 이슈나 PR 에 알린다      |
| `save-run-log`   | 역할 하나의 실행 로그를 작업 저장소의 `claude-logs` 브랜치에 남긴다 |

셸 함수가 부르는 작은 프로그램이다.  
이름이 하는 일이다.

| 프로그램                                                                                                  | 부르는 곳         |
|-----------------------------------------------------------------------------------------------------------|-------------------|
| `read-settings.py`                                                                                        | `settings.sh`     |
| `print-comment-json.js`                                                                                   | `github.sh`       |
| `read-pull-request.js`                                                                                    | `pull-request.sh` |
| `print-test-command-tools.js`, `print-mcp-tools.js`                                                       | `run-claude.sh`   |
| `read-report-line.js`                                                                                     | `verdict.sh`      |
| `print-workflow-request.js`, `add-comments-page.js`, `count-comments.js`, `print-earlier-fix-requests.js` | `next-role.sh`    |
| `print-failed-steps.js`                                                                                   | `notify-failure`  |
| `read-issue-number.js`, `print-did-field.js`                                                              | `save-run-log`    |

여러 곳에서 쓰는 프로그램이다.

| 프로그램           | 하는 일                                                                                           |
|--------------------|---------------------------------------------------------------------------------------------------|
| `claude-log.js`    | Claude 의 실행 기록을 한 일 한 줄씩으로 줄인다                                                    |
| `claude-result.js` | Claude 의 실행 기록에서 마지막 결과 보고를 꺼낸다                                                 |
| `claude-limit.js`  | Claude 의 실행 기록에서 사용량 한도와 리셋 시각을 읽는다                                          |
| `claude-events.js` | 위 세 프로그램이 함께 쓰는, 실행 기록을 줄마다 읽는 함수                                          |
| `diff-report.js`   | 일꾼의 결과 보고 뒤에 붙일 「바뀐 코드」 절을 커밋에서 뽑는다(커밋 읽기는 `diff-report/` 에 있다) |
| `impact.js`        | 바뀐 파일을 import 하는 파일을 센다(JS/TS)                                                        |
| `scrub-secrets.js` | 브랜치나 코멘트에 올릴 글에서 비밀 값을 가린다                                                    |
| `github.py`        | 착수, 정리, watch(파이썬)가 GitHub 에 요청을 보낸다                                               |
| `issues.py`        | 착수, 정리, watch 가 이슈에서 읽어도 되는 글을 고르고, 이슈에 남은 일이 있는지 본다               |

- `impact.js` 는 대상 저장소의 코드를 실행하지 않는다.  
  계산은 단계마다 `impact/` 의 파일 하나로 나뉘어 있다.
- 일꾼, 테스터, 리뷰어 다음의 순서는 `shared/next-role.sh` 에서 고친다.  
  착수와 watch 도 역할을 띄우므로 순서를 바꾸기 전에 [동작 흐름](flow.md)의 「누가 누구를 띄우나」 표를 본다.
- 테스트와 리뷰 코멘트의 제목도 `shared/next-role.sh` 에 있다.  
  대시보드가 이 제목으로 코멘트를 가리므로 제목을 바꾸면 대시보드(`status/src`)도 함께 고친다.

GitHub 은 다른 저장소가 부르는 워크플로를 저장소 맨 위 `.github/workflows/` 에서만 찾는다.  
그래서 워크플로는 역할 폴더가 아니라 맨 위에 모여 있다.

## 역할끼리 이어지는 방법

역할은 서로를 함수로 부르지 않는다.  
작업 저장소의 워크플로를 GitHub API 로 띄운다.

```mermaid
flowchart LR
    subgraph task [작업 저장소]
        d[claude-dispatch.yml]
        w[claude-work.yml]
        t[claude-test.yml]
        r[claude-review.yml]
        s[.github/claude.yml<br>설정]
    end
    subgraph engine [엔진 저장소]
        ed[dispatch/, cleanup/, watch/]
        ew[work/]
        et[test/]
        er[review/]
    end
    cron([이슈 이벤트, 10분마다]) --> d
    d -->|"uses:"| ed
    w -->|"uses:"| ew
    t -->|"uses:"| et
    r -->|"uses:"| er
    ed -->|"띄운다"| w
    ew -->|"테스터가 있으면 띄운다"| t
    ew -->|"테스터가 없으면 띄운다"| r
    et -->|"통과하면 띄운다"| r
    et -->|"실패하면 띄운다"| w
    er -->|"고칠 점이 있으면 띄운다"| w
    w & t & r -->|"끝나면 띄운다"| d
    ew -.->|"읽는다"| s
    et -.->|"읽는다"| s
    er -.->|"읽는다"| s
```

- 작업 저장소의 워크플로는 `uses:` 한 줄로 엔진을 부른다.  
  언제 돌지와 권한만 정한다.
- 엔진의 워크플로는 엔진 저장소를 `/tmp/engine` 에 받아, 작업 저장소의 맨 위 폴더에서 프로그램을 실행한다.
- 워크플로 파일 이름(`claude-work.yml`, `claude-test.yml`, `claude-review.yml`)은 바꾸지 않는다.  
  역할이 이 이름으로 서로를 띄운다.

## 누구의 글을 읽는가

공개 저장소는 누구나 이슈와 코멘트를 쓸 수 있다.  
엔진은 **저장소 쓰기 권한이 있는 사람이 마지막으로 쓴 글**만 지시로 삼는다.

- 이 판단은 `shared/issues.py` 한 곳에만 있다.  
  착수가 일을 맡길 때, 정리와 watch 가 이슈에 남은 일이 있는지 볼 때 함께 쓴다.
- 일꾼은 이슈를 직접 읽지 않고 착수가 넘긴 글만 본다.
- 재작업하는 일꾼은 PR 에서 앞선 수정 요청(리뷰, 테스트 실패, CI 실패) 코멘트도 읽는다.  
  엔진 계정이 남긴 코멘트만 읽는다.
- 테스터와 리뷰어는 PR 코멘트를 지시로 읽지 않는다.  
  포크에서 온 PR 은 테스트하지도 리뷰하지도 않는다.

규칙 전체는 [dispatch](../dispatch/README.md)의 「읽는 글」에 있다.

## 검사

```bash
cd dispatch && python3 -m unittest discover -s tests
cd cleanup && python3 -m unittest discover -s tests
cd watch && python3 -m unittest discover -s tests
cd test && python3 -m unittest discover -s tests
python3 -m unittest discover -s tests # 역할 프로그램을 가짜 GitHub API 와 가짜 Claude 로 돌린다
npm install --prefix /tmp --no-save --no-package-lock --ignore-scripts --no-audit --no-fund typescript@5.9.3
node --test shared/*.test.js          # 영향 범위 계산은 위에서 받은 typescript 가 있어야 돈다
node --test eval/*.test.js
```

검사는 네트워크 없이 돈다.  
`npm install` 만 네트워크를 쓴다.

- `test/tests` 는 최종 판정만 본다.  
  일꾼, 테스터, 리뷰어, 새 이슈 대화, Eval 이 처음부터 끝까지 하는 일은 `tests/` 가 본다.
- `tests/` 는 `/tmp` 의 정해진 파일을 쓰므로 한 번에 하나만 돌린다.
