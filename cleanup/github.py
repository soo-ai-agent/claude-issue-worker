"""GitHub API 와 작업 중 판정. cleanup 이 씁니다. 표준 라이브러리만 씁니다."""
import json
import os
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta

API: str = os.environ.get("GITHUB_API_URL", "https://api.github.com")
GRAPHQL: str = os.environ.get("GITHUB_GRAPHQL_URL", f"{API}/graphql")
REPOSITORY: str = os.environ["GITHUB_REPOSITORY"]
OWNER: str = REPOSITORY.split("/")[0]
TOKEN: str = os.environ["GITHUB_TOKEN"]

WORKING_LABEL: str = "claude-working"
WORKING_MAX_TIME: timedelta = timedelta(hours=2)

LABEL_HISTORY_QUERY: str = """
query($owner: String!, $repo: String!, $number: Int!) {
  repository(owner: $owner, name: $repo) {
    issue(number: $number) {
      timelineItems(last: 100, itemTypes: [LABELED_EVENT]) {
        nodes { ... on LabeledEvent { createdAt label { name } } }
      }
    }
  }
}
"""


def github_api(path: str, data: dict | None = None, method: str = "GET"):
    """저장소 아래 REST 경로를 부릅니다.

    Args:
        path: 저장소 아래 경로.
        data: JSON 으로 보낼 요청 본문.
        method: HTTP 메서드.

    Returns:
        JSON 응답. 응답이 비면 None.
    """
    request_body: bytes | None = None
    if data is not None:
        request_body = json.dumps(data).encode()
    request = urllib.request.Request(
        f"{API}/repos/{REPOSITORY}/{path}".rstrip("/"), method=method,
        headers={"Authorization": f"Bearer {TOKEN}", "Accept": "application/vnd.github+json"},
        data=request_body)
    response_body: bytes = urllib.request.urlopen(request).read()
    if not response_body:
        return None
    return json.loads(response_body)


def all_pages(path: str) -> list[dict]:
    """목록 API 를 100개씩 끝 페이지까지 다 받습니다. 도는 중에 닫아도 건너뛰지 않게 먼저 다 받습니다."""
    # ponytail: watch 의 all_pages 와 같은 코드예요. 클라이언트를 하나로 합칠 때(B-7) 같이 정리해요
    items: list[dict] = []
    page: int = 1
    separator: str = "&" if "?" in path else "?"
    while True:
        page_items: list[dict] = github_api(f"{path}{separator}per_page=100&page={page}")
        items.extend(page_items)
        if len(page_items) < 100:
            return items
        page += 1


def quote(value: str) -> str:
    return urllib.parse.quote(value, safe="")


def label_history(number: int) -> list[dict]:
    """이슈에 라벨이 붙은 기록을 GraphQL 로 받습니다.

    Args:
        number: 이슈 번호.

    Returns:
        라벨 기록. 오래된 순이고 최근 100개까지.

    Raises:
        urllib.error.URLError: GraphQL 이 오류를 돌려준 경우.
    """
    owner, repo = REPOSITORY.split("/")
    variables: dict = {"owner": owner, "repo": repo, "number": number}
    request = urllib.request.Request(
        GRAPHQL, method="POST", headers={"Authorization": f"Bearer {TOKEN}"},
        data=json.dumps({"query": LABEL_HISTORY_QUERY, "variables": variables}).encode())
    response: dict = json.loads(urllib.request.urlopen(request).read())
    if response.get("errors"):
        raise urllib.error.URLError(f"GraphQL 오류: {response['errors']}")
    return response["data"]["repository"]["issue"]["timelineItems"]["nodes"]


def is_working(label_names: list[str], events: list[dict], now: datetime) -> bool:
    """일꾼이 이 이슈를 작업 중인지 돌려줍니다.

    일꾼이 시간 초과로 죽으면 라벨을 떼지 못합니다. 그 라벨이 정리를 영영 막지 않게 시간으로 끊습니다.

    Args:
        label_names: 지금 붙어 있는 라벨 이름.
        events: label_history 가 돌려준 라벨 기록.
        now: 지금 시각.

    Returns:
        작업 중 라벨이 붙은 지 WORKING_MAX_TIME 안이면 True.
    """
    if WORKING_LABEL not in label_names:
        return False
    labeled_at: datetime | None = None
    for event in events:
        if event["label"]["name"] == WORKING_LABEL:
            labeled_at = datetime.fromisoformat(event["createdAt"].replace("Z", "+00:00"))
    if labeled_at is None:
        return False
    return now - labeled_at < WORKING_MAX_TIME
