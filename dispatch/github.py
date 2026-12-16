"""GitHub API 와 이슈 대화 규칙. dispatch 가 씁니다. 표준 라이브러리만 씁니다.

읽기 규칙:
    에이전트는 쓰기 권한이 있는 사람이 마지막으로 쓴 글만 읽습니다.
    대상은 이슈 제목, 이슈 본문, 코멘트, claude 라벨을 붙인 사람입니다.
    GitHub 공개 저장소는 누구나 이슈와 코멘트를 쓰고, 쓰기 권한 없이 라벨을 붙이거나
    남의 글을 고칠 수 있는 역할이 있어서 "마지막으로 쓴 사람"의 권한을 봅니다.

이슈 대화 규칙:
    에이전트가 이슈에 다는 코멘트는 START_MARK 나 QUESTION_MARK 로 시작합니다.
    그 뒤에 쓰기 권한자가 코멘트를 달면 답이 온 것이고, 다시 착수할 차례입니다.
"""
import functools
import json
import os
import re
import urllib.error
import urllib.parse
import urllib.request
from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime, timedelta

API: str = os.environ.get("GITHUB_API_URL", "https://api.github.com")
GRAPHQL: str = os.environ.get("GITHUB_GRAPHQL_URL", f"{API}/graphql")
REPOSITORY: str = os.environ["GITHUB_REPOSITORY"]
TOKEN: str = os.environ["GITHUB_TOKEN"]
BOT_LOGIN: str = os.environ.get("CLAUDE_BOT_LOGIN", "github-actions")

START_MARK: str = "🤖 착수했어요"
QUESTION_MARK: str = "❓ 착수 전에 확인할게요"

CLAUDE_LABEL: str = "claude"
SENT_LABEL: str = "claude-sent"
WORKING_LABEL: str = "claude-working"
WORKING_MAX_TIME: timedelta = timedelta(hours=2)
SCHEDULE_SILENT_MAX_TIME: timedelta = timedelta(hours=1)

WRITE_PERMISSIONS: tuple[str, ...] = ("admin", "write")

MAX_COMMENTS_IN_PROMPT: int = 10
MAX_COMMENT_LENGTH: int = 2000

ISSUE_QUERY: str = """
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
    """읽어도 되는 코멘트 하나입니다.

    Attributes:
        login: 마지막으로 쓴 계정 이름.
        from_agent: 에이전트가 쓴 코멘트인지.
        body: 코멘트 본문.
    """

    login: str
    from_agent: bool
    body: str


@dataclass(frozen=True)
class Issue:
    """읽기 규칙을 통과한 글만 담은 이슈입니다.

    Attributes:
        number: 이슈 번호.
        title: 제목. 마지막으로 쓴 사람에게 쓰기 권한이 없으면 빈 문자열.
        body: 본문. 마지막으로 쓴 사람에게 쓰기 권한이 없으면 빈 문자열.
        labels: 지금 붙어 있는 라벨 이름.
        comments: 읽어도 되는 코멘트, 오래된 순.
        working_since: 작업 중 라벨이 마지막으로 붙은 시각. 라벨이 없거나 붙인 사람을 믿을 수 없으면 None.
    """

    number: int
    title: str
    body: str
    labels: tuple[str, ...]
    comments: tuple[Comment, ...]
    working_since: datetime | None


def github_api(path: str, data: dict | None = None, method: str = "GET"):
    """저장소 아래 REST 경로를 부릅니다.

    Args:
        path: 저장소 아래 경로. 빈 문자열이면 저장소 자체.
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


def download_issue(number: int) -> dict:
    """이슈 하나를 마지막으로 쓴 사람 정보와 함께 GraphQL 로 받습니다.

    Args:
        number: 이슈 번호.

    Returns:
        GraphQL 응답의 issue 객체.

    Raises:
        urllib.error.URLError: GraphQL 이 오류를 돌려준 경우.
    """
    owner, repo = REPOSITORY.split("/")
    variables: dict = {"owner": owner, "repo": repo, "number": number}
    request = urllib.request.Request(
        GRAPHQL, method="POST", headers={"Authorization": f"Bearer {TOKEN}"},
        data=json.dumps({"query": ISSUE_QUERY, "variables": variables}).encode())
    response: dict = json.loads(urllib.request.urlopen(request).read())
    if response.get("errors"):
        raise urllib.error.URLError(f"GraphQL 오류: {response['errors']}")
    return response["data"]["repository"]["issue"]


