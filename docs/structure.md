# 구조

엔진을 고치는 사람이 읽는 문서다.  
엔진을 쓰기만 한다면 [동작 흐름](flow.md)과 [켜기](setup.md)로 충분하다.

## 폴더

맨 위 폴더는 모듈과 나머지로 나뉜다.

![사람이 일을 맡기면 착수, 일꾼, 테스터, 리뷰어, 지켜보기가 차례로 일하고 사람이 합친다. 정리, 새 이슈 대화, Eval 은 옆에서 돕는다](modules.svg)

| 모듈         | 이름         | 하는 일                                             |
|--------------|--------------|-----------------------------------------------------|
| `dispatch/`  | 착수         | 새 이슈를 확인해 일꾼에게 맡긴다                    |
| `work/`      | 일꾼         | 코드를 고치고 PR 을 올린다                          |
| `test/`      | 테스터       | 일꾼이 올린 PR 을 테스트한다                        |
| `review/`    | 리뷰어       | 코드를 읽고 통과나 수정 요청을 정한다               |
| `watch/`     | 지켜보기     | 자동 검사를 지켜보고, 켜 두면 병합한다              |
| `cleanup/`   | 정리         | 끝난 이슈, PR, 브랜치를 정리한다                    |
| `workspace/` | 새 이슈 대화 | 대시보드에서 대화하며 이슈 초안을 쓴다              |
| `eval/`      | Eval         | 스킬이 잘 지켜지는지 점수를 매긴다                  |
| `shared/`    | 공용 코드    | 위 여덟 모듈이 함께 쓰는 코드(혼자서는 돌지 않는다) |

| 모듈이 아닌 폴더     | 내용                                                                                    |
|----------------------|-----------------------------------------------------------------------------------------|
| `status/`            | 대시보드 화면(React, Vite 로 빌드한다)                                                  |
| `.github/workflows/` | 모듈을 GitHub Actions 에서 돌리는 워크플로 여덟 개와 대시보드를 올리는 `status.yml`     |
| `.claude/`           | 이 저장소를 고칠 때 Claude 가 따르는 스킬(서브모듈 `.claude/agent-skills` 로 가는 링크) |
| `docs/`              | 문서와 대시보드 화면 캡처(`docs/e2e-screenshots/`, 가짜 데이터로 찍는다)                |

모듈 안에는 아래 폴더가 있다.

| 모듈 안의 폴더 | 내용                      | 있는 모듈                         |
|----------------|---------------------------|-----------------------------------|
| `tests/`       | 그 모듈의 검사            | 모두                              |
| `template/`    | 작업 저장소에 복사할 파일 | `watch/` 와 `cleanup/` 을 뺀 모두 |

역할 폴더끼리는 서로의 파일을 읽지 않는다.  
함께 쓰는 것은 `shared/` 에만 둔다.

## shared 의 파일

셸로 쓴 역할(일꾼, 테스터, 리뷰어, 새 이슈 대화, Eval)은 `shared/lib.sh` 를 불러온다.  
`lib.sh` 가 같은 폴더의 아래 셸 파일을 모두 불러온다.  
일꾼은 `/tmp/agent-run/shared` 의 사본에서, 나머지는 엔진 폴더에서 돈다.  
파이썬으로 쓴 착수, 정리, 지켜보기는 `shared/github.py` 와 `shared/issues.py` 를 불러온다.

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
| `issue-choices.sh`   | 이슈 글이나 PR 본문에서 종류와 분야를 읽어 지킬 것과 스킬을 찾는다                           |
| `run-claude.sh`      | Claude 를 돌린다(넘기는 설정, 쓸 수 있는 도구, 사용량 한도)                                  |
| `verdict.sh`         | Claude 의 보고에서 판정, 까닭, 사람에게 할 부탁을 꺼낸다                                     |

아래 파일은 쓰는 역할만 `lib.sh` 다음에 따로 불러온다.

| 셸 파일          | 하는 일                                                                             |
|------------------|-------------------------------------------------------------------------------------|
| `next-role.sh`   | 다음 역할을 띄운다(워크플로 파일 이름, 코멘트 제목, 재작업 횟수와 상한도 여기 있다) |
| `fill-prompt.sh` | 지시문 파일(`.md`)의 `{{이름}}` 자리에 값을 채운다                                  |

워크플로의 단계가 하나씩 부르는 프로그램이다.

| 프로그램         | 하는 일                                                             |
|------------------|---------------------------------------------------------------------|
| `install-tools`  | 역할이 쓰는 도구를 설치한다(`yaml`, `claude`, `typescript`)         |
| `run-role`       | 역할 프로그램을 돌리고, 시작 시각과 출력을 파일에 남긴다            |
| `notify-failure` | 일꾼, 테스터, 리뷰어가 실패하거나 취소되면 이슈나 PR 에 알린다      |
| `save-run-log`   | 역할 하나의 실행 로그를 작업 저장소의 `claude-logs` 브랜치에 남긴다 |

셸 함수가 부르는 작은 프로그램이다.  
이름이 하는 일이다.

| 프로그램                                                                             | 부르는 곳          |
|--------------------------------------------------------------------------------------|--------------------|
| `read-settings.py`                                                                   | `settings.sh`      |
| `issue-choices.ts`(기본 목록은 `issue-kinds.txt`, `issue-areas.txt`)                 | `issue-choices.sh` |
| `read-pull-request.ts`                                                               | `pull-request.sh`  |
| `print-test-command-tools.ts`                                                        | `run-claude.sh`    |
| `read-report-line.ts`                                                                | `verdict.sh`       |
| `print-workflow-request.ts`, `add-comments-page.ts`, `print-earlier-fix-requests.ts` | `next-role.sh`     |
| `read-issue-number.ts`, `print-did-field.ts`                                         | `save-run-log`     |

