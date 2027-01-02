import json
import os
import urllib.error
import urllib.request
from datetime import datetime, timedelta
from http.client import HTTPMessage
from typing import IO

API = os.environ.get("GITHUB_API_URL", "https://api.github.com")
GRAPHQL = os.environ.get("GITHUB_GRAPHQL_URL", f"{API}/graphql")
REPOSITORY = os.environ["GITHUB_REPOSITORY"]
REPOSITORY_URL = f"{API}/repos/{REPOSITORY}"
TOKEN = os.environ["GITHUB_TOKEN"]
BOT_LOGIN = os.environ.get("CLAUDE_BOT_LOGIN", "github-actions")

# 역할이 이 이름으로 서로를 띄우므로 바꾸지 못한다. 셸 역할의 이름은 shared/next-role.sh 에 있다
WORK_WORKFLOW = "claude-work.yml"

LIMIT_LABEL = "claude-limit"
WORKING_LABEL = "claude-working"
# 일꾼이 시간 초과로 죽으면 라벨을 떼지 못한다. 그 라벨이 다음 일을 영영 막지 않게 시간으로 끊는다
WORKING_MAX_TIME = timedelta(hours=2)


# 잡 로그는 서명된 저장소 주소로 넘겨진다. 그곳에 토큰을 보내면 거절당하고 토큰도 샌다
class AuthDroppingRedirectHandler(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req: urllib.request.Request, fp: IO[bytes], code: int, msg: str, headers: HTTPMessage,
                         newurl: str) -> urllib.request.Request | None:
        new_request = super().redirect_request(req, fp, code, msg, headers, newurl)
        if new_request is not None:
            new_request.remove_header("Authorization")
        return new_request


# watch 만 이것을 AuthDroppingRedirectHandler 를 넣은 연결로 바꾼다.
# 늘 바꾸면 이름이 바뀐 저장소의 새 주소로 넘겨질 때 토큰이 빠진다
OPENER = urllib.request.build_opener()


def send_request(url: str, data: dict | None = None, method: str = "GET",
                 accept: str = "application/vnd.github+json") -> bytes:
    body = None if data is None else json.dumps(data).encode()
    headers = {"Authorization": f"Bearer {TOKEN}", "Accept": accept}
    request = urllib.request.Request(url, method=method, headers=headers, data=body)
    return OPENER.open(request).read()


def read_one(path: str) -> dict:
    return json.loads(send_request(make_url(path)))


def read_list(path: str) -> list[dict]:
    return json.loads(send_request(make_url(path)))


def change(method: str, path: str, data: dict | None = None) -> None:
    send_request(make_url(path), data, method)


def make_url(path: str) -> str:
    return f"{REPOSITORY_URL}/{path}".rstrip("/")


# 받는 중에 하나를 닫으면 다음 페이지가 밀리므로 끝까지 다 받고 일한다
def get_all_pages(path: str) -> list[dict]:
    separator = "&" if "?" in path else "?"
    items = []
    page = 1
    while True:
        page_items = read_list(f"{path}{separator}per_page=100&page={page}")
        items.extend(page_items)
        if len(page_items) < 100:
            return items
        page += 1


def write_comment(number: int, body: str) -> None:
    change("POST", f"issues/{number}/comments", {"body": body})


def add_labels(number: int, labels: list[str]) -> None:
    change("POST", f"issues/{number}/labels", {"labels": labels})


# 붙어 있지 않은 라벨을 떼면 GitHub 이 404 로 답한다
def remove_label(number: int, label: str) -> None:
    try:
        change("DELETE", f"issues/{number}/labels/{label}")
    except urllib.error.HTTPError as error:
        if error.code != 404:
            raise


# 이미 붙은 라벨을 또 붙이면 GitHub 이 붙인 시각을 새로 적지 않는다. 죽은 일꾼이 남긴 라벨이면 도는 일을 멈춘 일로 본다
def mark_working(number: int) -> None:
    remove_label(number, WORKING_LABEL)
    add_labels(number, [WORKING_LABEL])


class MissingIssueError(urllib.error.URLError):
    pass


def read_issue_by_graphql(query: str, number: int) -> dict:
    owner, repo = REPOSITORY.split("/")
    variables = {"owner": owner, "repo": repo, "number": number}
    body = json.dumps({"query": query, "variables": variables}).encode()
    request = urllib.request.Request(
        GRAPHQL, method="POST", headers={"Authorization": f"Bearer {TOKEN}"}, data=body)
    answer = json.loads(OPENER.open(request).read())
    # GraphQL 은 실패해도 HTTP 200 으로 답한다
    if answer.get("errors"):
        if all(error.get("type") == "NOT_FOUND" for error in answer["errors"]):
            raise MissingIssueError(f"이슈 #{number} 가 없어요")
        raise urllib.error.URLError(f"GraphQL 오류: {answer['errors']}")
    return answer["data"]["repository"]["issue"]


# 이름 끝의 [bot] 을 REST 는 붙이고 GraphQL 은 붙이지 않는다
def is_bot_login(login: str) -> bool:
    return login.removesuffix("[bot]") == BOT_LOGIN.removesuffix("[bot]")


# 지워진 계정은 None 으로 온다
def is_bot(user: dict | None) -> bool:
    return user is not None and is_bot_login(user["login"])


def read_time(text: str) -> datetime:
    return datetime.fromisoformat(text.replace("Z", "+00:00"))


def is_still_working(labeled_at: datetime, now: datetime) -> bool:
    return now - labeled_at < WORKING_MAX_TIME