@functools.lru_cache(maxsize=None)
def can_write(login: str) -> bool:
    """계정에 저장소 쓰기 권한이 있는지 돌려줍니다.

    Args:
        login: 계정 이름.

    Returns:
        admin 이나 write 권한이면 True. 없는 계정(HTTP 404)은 False.

    Raises:
        urllib.error.HTTPError: 404 가 아닌 조회 실패. 부르는 쪽이 그 이슈를 착수하지 않게 하기 위해서입니다.
    """
    try:
        permission: str = github_api(f"collaborators/{urllib.parse.quote(login, safe='')}/permission")["permission"]
    except urllib.error.HTTPError as error:
        if error.code == 404:
            return False
        raise
    return permission in WRITE_PERMISSIONS


def is_agent(login: str) -> bool:
    """에이전트 계정인지 돌려줍니다.

    REST 는 이름 끝에 [bot] 을 붙이고 GraphQL 은 붙이지 않아 [bot] 을 떼고 비교합니다.

    Args:
        login: 계정 이름.

    Returns:
        BOT_LOGIN 과 같은 계정이면 True.
    """
    return login != "" and login.removesuffix("[bot]") == BOT_LOGIN.removesuffix("[bot]")


def login_of(actor: dict | None) -> str:
    """계정 이름을 돌려줍니다.

    Args:
        actor: GraphQL 의 계정 객체. 지워진 계정은 None.

    Returns:
        계정 이름. 지워진 계정은 빈 문자열.
    """
    if actor is None:
        return ""
    return actor["login"]


def last_writer(item: dict) -> str:
    """본문이나 코멘트를 마지막으로 쓴 계정을 돌려줍니다.

    Args:
        item: author 와 editor 가 있는 GraphQL 객체.

    Returns:
        고친 사람이 있으면 그 사람, 없으면 작성자.
    """
    if item["editor"] is not None:
        return login_of(item["editor"])
    return login_of(item["author"])


def read_issue(raw: dict, can_write: Callable[[str], bool]) -> Issue | None:
    """GraphQL 로 받은 이슈에서 읽어도 되는 글만 골라 냅니다.

    Args:
        raw: download_issue 가 돌려준 이슈.
        can_write: 계정에 쓰기 권한이 있는지 돌려주는 함수.

    Returns:
        읽기 규칙을 통과한 이슈. claude 라벨을 마지막으로 붙인 사람에게 쓰기 권한이 없으면
        이 이슈는 없는 것으로 다루려고 None.
    """
    events: list[dict] = raw["timelineItems"]["nodes"]
    label_names: list[str] = []
    for label in raw["labels"]["nodes"]:
        label_names.append(label["name"])
    labels: tuple[str, ...] = tuple(label_names)

    claude_labeler: str = last_labeler(events, CLAUDE_LABEL)
    if not is_writer(claude_labeler, can_write):
        return None

    title: str = ""
    if is_writer(last_title_writer(raw), can_write):
        title = raw["title"]

    body: str = ""
    if is_writer(last_writer(raw), can_write):
        body = raw["body"]

    comments: list[Comment] = trusted_comments(raw, can_write)

    working_since: datetime | None = None
    working_labeler: str = last_labeler(events, WORKING_LABEL)
    labeler_is_trusted: bool = is_agent(working_labeler) or is_writer(working_labeler, can_write)
    if WORKING_LABEL in labels and labeler_is_trusted:
        working_since = last_labeled_at(events, WORKING_LABEL)

    return Issue(number=raw["number"], title=title, body=body, labels=labels,
                 comments=tuple(comments), working_since=working_since)


def last_title_writer(raw: dict) -> str:
    """이슈 제목을 마지막으로 쓴 계정을 돌려줍니다.

    Args:
        raw: GraphQL 이슈 노드.

    Returns:
        제목을 마지막으로 바꾼 계정. 바꾼 적이 없으면 이슈를 만든 계정.
    """
    title_writer: str = login_of(raw["author"])
    for event in raw["timelineItems"]["nodes"]:
        if event["__typename"] == "RenamedTitleEvent":
            title_writer = login_of(event["actor"])
    return title_writer


