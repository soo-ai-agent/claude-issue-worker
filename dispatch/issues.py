"""이슈를 받아 읽어도 되는 글만 골라 낸다.

읽기 규칙:
    쓰기 권한이 있는 사람이 마지막으로 쓴 글만 읽는다.
    대상은 이슈 제목, 이슈 본문, 코멘트, claude 라벨을 붙인 사람이다.
    공개 저장소는 누구나 이슈와 코멘트를 쓰고, 쓰기 권한 없이 라벨을 붙이거나 남의 글을 고칠 수 있는
    역할이 있어서 "마지막으로 쓴 사람"의 권한을 본다.
"""
import functools
import urllib.error
import urllib.parse
from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime

from github import WORKING_LABEL, github_api, is_bot_login, is_still_working, read_issue_by_graphql, read_time

CLAUDE_LABEL = "claude"
WRITE_PERMISSIONS = ("admin", "write")

# 글을 고친 사람(editor)은 REST 가 알려 주지 않아 GraphQL 로 읽는다
ISSUE_QUERY = """
query($owner: String!, $repo: String!, $number: Int!) {
  repository(owner: $owner, name: $repo) {
    issue(number: $number) {
      number title body state
      author { login }
      editor { login }
      labels(first: 50) { nodes { name } }
      comments(last: 100) { nodes { body author { login } editor { login } } }
      timelineItems(last: 100, itemTypes: [LABELED_EVENT, RENAMED_TITLE_EVENT]) {
        nodes {
          __typename
          ... on LabeledEvent { createdAt actor { login } label { name } }
          ... on RenamedTitleEvent { createdAt actor { login } }
        }
      }
    }
  }
}
"""


@dataclass(frozen=True)
class Comment:
    """읽어도 되는 코멘트 하나."""

    login: str  # 마지막으로 쓴 계정
    from_agent: bool  # 엔진이 쓴 코멘트인지
    body: str


@dataclass(frozen=True)
class Issue:
    """읽기 규칙을 통과한 글만 담은 이슈."""

    number: int
    title: str  # 마지막으로 쓴 사람에게 쓰기 권한이 없으면 빈 글
    body: str  # 마지막으로 쓴 사람에게 쓰기 권한이 없으면 빈 글
    labels: tuple[str, ...]
    comments: tuple[Comment, ...]  # 오래된 순
    working_since: datetime | None  # 작업 중 라벨이 마지막으로 붙은 시각. 라벨이 없거나 붙인 사람을 믿을 수 없으면 None


def download_issue(number: int) -> dict:
    return read_issue_by_graphql(ISSUE_QUERY, number)


def read_issue(raw: dict, can_write: Callable[[str], bool]) -> Issue | None:
    """download_issue 가 받은 이슈에서 읽어도 되는 글만 골라 낸다.

    claude 라벨을 마지막으로 붙인 사람에게 쓰기 권한이 없으면 이 이슈는 없는 것으로 다루려고 None 을 돌려준다.
    """
    events = raw["timelineItems"]["nodes"]
    labels = tuple(label["name"] for label in raw["labels"]["nodes"])

    if not is_writer(last_labeler(events, CLAUDE_LABEL), can_write):
        return None

    title = ""
    if is_writer(last_title_writer(raw), can_write):
        title = raw["title"]

    body = ""
    if is_writer(last_writer(raw), can_write):
        body = raw["body"]

    comments = trusted_comments(raw, can_write)

    working_since = None
    working_labeler = last_labeler(events, WORKING_LABEL)
    labeler_is_trusted = is_agent(working_labeler) or is_writer(working_labeler, can_write)
    if labeler_is_trusted and WORKING_LABEL in labels:
        working_since = last_labeled_at(events, WORKING_LABEL)

    return Issue(raw["number"], title, body, labels, tuple(comments), working_since)


def trusted_comments(raw: dict, can_write: Callable[[str], bool]) -> list[Comment]:
    """엔진이나 쓰기 권한이 있는 사람이 마지막으로 쓴 코멘트만 돌려준다."""
    comments = []
    for node in raw["comments"]["nodes"]:
        writer = last_writer(node)
        if is_agent(writer):
            comments.append(Comment(writer, from_agent=True, body=node["body"]))
        elif is_writer(writer, can_write):
            comments.append(Comment(writer, from_agent=False, body=node["body"]))
    return comments


@functools.lru_cache(maxsize=None)
def can_write(login: str) -> bool:
    """계정에 저장소 쓰기 권한이 있는지. 없는 계정(HTTP 404)은 False 다.

    404 가 아닌 조회 실패는 그대로 올린다. 권한을 모르는 채로 그 이슈를 착수하지 않기 위해서다.
    """
    login_in_url = urllib.parse.quote(login, safe="")
    try:
        answer = github_api(f"collaborators/{login_in_url}/permission")
    except urllib.error.HTTPError as error:
        if error.code == 404:
            return False
        raise
    return answer["permission"] in WRITE_PERMISSIONS


def is_writer(login: str, can_write: Callable[[str], bool]) -> bool:
    if login == "":
        return False
    return can_write(login)


def is_agent(login: str) -> bool:
    return login != "" and is_bot_login(login)


def login_of(actor: dict | None) -> str:
    """지워진 계정은 None 으로 온다. 그때는 빈 글을 돌려준다."""
    if actor is None:
        return ""
    return actor["login"]


def last_writer(item: dict) -> str:
    """본문이나 코멘트를 마지막으로 쓴 계정. 고친 사람이 없으면 작성자다."""
    if item["editor"] is not None:
        return login_of(item["editor"])
    return login_of(item["author"])


def last_title_writer(raw: dict) -> str:
    """제목을 마지막으로 바꾼 계정. 바꾼 적이 없으면 이슈를 만든 계정이다."""
    title_writer = login_of(raw["author"])
    for event in raw["timelineItems"]["nodes"]:
        if event["__typename"] == "RenamedTitleEvent":
            title_writer = login_of(event["actor"])
    return title_writer


def last_labeler(events: list[dict], label: str) -> str:
    """라벨을 마지막으로 붙인 계정. 기록이 없으면 빈 글이다."""
    event = last_label_event(events, label)
    if event is None:
        return ""
    return login_of(event["actor"])


def last_labeled_at(events: list[dict], label: str) -> datetime | None:
    event = last_label_event(events, label)
    if event is None:
        return None
    return read_time(event["createdAt"])


def last_label_event(events: list[dict], label: str) -> dict | None:
    last_event = None
    for event in events:
        if event["__typename"] == "LabeledEvent" and event["label"]["name"] == label:
            last_event = event
    return last_event


def is_working(issue: Issue, now: datetime) -> bool:
    """일꾼이 이 이슈를 작업 중인지.

    정리(cleanup)의 is_working 과 다르다. 여기서는 라벨을 붙인 사람까지 믿을 수 있어야 작업 중으로 본다.
    """
    return is_still_working(issue.working_since, now)
