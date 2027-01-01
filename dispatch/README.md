# dispatch - 착수

`claude` 라벨이 붙은 이슈를 하나 골라 일꾼에게 넘긴다.  
무엇을 만들면 끝인지 적히지 않은 이슈는 넘기지 않고 되묻는다.

전체 흐름에서의 자리는 [동작 흐름](../docs/flow.md)에 그림으로 있다.

## 하는 일

사람이 이슈에 라벨을 붙이거나 본문을 고치거나 코멘트를 달 때, 그리고 일꾼, 테스터, 리뷰어가 끝날 때 실행되어 이슈를 번호가 작은 순으로 본다.  
10분마다 도는 예약은 보조다.  
GitHub 은 예약을 제때 띄운다고 보장하지 않고, 실제로 몇 시간씩 건너뛴다.  
이슈마다 아래 순서로 판단한다.

```mermaid
flowchart TD
    start([이슈 하나]) --> seen{"이미 본 이슈이고<br>사람의 새 코멘트가 없다"}
    seen -->|예| skip[건너뛴다]
    seen -->|아니오| criteria{"완료 기준이 있다"}
    criteria -->|아니오| ask[이슈에 질문을 남긴다]
    criteria -->|예| busy{"작업 중인 이슈가 있다"}
    busy -->|예| wait[다음 확인까지 기다린다]
    busy -->|아니오| go[일꾼에게 넘긴다]
```

- 일꾼에게 넘길 때 `claude-sent`, `claude-working` 라벨을 붙이고 "🤖 착수했어요" 코멘트를 남긴다.
- 한 번 실행에 한 이슈만 넘긴다.  
  질문은 여러 이슈에 남길 수 있다.
- 완료 기준은 `## 완료 기준` 제목 아래 목록 항목이 하나 이상 있으면 있는 것으로 본다.

## 읽는 글

쓰기 권한(`admin`, `write`)이 있는 사람이 마지막으로 쓴 글만 읽는다.

| 글                | 읽는 조건                                                   |
|-------------------|-------------------------------------------------------------|
| `claude` 라벨     | 쓰기 권한자가 붙였을 때만 그 이슈를 본다                    |
| 이슈 제목과 본문  | 마지막으로 쓰거나 고친 사람이 쓰기 권한자일 때만 읽는다     |
| 코멘트            | 마지막으로 쓰거나 고친 사람이 쓰기 권한자인 코멘트만 읽는다 |
| 에이전트의 코멘트 | 완료 기준과 새 요청으로 세지 않지만, 대화로는 넘긴다        |

- 읽은 코멘트는 최근 10개까지, 코멘트 하나는 2000자까지 일꾼에게 넘긴다.  
  마지막 착수 뒤에 사람이 단 코멘트는 이 한도와 따로 최근 20개까지 넘긴다.
- `claude-working` 라벨은 붙은 지 2시간 안일 때만 작업 중으로 본다.

쓰기 권한이 없는 사람이 만든 이슈를 맡기려면, 쓰기 권한자가 제목과 본문을 한 번 고쳐 저장한 뒤 라벨을 붙인다.

## 파일

| 파일                                | 하는 일                                            |
|-------------------------------------|----------------------------------------------------|
| `dispatch`                          | 착수 프로그램(`main()` 이 위 그림의 순서 그대로다) |
| `issues.py`                         | 이슈에서 읽어도 되는 글만 골라 낸다                |
| `conversation.py`                   | 사람이 답했는지 보고, 일꾼에게 줄 글을 만든다      |
| `../shared/github.py`               | GitHub 에 요청을 보낸다                            |
| `tests/test_issues.py`              | 읽는 규칙 검사                                     |
| `../.github/workflows/dispatch.yml` | 프로그램을 GitHub Actions 에서 돌린다              |

## 작업 저장소에서 부르기

`template/.github/workflows/claude-dispatch.yml` 을 복사하면 된다.  
핵심은 이 부분이다.

```yaml
jobs:
  dispatch:
    permissions:
      contents: write # 실행 로그를 claude-logs 브랜치에 남겨요
      issues: write
      actions: write
    uses: soo-ai-agent/claude-issue-worker/.github/workflows/dispatch.yml@main
```

작업 저장소에 `claude-work.yml` 이 함께 있어야 한다.  
없으면 일꾼을 띄우지 못해 실패한다.

## 직접 실행하기

```bash
export GITHUB_REPOSITORY=<소유자>/<저장소> GITHUB_TOKEN=<토큰>
<받은 폴더>/dispatch
```

미리 보기 옵션은 없다.  
실행하면 실제로 라벨을 붙이고 일꾼을 띄운다.

| 환경변수               | 기본값                   | 뜻                                  |
|------------------------|--------------------------|-------------------------------------|
| `GITHUB_REPOSITORY`    | 없다(꼭 준다)            | 작업 저장소                         |
| `GITHUB_TOKEN`         | 없다(꼭 준다)            | 이슈 쓰기와 워크플로 실행 권한 토큰 |
| `GITHUB_API_URL`       | `https://api.github.com` | REST API 주소                       |
| `CLAUDE_WORK_WORKFLOW` | `claude-work.yml`        | 띄울 일꾼 워크플로 파일 이름        |
| `CLAUDE_BOT_LOGIN`     | `github-actions`         | 에이전트가 글을 쓸 때의 계정 이름   |

## 검사

```bash
python3 -m unittest discover -s tests
```
