# CLAUDE.md

Claude 가 이 저장소에서 일할 때마다 맨 먼저 읽는 프로젝트 기억이에요.
`<채우기>` 로 표시한 곳은 저장소에 맞게 고쳐 주세요. 나머지는 그대로 둬도 돼요.
길어질수록 매번 읽는 토큰이 늘어나요. 60줄 안쪽으로 짧게 유지하고, 긴 설명은 문서로 옮겨 링크만 남겨요.

## 먼저 읽을 것

1. [brain/Main.md](brain/Main.md) — 코드베이스 두 번째 뇌. 설계 결정(ADR)과 작업 내역이 여기서 이어져요.
2. `<채우기: 핵심 문서 경로, 예: docs/architecture.md>`

## 명령

| 할 일     | 명령                                   |
|-----------|----------------------------------------|
| 설치      | `<채우기: npm ci>`                     |
| 개발 서버 | `<채우기: npm run dev>`                |
| 타입 검사 | `<채우기: npx tsc --noEmit>`           |
| 테스트    | `<채우기: npm test>`                   |
| 빌드      | `<채우기: npm run build>`              |

커밋하기 전에 타입 검사와 테스트를 돌려 통과를 확인해요.

## 구조

<채우기: 맨 위 폴더마다 한 줄씩>

```text
src/        제품 코드
tests/      테스트
brain/      설계 결정과 개발일지 (Obsidian 노트)
.claude/    스킬, 훅, 설정
```

## 규칙

- 요청 범위 밖은 고치지 않아요. 옆에서 본 문제는 결과 보고에 적어요.
- 리팩터링과 기능 변경은 커밋을 나눠요. 메시지는 `<type>:<제목>` 이에요.
- `.github/claude.yml`, `.github/workflows/`, `.claude/settings.json`, `.claude/hooks/` 는 사람이 고쳐요.
  훅이 Claude 의 편집을 막아요.
- 되돌릴 수 없는 명령(`git push --force`, `git reset --hard`, `rm -rf /` 등)은 훅이 막아요.
  편집 직전마다 체크포인트가 남으니 `bash .claude/hooks/restore.sh` 로 되돌려요.
- <채우기: 이 저장소만의 규칙, 예: API 응답 타입은 src/api 에만 둔다>

## 결정은 어디에

- 오래 남을 설계 결정은 `brain/ADR/` 에 ADR 노트로 남기고 [brain/Main.md](brain/Main.md) 에서 이어요.
- 작업을 마치면 `brain/개발일지/<YYYY-MM-DD>-<짧은-이름>.md` 를 쓰고 Main.md 의 「프로젝트 작업 내역」 표에 한 줄 더해요.
- 하네스(훅, /compact, TDD·SDD) 설명은 엔진 저장소의 docs/harness.md 에 있어요.