def trusted_comments(raw: dict, can_write: Callable[[str], bool]) -> list[Comment]:
    """에이전트나 쓰기 권한이 있는 계정이 쓴 코멘트만 돌려줍니다.

    Args:
        raw: GraphQL 이슈 노드.
        can_write: 계정에 쓰기 권한이 있는지 돌려주는 함수.

    Returns:
        믿을 수 있는 코멘트 목록. 순서는 그대로.
    """
    comments: list[Comment] = []
    for node in raw["comments"]["nodes"]:
        writer: str = last_writer(node)
        if is_agent(writer):
            comments.append(Comment(login=writer, from_agent=True, body=node["body"]))
        elif is_writer(writer, can_write):
            comments.append(Comment(login=writer, from_agent=False, body=node["body"]))
    return comments


def is_writer(login: str, can_write: Callable[[str], bool]) -> bool:
    """계정에 쓰기 권한이 있는지 돌려줍니다.

    Args:
        login: 계정 이름. 지워진 계정이면 빈 문자열.
        can_write: 계정에 쓰기 권한이 있는지 돌려주는 함수.

    Returns:
        계정이 있고 쓰기 권한이 있으면 True.
    """
    if login == "":
        return False
    return can_write(login)


def last_labeler(events: list[dict], label: str) -> str:
    """라벨을 마지막으로 붙인 계정을 돌려줍니다.

    Args:
        events: 이슈 타임라인 기록.
        label: 라벨 이름.

    Returns:
        계정 이름. 기록이 없으면 빈 문자열.
    """
    labeler: str = ""
    for event in events:
        if event["__typename"] == "LabeledEvent" and event["label"]["name"] == label:
            labeler = login_of(event["actor"])
    return labeler


def last_labeled_at(events: list[dict], label: str) -> datetime | None:
    """라벨이 마지막으로 붙은 시각을 돌려줍니다.

    Args:
        events: 이슈 타임라인 기록.
        label: 라벨 이름.

    Returns:
        붙은 시각. 기록이 없으면 None.
    """
    labeled_at: datetime | None = None
    for event in events:
        if event["__typename"] == "LabeledEvent" and event["label"]["name"] == label:
            labeled_at = datetime.fromisoformat(event["createdAt"].replace("Z", "+00:00"))
    return labeled_at


def is_working(issue: Issue, now: datetime) -> bool:
    """일꾼이 이 이슈를 작업 중인지 돌려줍니다.

    일꾼이 시간 초과로 죽으면 라벨을 떼지 못합니다. 그 라벨이 다음 이슈를 영영 막지 않게
    붙은 지 WORKING_MAX_TIME 이 지나면 작업 중이 아닌 것으로 봅니다.

    Args:
        issue: 볼 이슈.
        now: 지금 시각.

    Returns:
        작업 중 라벨이 붙은 지 WORKING_MAX_TIME 안이면 True.
    """
    if issue.working_since is None:
        return False
    return now - issue.working_since < WORKING_MAX_TIME


def read_time(text: str) -> datetime:
    """GitHub 이 준 시각 글자를 시각으로 바꿉니다.

    Args:
        text: ISO 8601 시각. 끝이 Z 이거나 +09:00 같은 시간대.

    Returns:
        시간대가 있는 시각.
    """
    return datetime.fromisoformat(text.replace("Z", "+00:00"))


def last_schedule_run_at(workflow_file: str) -> datetime:
    """이 워크플로가 예약으로 마지막에 돈 시각을 돌려줍니다.

    Args:
        workflow_file: 워크플로 파일 이름. 예: claude-dispatch.yml

    Returns:
        마지막 예약 실행 시각. 예약으로 돈 적이 없으면 워크플로를 만든 시각.
    """
    runs: list[dict] = github_api(f"actions/workflows/{workflow_file}/runs?event=schedule&per_page=1")["workflow_runs"]
    if runs:
        return read_time(runs[0]["created_at"])
    return read_time(github_api(f"actions/workflows/{workflow_file}")["created_at"])


