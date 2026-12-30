# Claude 대시보드 Design System

<!-- design-md:section experience -->
## 1. Experience

<!-- design-md:claim scope kind=product-surface lang=en -->
### Scope

자동화가 지금 무엇을 하는지 한눈에 보고, 필요한 조작을 바로 하는 차분한 운영 화면.
<!-- design-md:claim-end -->

<!-- design-md:claim primary-tasks kind=user-outcomes count=3 lang=en -->
### Primary tasks

- 이슈가 어느 단계에 있고 왜 멈췄는지 본다

- 이슈, 자동화, 토큰을 만들고 고치고 지운다

- 실패한 실행의 이유를 찾아 다시 돌린다
<!-- design-md:claim-end -->

### Design direction

- 분명함

- 일관됨

- 차분함

- 밀도 있음

### Principles

- 도메인 하나에 페이지 하나를 둔다

- 목록, 보기, 만들기, 고치기, 지우기를 모든 도메인에서 같은 자리에 둔다

- 상태는 색과 글자로 함께 알린다

- 실패한 화면에는 다음에 할 일을 함께 보여 준다

### Avoid

- 장식용 그림과 그라데이션

- 색만으로 전하는 상태

- 뜻 없는 이모지 장식

- 화면마다 다른 버튼 자리

<!-- design-md:section foundations -->
## 2. Foundations

<!-- design-md:claim foundations kind=rules-or-constraints lang=en -->
### Semantic tokens

- **color.accent**: `#0969da` — 링크와 주 동작
- **color.background**: `#ffffff` — 화면 바탕
- **color.border**: `#d0d7de` — 구분선과 테두리
- **color.danger**: `#cf222e` — 실패, 되돌릴 수 없는 동작
- **color.muted**: `#59636e` — 보조 글자
- **color.running**: `#1a7f37` — 도는 중, 통과
- **color.surface**: `#f6f8fa` — 카드, 표 머리, 입력 칸 바탕
- **color.text**: `#1f2328` — 본문 글자
- **color.warning**: `#9a6700` — 기다림, 주의
- **radius.control**: `6px` — 버튼, 입력 칸, 카드 모서리
- **size.control**: `32px` — 버튼과 입력 칸 높이
- **space.1**: `4px` — 아이콘과 글자 사이
- **space.2**: `8px` — 한 묶음 안의 간격
- **space.3**: `16px` — 묶음 사이 간격
- **space.4**: `24px` — 구역 사이 간격

### Contrast pairs

- color.text on color.background: minimum 4.5:1
- color.muted on color.background: minimum 4.5:1
- color.text on color.surface: minimum 4.5:1
- color.accent on color.background: minimum 4.5:1
- color.danger on color.background: minimum 4.5:1

### Reduced motion

Required.

### Foundation rules

- accent 색은 링크와 주 동작에만 쓴다.

- danger 색은 실패와 되돌릴 수 없는 동작에만 쓴다.

- 간격은 space 토큰 네 단계만 쓴다.

- 어두운 화면은 같은 토큰 이름에 다른 값을 준다.
<!-- design-md:claim-end -->

<!-- design-md:section typography-assets -->
## 3. Typography & Assets

### Type roles

| Role | Usage | Size | Weight | Line height |
|---|---|---|---|---|
| body | 본문과 표 | 14px | 400 | 1.5 |
| page-title | 페이지 제목 | 24px | 600 | 1.25 |
| section-title | 구역 제목 | 16px | 600 | 1.4 |
| caption | 보조 설명과 시각 | 12px | 400 | 1.4 |

### Rules

- 글꼴은 기기의 기본 글꼴(system-ui)을 쓴다. 웹 글꼴을 내려받지 않는다.
  하나만 다르다: 「파일」의 편집 칸은 JetBrains Mono(라틴 글자, 굵기 400)를 쓴다. 대시보드와 함께 배포하고(바깥 서버에서 받지 않는다) 편집 칸을 열 때만 받는다.

- 숫자가 세로로 줄지어 나오는 곳은 폭이 같은 숫자(tabular-nums)로 쓴다.

<!-- design-md:section components-states -->
## 4. Components & States

### Component: button

**Semantics:** 누르면 한 가지 동작을 하는 버튼. 화면마다 primary 는 하나만 둔다.

- Anatomy: label, icon
- Variants: primary, default, danger
- States: default, hover, focus-visible, disabled, loading, error, success
- Token references: color.accent, color.surface, color.border, color.danger, radius.control, size.control

- Interaction kind: interactive

#### State applicability

| State | Applicability | Reason |
|---|---|---|
| default | applicable |  |
| hover | applicable |  |
| focus-visible | applicable |  |
| disabled | applicable |  |
| loading | applicable |  |
| error | applicable |  |
| success | applicable |  |

### Component: text-field

**Semantics:** 이름이 붙은 입력 칸. 오류는 칸 아래 문장으로 알린다.

