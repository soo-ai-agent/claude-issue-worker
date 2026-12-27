"""GitHub 에 요청을 보낸다. 착수(dispatch), 정리(cleanup), 지켜보기(watch)가 함께 쓴다. 표준 라이브러리만 쓴다."""
import json
import os
import urllib.error
import urllib.request
from datetime import datetime, timedelta

API = os.environ.get("GITHUB_API_URL", "https://api.github.com")
GRAPHQL = os.environ.get("GITHUB_GRAPHQL_URL", f"{API}/graphql")
REPOSITORY = os.environ.get("GITHUB_REPOSITORY", "")
REPOSITORY_URL = f"{API}/repos/{REPOSITORY}"
TOKEN = os.environ.get("GITHUB_TOKEN", "")
BOT_LOGIN = os.environ.get("CLAUDE_BOT_LOGIN", "github-actions")

WORKING_LABEL = "claude-working"
WORKING_MAX_TIME = timedelta(hours=2)


def check_env():
    """저장소 이름이나 토큰이 없으면 요청을 하나도 보내기 전에 KeyError 로 멈춘다."""
    for name in ("GITHUB_REPOSITORY", "GITHUB_TOKEN"):
        if name not in os.environ:
            raise KeyError(name)


class DropAuthOnRedirect(urllib.request.HTTPRedirectHandler):
    """잡 로그는 서명된 저장소 주소로 넘겨진다. 그곳에 토큰을 보내면 거절당하고 토큰도 샌다."""

    def redirect_request(self, request, fp, code, msg, headers, new_url):
        new_request = super().redirect_request(request, fp, code, msg, headers, new_url)
        if new_request is not None:
            new_request.remove_header("Authorization")
        return new_request


# 모든 요청이 이 연결로 나간다. 잡 로그를 받는 watch 는 시작할 때 이것을 DropAuthOnRedirect 를 넣은 연결로 바꾼다.
# 착수와 정리는 보통 연결을 쓴다. 바꾸면 이름이 바뀐 저장소의 새 주소로 넘겨질 때 토큰이 빠져 결과가 달라진다
OPENER = urllib.request.build_opener()


def send_request(url: str, data: dict | None = None, method: str = "GET",
                 accept: str = "application/vnd.github+json") -> bytes:
    body = None
    if data is not None:
        body = json.dumps(data).encode()
    headers = {"Authorization": f"Bearer {TOKEN}", "Accept": accept}
    request = urllib.request.Request(url, method=method, headers=headers, data=body)
    return OPENER.open(request).read()


def github_api(path: str, data: dict | None = None, method: str = "GET"):
    """저장소 아래 주소를 부르고 JSON 답을 돌려준다. 답이 비면 None 이다. path 가 비면 저장소 자체를 부른다."""
    url = f"{REPOSITORY_URL}/{path}".rstrip("/")
    answer = send_request(url, data, method)
    if not answer:
        return None
    return json.loads(answer)


def all_pages(path: str) -> list[dict]:
    """목록을 100개씩 끝 페이지까지 다 받는다. 받는 중에 하나를 닫으면 다음 페이지가 밀리므로 먼저 다 받고 일한다."""
    separator = "&" if "?" in path else "?"
    items = []
    page = 1
    while True:
        page_items = github_api(f"{path}{separator}per_page=100&page={page}")
        items.extend(page_items)
        if len(page_items) < 100:
            return items
        page += 1


def write_comment(number: int, body: str):
    github_api(f"issues/{number}/comments", method="POST", data={"body": body})


def add_labels(number: int, labels: list[str]):
    github_api(f"issues/{number}/labels", method="POST", data={"labels": labels})


def read_issue_by_graphql(query: str, number: int) -> dict:
    """이슈 하나를 GraphQL 로 읽는다. query 는 $owner, $repo, $number 를 받아 issue 하나를 돌려주는 것이어야 한다."""
    owner, repo = REPOSITORY.split("/")
    variables = {"owner": owner, "repo": repo, "number": number}
    body = json.dumps({"query": query, "variables": variables}).encode()
    request = urllib.request.Request(
        GRAPHQL, method="POST", headers={"Authorization": f"Bearer {TOKEN}"}, data=body)
    answer = json.loads(OPENER.open(request).read())
    # GraphQL 은 실패해도 HTTP 200 으로 답한다
    if answer.get("errors"):
        raise urllib.error.URLError(f"GraphQL 오류: {answer['errors']}")
    return answer["data"]["repository"]["issue"]


def is_bot_login(login: str) -> bool:
    """엔진이 글을 쓸 때의 계정인지. 이름 끝의 [bot] 을 REST 는 붙이고 GraphQL 은 붙이지 않아 떼고 견준다."""
    return login.removesuffix("[bot]") == BOT_LOGIN.removesuffix("[bot]")


def read_time(text: str) -> datetime:
    """GitHub 이 적는 시각을 읽는다. 예: 2026-12-16T03:00:00Z"""
    return datetime.fromisoformat(text.replace("Z", "+00:00"))


def is_still_working(labeled_at: datetime | None, now: datetime) -> bool:
    """작업 중 라벨이 붙은 지 2시간 안인지.

    일꾼이 시간 초과로 죽으면 라벨을 떼지 못한다. 그 라벨이 다음 일을 영영 막지 않게 시간으로 끊는다.
    """
    if labeled_at is None:
        return False
    return now - labeled_at < WORKING_MAX_TIME
