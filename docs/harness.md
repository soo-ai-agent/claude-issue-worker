# 하네스

Claude 가 작업 저장소에서 안전하고 싸게 일하도록 둘러싸는 장치(하네스)를 이 엔진에서 어떻게 쓰는지 정리한 문서다.  
기법 일곱 개가 각각 어느 파일과 설정에 대응하는지, 언제 무엇을 고르는지를 다룬다.

## 한눈에 보기

| 기법                          | 이 저장소에서                                                                                    | 켜는 법                                        |
|-------------------------------|--------------------------------------------------------------------------------------------------|------------------------------------------------|
| 프로덕션 규모의 `CLAUDE.md`   | [shared/template/CLAUDE.md](../shared/template/CLAUDE.md)                                        | 복사하고 `<채우기>` 를 고친다                  |
| 늘 되돌릴 수 있는 안전망 훅   | [settings.json](../shared/template/.claude/settings.json)과 `hooks/`(`shared/template/.claude/`) | 복사한다                                       |
| 토큰을 줄이는 `/compact` 전략 | `SessionStart`(`compact`) 훅 `after-compact.sh`                                                  | 훅과 함께 켜진다                               |
| 프로젝트마다 고르는 TDD, SDD  | 일꾼 프롬프트                                                                                    | `.github/claude.yml` 의 `CLAUDE_DEV_MODE`      |
| AI 코드 리뷰                  | 리뷰어 역할, `code-reviewer` 스킬, Eval                                                          | `claude-review.yml`, `claude-eval.yml` 을 복사 |
| 코드베이스 두 번째 뇌         | `brain/Main.md` 와 개발일지, ADR                                                                 | `brain/Main.md` 가 있으면 일꾼이 읽고 쓴다     |
| 코드 영향 범위                | `shared/impact.ts` 가 바뀐 파일을 import 하는 파일을 센다                                        | JS/TS 저장소면 켜진다(설정은 없다)             |

## CLAUDE.md

Claude Code 는 저장소 맨 위의 `CLAUDE.md` 를 실행할 때마다 읽는다.  
매번 읽으므로 길수록 토큰이 늘어난다.

- 60줄 안쪽으로 둔다.  
  먼저 읽을 것, 명령, 구조, 규칙, 결정이 있는 곳만 적는다.
- 긴 설명은 문서나 `brain/` 노트로 옮기고 링크만 남긴다.
- 템플릿의 `<채우기>` 표시는 저장소마다 다른 곳이다.  
  명령 표는 꼭 채운다.  
  Claude 가 검증할 명령을 여기서 찾는다.

## 안전망 훅

`shared/template/.claude/settings.json` 은 훅 세 개를 건다.  
로컬 Claude Code 와 엔진이 CI 에서 돌리는 Claude 모두에 걸린다.

| 훅 이벤트                              | 스크립트           | 하는 일                                                               |
|----------------------------------------|--------------------|-----------------------------------------------------------------------|
| `PreToolUse`(`Bash`)                   | `guard-bash.sh`    | 되돌릴 수 없는 명령을 종료 코드 2 로 막고 이유를 Claude 에게 돌려준다 |
| `PreToolUse`(`Edit\|Write\|MultiEdit`) | `guard-edit.sh`    | 설정 파일 편집을 막고, 편집 직전 작업 트리를 체크포인트로 남긴다      |
| `SessionStart`(`compact`)              | `after-compact.sh` | 압축 뒤 맥락을 다시 넣는다(아래 `/compact` 절에서 다룬다)             |

`guard-bash.sh` 가 막는 명령은 아래와 같다.

- 루트, 홈, 현재 폴더, 상위 폴더 전체를 지우는 `rm -r` (`rm -rf /`, `rm -rf ~`, `rm -rf .`, `rm -rf *` 등)
- 체크포인트가 든 `.git` 을 지우는 `rm -r`
- `git push --force`, `git push -f`, `git push origin +main` (`--force-with-lease` 는 막지 않는다)
- `git -C <폴더> reset --hard` 처럼 전역 옵션이 낀 경우도 똑같이 막는다
- `git reset --hard`, `git clean -f`/`--force`
- `git checkout -- .`, `git checkout .`, `git checkout -f`, `git switch -f`
- `git restore .` (`--worktree` 없이 `--staged` 만 쓰면 막지 않는다)
- `git push --delete`, `git push -d`, `git push origin :main` 같은 원격 브랜치 지우기, `git branch -D`, `git branch -d --force`
- 체크포인트를 지울 수 있는 `git update-ref -d`/`--stdin`, 넣어 둔 변경을 지우는 `git stash drop`, `git stash clear`
- `DROP TABLE`, `DROP DATABASE`, `chmod -R 777`

`rm -rf node_modules` 처럼 폴더 하나를 지우는 명령은 막지 않는다.  
엔진이 쓰는 `git add`, `git commit`, `git status`, `git diff`, `git log`, `npm test` 도 막지 않는다.  
`git commit` 의 한 줄 메시지는 보지 않는다.  
다만 `$( )` 나 백틱이 든 메시지, 메시지 안의 `;`, `|`, `&` 뒤, 둘째 줄부터는 다른 명령처럼 본다.  
다른 명령은 글 안의 낱말로 판단하므로, `grep "DROP TABLE"` 처럼 그 낱말을 찾기만 하는 명령도 막힐 수 있다.

