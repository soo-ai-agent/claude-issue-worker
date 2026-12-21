# 구조

엔진을 고치는 사람이 읽는 문서다. 엔진을 쓰기만 한다면 [동작 흐름](flow.md)과 [켜기](setup.md)로 충분하다.

## 폴더

| 폴더                                                           | 내용                                                |
|----------------------------------------------------------------|-----------------------------------------------------|
| `dispatch/`, `work/`, `test/`, `review/`, `cleanup/`, `watch/` | 역할 하나의 프로그램과 README                       |
| `status/`                                                      | 대시보드 화면(React, Vite 로 빌드한다)               |
| `shared/`                                                      | 일꾼, 테스터, 리뷰어가 함께 쓰는 셸 함수            |
| `tests/`                                                       | 세 역할을 끝까지 돌려 보는 검사                     |
| `.github/workflows/`                                           | 역할을 GitHub Actions 에서 돌리는 워크플로 일곱 개  |
| `template/`                                                    | 작업 저장소에 복사할 파일                           |
| `docs/`                                                        | 문서                                                |

역할 폴더끼리는 서로의 파일을 읽지 않는다. 함께 쓰는 것은 `shared/` 에만 둔다.

| 파일                             | 내용                                                                       |
|----------------------------------|----------------------------------------------------------------------------|
| `shared/lib.sh`                  | 설정 읽기, GitHub API 호출, Claude 인자 조립, 단계 라벨, 멈춤 알림         |
| `shared/next-role.sh`            | 다음 역할을 띄우는 순서, 워크플로 파일 이름, 코멘트 제목, 재작업 한도 처리 |
| `shared/claude-limit.js`         | Claude 실행 기록에서 사용량 한도와 리셋 시각을 읽는다                      |
| `shared/impact.js`               | 바뀐 파일을 import 하는 파일을 센다(JS/TS). 대상 저장소의 코드는 실행하지 않는다 |

역할의 순서를 바꾸거나 코멘트 제목을 바꿀 때는 `shared/next-role.sh` 만 고친다.

GitHub 은 다른 저장소가 부르는 워크플로를 저장소 맨 위 `.github/workflows/` 에서만 찾는다.
그래서 워크플로는 역할 폴더가 아니라 맨 위에 모여 있다.

## 역할끼리 이어지는 방법

역할은 서로를 함수로 부르지 않는다. 작업 저장소의 워크플로를 GitHub API 로 띄운다.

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
        ed[dispatch/ 와 cleanup/]
        ew[work/]
        et[test/]
        er[review/]
    end
    cron([이슈 이벤트, 역할이 끝난 이벤트]) --> d
    d -->|"uses:"| ed
    w -->|"uses:"| ew
    t -->|"uses:"| et
    r -->|"uses:"| er
    ed -->|"띄운다"| w
    ew -->|"띄운다"| t
    et -->|"통과하면 띄운다"| r
    et -->|"실패하면 띄운다"| w
    er -->|"띄운다"| w
    ew -.->|"읽는다"| s
    et -.->|"읽는다"| s
    er -.->|"읽는다"| s
```

- 작업 저장소의 워크플로는 `uses:` 한 줄로 엔진을 부른다. 언제 돌지와 권한만 정한다.
- 엔진의 워크플로는 엔진 저장소를 `/tmp/engine` 에 받아, 작업 저장소의 맨 위 폴더에서 프로그램을 실행한다.
- 워크플로 파일 이름(`claude-work.yml`, `claude-test.yml`, `claude-review.yml`)은 바꾸지 않는다. 역할이 이 이름으로 서로를 띄운다.

## 누구의 글을 읽는가

공개 저장소는 누구나 이슈와 코멘트를 쓸 수 있다.
엔진은 **저장소 쓰기 권한이 있는 사람이 마지막으로 쓴 글**만 지시로 삼는다.

- 이 판단은 착수 한 곳에만 있다. 일꾼은 이슈를 직접 읽지 않고 착수가 넘긴 글만 본다.
- 테스터와 리뷰어는 PR 코멘트를 지시로 읽지 않는다. 포크에서 온 PR 은 테스트하지도 리뷰하지도 않는다.

규칙 전체는 [dispatch](../dispatch/README.md)의 「읽는 글」에 있다.

## 검사

```bash
cd dispatch && python3 -m unittest discover -s tests
cd cleanup && python3 -m unittest discover -s tests
cd watch && python3 -m unittest discover -s tests
cd test && python3 -m unittest discover -s tests
python3 -m unittest discover -s tests # 일꾼, 테스터, 리뷰어를 가짜 GitHub API 와 가짜 Claude 로 돌린다
npm install --prefix /tmp --no-save --no-package-lock --ignore-scripts --no-audit --no-fund typescript@5.9.3
node --test shared/*.test.js          # 영향 범위 계산은 위에서 받은 typescript 가 있어야 돈다
```

세 검사는 네트워크 없이 돈다. `test` 는 최종 판정만 검사한다. `work` 와 `review` 는 자동 검사가 없다.