def schedule_warning(event_name: str, last_run_at: datetime, now: datetime) -> str:
    """예약 실행이 끊겼으면 사람에게 보일 경고 문장을 돌려줍니다.

    예약으로 돈 실행은 예약이 살아 있다는 뜻이라 보지 않습니다.
    사람이 손으로 띄운 실행에서만 마지막 예약 실행이 언제였는지 봅니다.

    Args:
        event_name: 이 실행을 띄운 이벤트. schedule 이나 workflow_dispatch.
        last_run_at: last_schedule_run_at 이 돌려준 시각.
        now: 지금 시각.

    Returns:
        경고 문장. 예약이 살아 있으면 빈 문자열.
    """
    if event_name == "schedule":
        return ""
    silent_time: timedelta = now - last_run_at
    if silent_time <= SCHEDULE_SILENT_MAX_TIME:
        return ""
    silent_minutes: int = int(silent_time.total_seconds() // 60)
    return (f"⚠ 예약 실행이 {silent_minutes}분째 없어요. 지금은 사람이 claude-dispatch 를 띄울 때만 이슈를 확인해요. "
            "Actions 탭의 claude-dispatch 에서 예약이 꺼져 있는지 확인해 주세요.")


def human_replied(comments: tuple[Comment, ...]) -> bool:
    """마지막 "착수했어요" 나 "확인할게요" 뒤에 쓰기 권한자의 코멘트가 있는지 돌려줍니다.

    결과 코멘트나 실패 코멘트는 기준점이 아닙니다. 작업 중에 단 코멘트도 놓치지 않기 위해서입니다.

    Args:
        comments: 읽어도 되는 코멘트, 오래된 순.

    Returns:
        기준점 뒤에 사람 코멘트가 있으면 True. 기준점이 없으면 대화 전체를 봅니다.
    """
    comments_after_agent: tuple[Comment, ...] = comments
    for index, comment in enumerate(comments):
        if comment.from_agent and comment.body.startswith((START_MARK, QUESTION_MARK)):
            comments_after_agent = comments[index + 1:]
    for comment in comments_after_agent:
        if not comment.from_agent:
            return True
    return False


def has_done_checklist(issue: Issue) -> bool:
    """완료 기준이 적혀 있는지 돌려줍니다.

    Args:
        issue: 볼 이슈.

    Returns:
        본문이나 쓰기 권한자의 코멘트에 항목이 하나 이상 있는 "## 완료 기준" 절이 있으면 True.
    """
    texts: list[str] = [issue.body]
    for comment in issue.comments:
        if not comment.from_agent:
            texts.append(comment.body)
    for text in texts:
        if text_has_done_checklist(text):
            return True
    return False


def text_has_done_checklist(text: str) -> bool:
    """글에 항목이 하나 이상 있는 "## 완료 기준" 절이 있는지 돌려줍니다.

    Args:
        text: 이슈 본문이나 코멘트.

    Returns:
        완료 기준 제목 아래에 내용이 있는 목록 항목이 있으면 True.
    """
    in_done_section: bool = False
    for line in text.splitlines():
        line_is_title: bool = re.match(r"\s*#{1,6}\s", line) is not None
        if line_is_title:
            in_done_section = re.fullmatch(r"\s*#{1,6}\s*완료\s*기준\s*", line) is not None
            continue
        if not in_done_section:
            continue
        list_item: re.Match[str] | None = re.fullmatch(r"\s*[-*]\s*(\[.\])?\s*(.*)", line)
        if list_item is None:
            continue
        item_text: str = list_item.group(2).strip()
        if item_text != "":
            return True
    return False


def issue_prompt(issue: Issue) -> str:
    """일꾼에게 줄 작업 지시를 만듭니다.

    Args:
        issue: 착수할 이슈.

    Returns:
        제목, 본문, 최근 대화 순으로 이은 글.
    """
    prompt: str = f"{issue.title}\n\n{issue.body}".strip()
    if not issue.comments:
        return prompt
    lines: list[str] = ["", "", "## 이슈 대화 (오래된 순, 아래가 최신)", ""]
    for comment in issue.comments[-MAX_COMMENTS_IN_PROMPT:]:
        who: str = f"사람({comment.login})"
        if comment.from_agent:
            who = "에이전트"
        lines += [f"**{who}**:", comment.body[:MAX_COMMENT_LENGTH], ""]
    return prompt + "\n".join(lines).rstrip()