Claude 의 실행 기록, 바뀐 코드, GitHub 을 다루는 프로그램이다.

| 프로그램           | 하는 일                                                                                           |
|--------------------|---------------------------------------------------------------------------------------------------|
| `claude-log.ts`    | Claude 의 실행 기록을 한 일 한 줄씩으로 줄인다                                                    |
| `claude-result.ts` | Claude 의 실행 기록에서 마지막 결과 보고를 꺼낸다                                                 |
| `claude-limit.ts`  | Claude 의 실행 기록에서 사용량 한도와 리셋 시각을 읽는다                                          |
| `claude-events.ts` | 위 세 프로그램이 함께 쓰는, 실행 기록을 줄마다 읽는 함수                                          |
| `diff-report.ts`   | 일꾼의 결과 보고 뒤에 붙일 「바뀐 코드」 절을 커밋에서 뽑는다(커밋 읽기는 `diff-report/` 에 있다) |
| `impact.ts`        | 바뀐 파일을 import 하는 파일을 센다(JS/TS)                                                        |
| `scrub-secrets.ts` | 브랜치나 코멘트에 올릴 글에서 비밀 값을 가린다                                                    |
| `github.py`        | 착수, 정리, watch(파이썬)가 GitHub 에 요청을 보낸다                                               |
| `issues.py`        | 착수, 정리, watch 가 이슈에서 읽어도 되는 글을 고르고, 이슈에 남은 일이 있는지 본다               |

- `impact.ts` 는 대상 저장소의 코드를 실행하지 않는다.  
  계산은 단계마다 `impact/` 의 파일 하나로 나뉘어 있다.
- 일꾼 다음의 순서와 다시 고치기는 `shared/next-role.sh` 에서 고친다.  
  테스트를 통과한 다음은 `test/test`, 리뷰를 통과한 다음은 `review/review` 에 있다.  
  착수와 지켜보기도 역할을 띄우므로 순서를 바꾸기 전에 [동작 흐름](flow.md)의 「누가 누구를 띄우나」 표를 본다.
- 테스트와 리뷰 코멘트의 제목도 `shared/next-role.sh` 에 있다.  
  대시보드가 이 제목으로 코멘트를 가리므로 제목을 바꾸면 대시보드(`status/src`)도 함께 고친다.

GitHub 은 다른 저장소가 부르는 워크플로를 저장소 맨 위 `.github/workflows/` 에서만 찾는다.  
그래서 워크플로는 역할 폴더가 아니라 맨 위에 모여 있다.

## 작업 저장소와 엔진이 이어지는 방법

```mermaid
flowchart LR
    task[작업 저장소<br>언제 돌지 정한다] -->|부른다| engine[엔진 저장소<br>할 일을 한다]
    engine -->|코드, 코멘트, 라벨을 남긴다| task
```

- 작업 저장소의 워크플로는 `uses:` 한 줄로 엔진을 부른다.  
  언제 돌지와 권한만 정한다.
- 엔진의 워크플로는 엔진 저장소를 `/tmp/engine` 에 받아 프로그램을 실행한다.  
  시작하는 순서는 [동작 흐름](flow.md)의 「실행 하나가 시작될 때」에 있다.
- 작업 저장소의 워크플로 파일 이름(`claude-*.yml`)은 바꾸지 않는다.  
  역할과 대시보드가 이 이름으로 워크플로를 띄운다.  
  `claude-eval.yml` 만 설정 `CLAUDE_EVAL_WORKFLOW` 로 바꿀 수 있다.
- 설정 파일(`.github/claude.yml`)은 작업 저장소에 있고, 착수와 정리를 뺀 역할이 읽는다.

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
for folder in dispatch work test review watch cleanup workspace eval shared; do
  (cd "$folder" && python3 -m unittest discover -s tests)
done
npm install --prefix /tmp --no-save --no-package-lock --ignore-scripts --no-audit --no-fund typescript@5.9.3
NODE_PATH=/tmp/node_modules node --test shared/*.test.ts # 영향 범위 계산은 위에서 받은 typescript 가 있어야 돈다
node --test eval/*.test.ts
npm ci --prefix status && status/node_modules/.bin/tsc -p . # 엔진 TypeScript 의 자료형을 본다
npm test --prefix status # 대시보드 검사
```

검사는 네트워크 없이 돈다.  
`npm` 명령만 네트워크를 쓴다.

Node 22 는 TypeScript 파일을 빌드 없이 바로 돌린다.  
돌릴 때는 자료형을 보지 않으므로 고친 뒤에는 `tsc` 를 돌린다.

- 역할의 검사는 그 역할 폴더의 `tests/` 에 둔다.
- 일꾼, 테스터, 리뷰어, 새 이슈 대화, Eval 은 프로그램을 처음부터 끝까지 돌려 본다.  
  이때 쓰는 가짜 GitHub 과 가짜 Claude 는 `shared/tests` 의 `role_case.py` 와 `bin/` 에 있다.
- 작업 저장소에 복사할 파일의 검사는 `template/` 이 아니라 그 모듈의 `tests/` 에 둔다.  
  `template/` 의 파일은 모두 작업 저장소로 복사된다.
- 검사는 `/tmp` 의 정해진 파일을 쓰므로 한 번에 하나만 돌린다.
