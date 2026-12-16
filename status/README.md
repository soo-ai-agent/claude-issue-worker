# 상태 페이지 (status)

자동화가 지금 어디까지 왔는지 웹 페이지 한 장으로 보여 준다. GitHub API 를 읽기만 한다.

## 보여 주는 것

| 표     | 내용                                                                  |
|--------|-----------------------------------------------------------------------|
| 자동화 | 마지막 예약 실행이 몇 분 전인지. 1시간 넘게 없으면 "끊김"으로 표시한다 |
| 이슈   | `claude` 라벨이 붙은 열린 이슈와 작업 중 여부                         |
| PR     | 열린 PR 과 단계(테스트 중, 리뷰 중, 재작업 중, 통과, 멈춤)            |
| 실패   | 최근 실행 50개 가운데 실패한 실행                                     |

- 페이지는 `claude-dispatch` 가 돌 때마다 다시 만든다. 브라우저는 60초마다 새로 읽는다.
- 예약 실행이 끊기면 페이지도 갱신되지 않는다. 맨 위의 "이 페이지를 만든 시각"이 오래됐는지 본다.
- "끊김" 기준 1시간은 `status/status` 의 `SCHEDULE_SILENT_MAX_TIME` 이다. 착수의 경고 기준(`dispatch/github.py`)과
  같은 값을 따로 적어 둔 것이라, 바꿀 때는 두 곳을 함께 바꾼다.

## 켜기

1. 작업 저장소 Settings > Pages 의 Source 를 "GitHub Actions" 로 바꾼다.
2. `claude-dispatch.yml` 맨 아래 `status` 잡의 주석을 푼다.
3. `claude-dispatch` 를 한 번 띄운다. 주소는 `https://<소유자>.github.io/<저장소>/` 다.

GitHub Pages 페이지는 누구나 볼 수 있다. 비공개 저장소의 이슈와 PR 제목이 페이지에 실린다는 점을 확인하고 켠다.
무료 요금제에서는 공개 저장소에서만 Pages 를 켤 수 있다.

## 직접 실행하기

```bash
GITHUB_REPOSITORY=<소유자>/<저장소> GITHUB_TOKEN=$(gh auth token) \
  GITHUB_WORKFLOW_REF=<소유자>/<저장소>/.github/workflows/claude-dispatch.yml@refs/heads/main \
  status/status /tmp/status-page
```

## 검사

```bash
python3 -m unittest discover -s tests
```
