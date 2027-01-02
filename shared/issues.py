import functools
import urllib.error
import urllib.parse
from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime, timezone

from github import (LIMIT_LABEL, WORKING_LABEL, MissingIssueError, call_github_api, is_bot_login, is_still_working, read_issue_by_graphql,
                    read_time)

CLAUDE_LABEL = "claude"
START_MARK = "🤖 착수했어요"
QUESTION_MARK = "❓ 착수 전에 확인할게요"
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
    login: str
    from_agent: bool
    body: str


@dataclass(frozen=True)
class Issue:
    number: int
    title: str
    body: str
    labels: tuple[str, ...]
    comments: tuple[Comment, ...]
    working_since: datetime | None


def download_issue(number: int) -> dict:
    return read_issue_by_graphql(ISSUE_QUERY, number)


# 공개 저장소는 누구나 글을 쓰고, 쓰기 권한 없이 라벨을 붙이거나 남의 글을 고칠 수 있는 역할이 있다.
# 그래서 글마다 마지막으로 쓴 사람의 권한을 본다
def read_issue(raw: dict, can_write: Callable[[str], bool]) -> Issue | None:
    events = raw["timelineItems"]["nodes"]
    labels = get_label_names(raw)

    if not is_writer(get_last_labeler(events, CLAUDE_LABEL), can_write):
        return None

    title = ""
    if is_writer(get_last_title_writer(raw), can_write):
        title = raw["title"]

    body = ""
    if is_writer(get_last_writer(raw), can_write):
        body = raw["body"]

    comments = pick_trusted_comments(raw, can_write)

    return Issue(raw["number"], title, body, labels, tuple(comments), read_working_since(raw, can_write))


def read_working_since(raw: dict, can_write: Callable[[str], bool]) -> datetime | None:
    if WORKING_LABEL not in get_label_names(raw):
        return None
    events = raw["timelineItems"]["nodes"]
    labeler = get_last_labeler(events, WORKING_LABEL)
    if not is_agent(labeler) and not is_writer(labeler, can_write):
        return None
    return get_last_labeled_at(events, WORKING_LABEL)


def get_label_names(raw: dict) -> tuple[str, ...]:
    return tuple(label["name"] for label in raw["labels"]["nodes"])


def pick_trusted_comments(raw: dict, can_write: Callable[[str], bool]) -> list[Comment]:
    comments = []
    for node in raw["comments"]["nodes"]:
        writer = get_last_writer(node)
        if is_agent(writer):
            comments.append(Comment(writer, from_agent=True, body=node["body"]))
        elif is_writer(writer, can_write):
            comments.append(Comment(writer, from_agent=False, body=node["body"]))
    return comments


# 404 가 아닌 조회 실패는 그대로 올린다. 권한을 모르는 채로 착수하지 않기 위해서다
@functools.lru_cache(maxsize=None)
def can_write(login: str) -> bool:
    login_in_url = urllib.parse.quote(login, safe="")
    try:
        answer = call_github_api(f"collaborators/{login_in_url}/permission")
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


# 지워진 계정은 None 으로 온다
def get_login(actor: dict | None) -> str:
    if actor is None:
        return ""
    return actor["login"]


def get_last_writer(item: dict) -> str:
    if item["editor"] is not None:
        return get_login(item["editor"])
    return get_login(item["author"])


def get_last_title_writer(raw: dict) -> str:
    title_writer = get_login(raw["author"])
    for event in raw["timelineItems"]["nodes"]:
        if event["__typename"] == "RenamedTitleEvent":
            title_writer = get_login(event["actor"])
    return title_writer


def get_last_labeler(events: list[dict], label: str) -> str:
    event = find_last_label_event(events, label)
    if event is None:
        return ""
    return get_login(event["actor"])


def get_last_labeled_at(events: list[dict], label: str) -> datetime | None:
    event = find_last_label_event(events, label)
    if event is None:
        return None
    return read_time(event["createdAt"])


def find_last_label_event(events: list[dict], label: str) -> dict | None:
    last_event = None
    for event in events:
        if event["__typename"] == "LabeledEvent" and event["label"]["name"] == label:
            last_event = event
    return last_event


def is_working(issue: Issue, now: datetime) -> bool:
    return is_still_working(issue.working_since, now)


# 결과나 실패 코멘트는 기준점이 아니다. 작업 중에 단 코멘트도 놓치지 않기 위해서다
def get_comments_after_start(comments: tuple[Comment, ...]) -> tuple[Comment, ...]:
    comments_after_mark = comments
    for index, comment in enumerate(comments):
        if comment.from_agent and comment.body.startswith((START_MARK, QUESTION_MARK)):
            comments_after_mark = comments[index + 1:]
    return comments_after_mark


def has_human_reply(comments: tuple[Comment, ...]) -> bool:
    return any(not comment.from_agent for comment in get_comments_after_start(comments))


# 이슈를 닫거나 PR 을 병합하기 전에 부른다. 남은 일이 없으면 빈 글을 돌려준다
def find_remaining_work(number: int) -> str:
    try:
        raw = download_issue(number)
    except MissingIssueError:
        return ""
    if is_still_working(read_working_since(raw, can_write), datetime.now(timezone.utc)):
        return "작업 중이에요"
    # 착수와 watch 는 닫힌 이슈를 이어받지 않는다
    if raw["state"] != "OPEN":
        return ""
    if LIMIT_LABEL in get_label_names(raw):
        return "사용량 한도가 풀리기를 기다려요"
    if is_request_waiting(raw):
        return "새 요청이 차례를 기다려요"
    return ""


# 착수가 이어받지 않을 이슈의 글까지 세면 이슈와 PR 이 영영 멈춘다
def is_request_waiting(raw: dict) -> bool:
    if CLAUDE_LABEL not in get_label_names(raw):
        return False
    issue = read_issue(raw, can_write)
    return issue is not None and has_human_reply(issue.comments)