`guard-edit.sh` 는 아래 파일의 편집을 막는다.  
Claude 가 안전장치를 스스로 끄지 못하게 하기 위해서다.

- `.github/claude.yml`
- `.github/workflows/*`
- `.claude/settings.json`
- `.claude/settings.local.json`
- `.claude/hooks/*`

### 체크포인트 되돌리기

`guard-edit.sh` 는 편집 직전마다 `git stash create` 로 작업 트리를 커밋 하나로 만든다.  
이 커밋은 `refs/claude/checkpoints/<epoch>-<n>` ref(`<n>` 은 `001` 처럼 세 자리)에 남긴다.  
작업 트리와 stash 목록은 바뀌지 않는다.  
바뀐 것이 없으면 `HEAD` 를 남긴다.  
최근 50개만 두고, 체크포인트를 만들지 못해도 편집은 막지 않는다.

```bash
bash .claude/hooks/restore.sh                          # 최근 것부터 시각과 바뀐 파일 수
bash .claude/hooks/restore.sh restore 1766100000-001   # 그 시점의 변경을 작업 트리에 다시 얹는다
```

- `restore` 는 `git stash apply` 다.  
  지금 작업 트리와 겹치면 git 이 충돌을 알리고 멈춘다.
- 번호는 `1766100000-1` 처럼 0 을 빼고 적어도 된다.
- `HEAD` 를 남긴 체크포인트는 되돌릴 변경이 없다고 알리고 끝난다.
- ref 는 `refs/claude/` 아래라 브랜치를 push 해도 올라가지 않는다.

## /compact 와 /clear

| 상황                                                | 고를 것    |
|-----------------------------------------------------|------------|
| 같은 작업을 이어 가는데 대화가 길어져 응답이 느리다 | `/compact` |
| 작업 하나를 끝내고 관계없는 다음 작업으로 넘어간다  | `/clear`   |
| 지금까지의 시행착오가 다음 판단을 흐린다            | `/clear`   |

- `/compact` 는 대화를 요약해 남긴다.  
  결정과 남은 일은 남고, 긴 도구 출력은 사라져 토큰이 준다.  
  `/compact 테스트 실패 원인과 남은 할 일만 남겨` 처럼 남길 것을 적으면 요약이 정확해진다.
- `/clear` 는 대화를 비운다.  
  다음 작업에 필요한 것은 `CLAUDE.md` 와 `brain/` 에 있어야 한다.
- 압축 뒤에는 `after-compact.sh` 가 `CLAUDE.md` 를 다시 읽으라는 안내와 `brain/Main.md` 앞 40줄을 넣는다.  
  요약에서 빠진 규칙과 결정이 다음 응답에 다시 보인다.

## TDD 와 SDD

`.github/claude.yml` 의 `CLAUDE_DEV_MODE` 로 고른다.  
적지 않으면 `sdd` 다.

| 방식               | 일꾼이 하는 일                                                                                           |
|--------------------|----------------------------------------------------------------------------------------------------------|
| `sdd`              | 명세(`specs/` 나 `.claude-spec.md`)의 완료 기준을 먼저 세우고 구현한다(테스트는 테스터가 구현 뒤에 쓴다) |
| `tdd`, 테스터 없음 | 완료 기준마다 실패하는 테스트 커밋(빨강) -> 통과시키는 구현 커밋(초록) -> 정리 커밋 순서로 간다          |
| `tdd`, 테스터 있음 | 계획의 「검증 방법」에 완료 기준마다 테스트 사례를 적고 구현한다(테스트 코드는 여전히 테스터가 쓴다)     |

| 이런 저장소라면                                    | 고를 것 |
|----------------------------------------------------|---------|
| 입력과 결과가 분명한 로직, 계산, 파서, API 가 많다 | `tdd`   |
| 고칠 때마다 예전 동작이 깨지는 회귀가 잦다         | `tdd`   |
| 화면 위주이거나 요구가 자주 바뀐다                 | `sdd`   |
| 테스트를 돌릴 환경이 아직 없다                     | `sdd`   |

테스터가 있는 저장소에서 일꾼이 테스트 경로(`CLAUDE_TEST_PATHS`)를 고치면 엔진이 push 를 막는다.  
그래서 `tdd` 여도 테스터가 있으면 일꾼은 테스트를 쓰지 않는다.  
이슈의 종류가 「테스트 추가」면 일꾼이 테스트를 쓰고, `tdd` 의 커밋 순서는 따르지 않는다.

## AI 코드 리뷰

이미 있는 세 가지가 함께 맡는다.

- 리뷰어 역할 [review](../review/README.md): PR 을 읽고 판정만 한다.  
  파일을 고치는 도구 없이 돈다.
- [code-reviewer](../review/template/.claude/skills/code-reviewer/SKILL.md) 스킬: 리뷰어가 무엇을 보는지 정한다.
- [eval](../eval/README.md): 스킬을 고칠 때마다 정해 둔 사례로 리뷰 품질을 재고, 점수가 떨어지면 PR 을 막는다.