- Anatomy: label, input, hint, error-message
- Variants: single-line, multi-line
- States: default, hover, focus-visible, disabled, error
- Token references: color.background, color.border, color.accent, color.danger, radius.control, size.control

- Interaction kind: interactive

#### State applicability

| State | Applicability | Reason |
|---|---|---|
| default | applicable |  |
| hover | applicable |  |
| focus-visible | applicable |  |
| disabled | applicable |  |
| loading | not-applicable | 이 부품에는 이 상태가 없다 |
| error | applicable |  |
| success | not-applicable | 이 부품에는 이 상태가 없다 |

### Component: status-badge

**Semantics:** 이슈나 실행의 상태를 색과 글자로 함께 알리는 표시. 색만으로 뜻을 전하지 않는다.

- Anatomy: dot, label
- Variants: running, waiting, failed, done
- States: default
- Token references: color.running, color.warning, color.danger, color.muted

- Interaction kind: non-interactive
- Interaction reason: 읽기만 하는 표시라 누를 수 없다

### Component: data-table

**Semantics:** 한 도메인의 목록. 행마다 보기, 고치기, 지우기 동작을 같은 자리에 둔다.

- Anatomy: header-row, row, row-actions, empty-message
- Variants: default
- States: default, hover, focus-visible, loading, error
- Token references: color.surface, color.border, color.text, space.2

- Interaction kind: interactive

#### State applicability

| State | Applicability | Reason |
|---|---|---|
| default | applicable |  |
| hover | applicable |  |
| focus-visible | applicable |  |
| disabled | not-applicable | 이 부품에는 이 상태가 없다 |
| loading | applicable |  |
| error | applicable |  |
| success | not-applicable | 이 부품에는 이 상태가 없다 |

### Component: confirm-dialog

**Semantics:** 지우기처럼 되돌릴 수 없는 동작 앞에서 대상의 이름을 보여 주고 확인받는 창.

- Anatomy: title, body, cancel-button, confirm-button
- Variants: default, danger
- States: default, focus-visible, loading, error
- Token references: color.background, color.border, color.danger, radius.control, space.3

- Interaction kind: interactive

#### State applicability

| State | Applicability | Reason |
|---|---|---|
| default | applicable |  |
| hover | not-applicable | 이 부품에는 이 상태가 없다 |
| focus-visible | applicable |  |
| disabled | not-applicable | 이 부품에는 이 상태가 없다 |
| loading | applicable |  |
| error | applicable |  |
| success | not-applicable | 이 부품에는 이 상태가 없다 |

### Rules

- 요청을 보내는 동안 버튼을 끄고 폭을 그대로 둔다.

- 지우기는 confirm-dialog 를 거친다.

- 키보드 포커스는 accent 색 테두리로 보인다.

<!-- design-md:section layout-platforms -->
## 5. Layout & Platforms

### Responsive constraints

- Minimum supported width: 320px
- Reflow target: 200% zoom

### Layout rules

- 읽는 순서와 작업 순서를 지킨다.

- 페이지는 제목 줄(제목, 주 동작), 목록이나 양식, 보조 정보 순으로 쌓는다.

- 누르는 곳은 높이 32px 이상으로 둔다.

### Platform: web

- 폭이 좁으면 옆 메뉴를 위로 올리고 표는 가로로 넘긴다.

<!-- design-md:section content-locales -->
## 6. Content & Locales

### Voice

- 짧게

- 쉬운 말로

- 해요체로

- 할 일을 먼저

### Terminology

| Term | Preferred form |
|---|---|
| automation | 자동화 |
| CI stage | 자동 검사 |
| issue | 이슈 |
| my to-dos | 내가 할 일 |
| reviewer | 리뷰어 |
| tester | 테스터 |
| token | 토큰 |
| worker | 일꾼 |

### Locale: ko (supported)

- 오류 문장은 무엇이 안 됐는지와 다음에 할 일을 함께 적는다.

### 사람이 확인해야 하는 일을 보여 줄 때

코드를 모르는 사람이 읽고 바로 움직일 수 있어야 한다.

- 이슈 화면의 개요 탭과 「이슈 › 내가 할 일」은 무슨 일 / 왜 / 할 일 세 가지를 함께, 이 순서로 보여 준다.
- 홈과 이슈 화면의 다른 탭은 줄여서 보인다. 홈은 배지, 이슈, 무슨 일 한 문장, 통과하지 못한 것의 이름(있을 때),
  첫 버튼 하나만 두고 이름표와 「전체 보기」는 두지 않는다. 다른 탭은 무슨 일 한 문장과 「할 일 보기」만 둔다.
- 무슨 일은 한 문장으로 쓴다. 괄호 덧말, 라벨 이름, 개발 용어를 쓰지 않는다.
- 왜는 다른 곳을 가리키지 말고 구체적인 까닭을 그 자리에 적는다. 「결과에 있어요」가 아니라 확인하지 못한 것, 통과하지 못한 것,
  실패한 테스트의 이름, 남은 고칠 점, 검사 이름, 파일 이름을 한두 문장과 서너 줄로 보여 주고, 「전체 보기」로 원문에 보낸다.
  까닭은 `utils/person-why.ts` 가 엔진의 멈춤 코멘트와 역할의 결과 보고에서 뽑는다. 뽑지 못한 이슈 화면만 코멘트 원문을 보여 준다.
