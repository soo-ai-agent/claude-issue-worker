# 상태 페이지 (status)

자동화가 지금 어디까지 왔는지 웹 페이지 한 장으로 보여 준다. GitHub API 를 읽기만 한다.

## 보여 주는 것

| 표     | 내용                                                                  |
|--------|-----------------------------------------------------------------------|
| 자동화 | 마지막 예약 실행이 몇 분 전인지. 예약은 보조라 오래 없어도 고장이 아니다 |
| 실행   | 지금 돌거나 기다리는 실행                                             |
| 이슈   | `claude` 라벨이 붙은 열린 이슈와 작업 중 여부                         |
| PR     | 열린 PR 과 단계(테스트 중, 리뷰 중, 재작업 중, 통과, 멈춤)            |
| 실패   | 최근 실행 50개 가운데 실패한 실행                                     |

- 페이지는 `claude-dispatch` 가 돌 때마다 다시 만든다. `claude-dispatch` 는 이슈가 바뀔 때와 역할 하나가 끝날 때 돈다.
- 브라우저는 15초마다 새로 읽는다. 단계가 바뀐 뒤 페이지에 보이기까지는 1~2분 걸린다(실행 시작, 페이지 배포).
- 역할이 도는 도중의 변화(라벨이 `테스트 중` 에서 `리뷰 중` 으로 바뀜 등)는 그 역할이 끝난 뒤에 보인다.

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