## 코드베이스 두 번째 뇌

작업 저장소에 `brain/Main.md` 가 있으면 일꾼 프롬프트에 아래 지시가 붙는다.

- 작업 전에 `brain/Main.md` 와 이어진 노트를 읽는다.
- 작업을 마치면 `brain/개발일지/<YYYY-MM-DD> <짧은 이름>.md` 를 쓰고, `Main.md` 의 「프로젝트 작업 내역」 표에 한 줄 더한다.
- 오래 남을 설계 결정을 했으면 `brain/ADR/` 에 ADR 노트를 더한다.  
  모두 작업과 함께 커밋한다.

`brain/Main.md` 가 없으면 이 지시는 붙지 않는다.

## 코드 영향 범위

작업 저장소에 JS/TS 파일이 있으면 엔진이 import 를 거꾸로 따라가 바뀐 파일을 가져다 쓰는 파일을 센다.  
엔진이 따로 받은 typescript 로 import 문만 읽고, 작업 저장소의 코드는 실행하지 않는다.  
tsconfig 의 `extends`, `references`, `include` 를 따라갈 때도 저장소 안의 일반 파일만 읽는다(심볼릭 링크와 저장소 밖은 읽지 않는다).

- 리뷰어와 테스터는 stdin 의 `## 영향 범위` 절로 받는다.  
  리뷰 코멘트 끝에 요약 한 줄이 남는다.
- 일꾼은 고치기 전에 `node /tmp/agent-run/shared/impact.ts -- <경로>...` 로 직접 확인한다.
- 상태는 셋이다.  
  `complete` 는 정적 import 로는 빠진 것이 없다는 뜻이고, `truncated` 는 목록이 잘렸다는 뜻이다.  
  `partial` 은 풀지 못한 import 나 추적하지 못한 파일이 있어 빠진 파일이 있을 수 있다는 뜻이다.
- 테스트가 아닌 파일은 200개씩, 테스트는 가까운 것부터 200개까지만 싣는다.  
  넘으면 `truncated` 다.
- 지워진 파일, 전역 선언이 든 파일(`.d.ts`, `declare global`, import/export 없는 `.ts`)이 바뀌면 `partial` 이다.  
  `tsconfig*.json`, `jsconfig.json`, `package.json` 이나 JS/TS 가 아닌데 import 되는 파일(CSS 등)이 바뀌어도 같다.  
  저장소에 `.vue`, `.svelte`, `.astro`, `.mdx` 파일이 있으면 늘 `partial` 이다.
- 테스트 표시는 아래처럼 파일 이름과 폴더로 고른다.  
  폴더로 고를 때는 `fixtures`, `helpers`, `mocks`, `utils`, `support` 아래를 뺀다.
  - `.test.`, `.spec.`, `.cy.`, `.e2e.`, `_test.` 가 든 이름
  - `__tests__/` 아래
  - 경로에 `src/` 가 없는 `test/`, `tests/`, `spec/` 아래
- 문자열 경로, 설정 파일, 다른 언어로 이어진 연결은 보지 못한다.
- JS/TS 저장소가 아니거나 계산이 60초를 넘기거나 실패하면 절과 지시가 빠지고 작업은 그대로 간다.  
  문서만 고친 PR 처럼 추적할 파일이 없어도 절이 빠진다.
- 테스터는 같은 계산 결과를 브랜치 `claude-tests` 의 `tests/pr-번호/impact.json` 으로 올린다.  
  대시보드 PR 탭의 「영향 범위」가 읽는다.  
  사람이 push 한 변경이라 테스트 명령만 돌릴 때도 계산해 올린다.  
  숫자(`total`, `tests`, `hops`, `unresolvedCount`)는 전체 기준이고, 목록인 `files` 와 `unresolved` 만 잘린다.  
  Claude 가 돌기 전에 엔진의 변수로 옮겨 둔 내용을 올리므로 테스터 Claude 가 바꿀 수 없다.  
  `sha` 는 올릴 때의 머리 커밋이다.
- 테스터는 저장소 전체의 「누가 누구를 import 하나」 표도 `tests/pr-번호/graph.json` 으로 올린다 (`IMPACT_GRAPH_FILE` 을 준 `shared/impact.ts`).  
  대시보드 「파일」 메뉴가 이 표로 고른 파일의 영향 범위를 그래프로 그린다.  
  파일은 번호로 가리키고(`importers[i]` 는 `files[i]` 를 import 하는 파일), 파일 20000개나 간선 200000개를 넘으면 표 없이 `tooLarge` 만 싣는다.  
  계산하지 않았으면 파일이 없다.  
  테스터가 쓴 테스트도 표에 들도록 Claude 가 끝난 뒤 올릴 때 계산한다.
- JSON 은 환경변수 `IMPACT_JSON_FILE` 로 받은 파일에만 쓴다.  
  인자로는 받지 않는다: 일꾼 Claude 가 승인 없이 줄 수 있는 것은 인자뿐이라, 인자로 받으면 저장소 안팎의 파일을 덮을 수 있다.