- 목록 화면도 같은 까닭을 쓴다. 사람 확인이 필요한 이슈에 한해 코멘트를 읽고(`usePersonGuides`), 읽는 동안에는 라벨만 본 문장을 보여 준다.
- 할 일은 1~3단계로 쓰고, 그 일을 하는 버튼을 바로 옆에 둔다. 이미 있는 화면과 동작으로 보낸다.
- 모든 화면이 같은 말을 쓴다. 문장과 버튼은 `src/features/dashboard/utils/person-guide-text.ts` 의 표 한 곳에서,
  세 가지를 다 보이는 모양은 `PersonTodo` 컴포넌트에서 가져온다. 화면에 문장을 따로 적지 않는다.
- 새 까닭이 생기면 표에 한 줄을 더하고 `person.test.ts` 에 기대 문장을 더한다.
- 색만으로 뜻을 전하지 않는다. 배지 글자와 이름표(무슨 일, 왜, 할 일)를 함께 둔다.
  이슈 화면의 카드에는 머리 배지가 없다. 순서 띠의 지금 칸이 「내가 할 일」이라고 적는다.
- 사람이 해야 하는 일의 목록은 어느 화면에서나 「내가 할 일」이라고 부른다. 멈춘 이슈(배지 「사람 확인」)와
  병합만 남은 이슈(배지 「병합 대기」)를 함께 세고, 한도로 쉬는 이슈는 세지 않는다.
  세는 곳은 `src/features/dashboard/utils/stage.ts` 의 `getPersonTodoCandidates` 하나다.
  「사람 확인 필요」는 단계의 이름이라 단계를 말할 때만 쓴다.

<!-- design-md:section governance -->
## 7. Governance

<!-- design-md:claim authority kind=project-system lang=en -->
### Authority

This document is the project design contract for the declared scope.
<!-- design-md:claim-end -->

<!-- design-md:claim application-priority order=prompt-fact,repository-fact,system-contract,reference-inspiration lang=en -->
### Application priority

1. Direct user instructions for the requested scope.
2. Repository facts.
3. This system contract.
4. Reference inspiration.
<!-- design-md:claim-end -->

<!-- design-md:claim unknowns policy=absent-at-smallest-unresolved-boundary lang=en -->
### Unknowns

Omit only the smallest unresolved value or group. Do not replace it with a plausible default.
<!-- design-md:claim-end -->

<!-- design-md:claim changes policy=review-record-validate-before-adoption lang=en -->
### Changes

Record, review, and validate changes before adoption.
<!-- design-md:claim-end -->

### Project priority details

1. 사용자의 직접 지시

2. 저장소에 있는 값

3. 이 문서

4. 참고한 레퍼런스의 분위기

### Additional change rules

- 그래프와 DESIGN.md 를 함께 고친다.

- 모르는 확장 값은 그대로 둔다.

### Decision provenance

- foundations.tokens.color.background — repository-fact; evidence: src/styles.css
- foundations.tokens.color.surface — repository-fact; evidence: src/styles.css
- foundations.tokens.color.border — repository-fact; evidence: src/styles.css
- foundations.tokens.color.text — repository-fact; evidence: src/styles.css
- foundations.tokens.color.muted — repository-fact; evidence: src/styles.css
- foundations.tokens.color.accent — repository-fact; evidence: src/styles.css
- foundations.tokens.color.running — repository-fact; evidence: src/styles.css
- foundations.tokens.color.warning — repository-fact; evidence: src/styles.css
- foundations.tokens.color.danger — repository-fact; evidence: src/styles.css
- foundations.tokens.radius.control — repository-fact; evidence: src/styles.css
- foundations.tokens.space.1 — agent-proposed-greenfield-decision; evidence: .omd/decisions.md
- foundations.tokens.space.2 — agent-proposed-greenfield-decision; evidence: .omd/decisions.md
- foundations.tokens.space.3 — agent-proposed-greenfield-decision; evidence: .omd/decisions.md
- foundations.tokens.space.4 — agent-proposed-greenfield-decision; evidence: .omd/decisions.md
- foundations.tokens.size.control — agent-proposed-greenfield-decision; evidence: .omd/decisions.md
- experience.principles — prompt-fact; evidence: .omd/decisions.md
- experience.design_direction — prompt-fact; evidence: .omd/decisions.md
- typography_assets.roles — agent-proposed-greenfield-decision; evidence: .omd/decisions.md
- typography_assets.rules — repository-fact; evidence: src/styles.css
- components_states.components — agent-proposed-greenfield-decision; evidence: .omd/decisions.md
- content_locales.voice — repository-fact; evidence: src/lib/error.ts
