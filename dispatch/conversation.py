"""이슈에서 오간 말을 보고 착수할 차례인지 판단하고, 일꾼에게 줄 글을 만든다.

엔진이 착수하거나 물을 때 다는 코멘트는 START_MARK 나 QUESTION_MARK 로 시작한다.
그 뒤에 쓰기 권한자가 코멘트를 달면 답이 온 것이고, 다시 착수할 차례다.
"""
import re

from issues import Comment, Issue

START_MARK = "🤖 착수했어요"
QUESTION_MARK = "❓ 착수 전에 확인할게요"

ANY_TITLE = re.compile(r"\s*#{1,6}\s")  # 예: "## 할 일"
DONE_TITLE = re.compile(r"\s*#{1,6}\s*완료\s*기준\s*")  # 예: "## 완료 기준"
LIST_ITEM = re.compile(r"\s*[-*]\s*(\[.\])?\s*(.*)")  # 예: "- [ ] 버튼이 보인다". 두 번째 묶음이 항목의 글이다

# 사람이 대시보드에서 고른 모델, 노력, 스킬. 글의 맨 끝에만 온다. 일꾼의 shared/request-options.sh 가 읽는다
# 예: "<!-- claude-options model=opus effort=high skills=review -->"
REQUEST_OPTIONS = re.compile(r"\s*<!-- claude-options ([^\n]*?) -->\s*\Z")

MAX_COMMENTS_IN_PROMPT = 10
# 마지막 착수 뒤에 사람이 단 코멘트는 위 한도와 따로 이만큼까지 싣는다. 워크플로 입력은 6만 5천 자까지라 끝없이 실을 수는 없다
MAX_NEW_HUMAN_COMMENTS_IN_PROMPT = 20
MAX_COMMENT_LENGTH = 2000


def comments_after_start(comments: tuple[Comment, ...]) -> tuple[Comment, ...]:
    """마지막 "착수했어요" 나 "확인할게요" 뒤의 코멘트. 둘 다 없으면 대화 전체다.

    결과 코멘트나 실패 코멘트는 기준점이 아니다. 작업 중에 단 코멘트도 놓치지 않기 위해서다.
    """
    comments_after_mark = comments
    for index, comment in enumerate(comments):
        if comment.from_agent and comment.body.startswith((START_MARK, QUESTION_MARK)):
            comments_after_mark = comments[index + 1:]
    return comments_after_mark


def human_replied(comments: tuple[Comment, ...]) -> bool:
    return any(not comment.from_agent for comment in comments_after_start(comments))


def has_done_checklist(issue: Issue) -> bool:
    """본문이나 사람의 코멘트에 완료 기준이 적혀 있는지."""
    if text_has_done_checklist(issue.body):
        return True
    for comment in issue.comments:
        if not comment.from_agent and text_has_done_checklist(comment.body):
            return True
    return False


def text_has_done_checklist(text: str) -> bool:
    """「## 완료 기준」 제목 아래에 내용이 있는 목록 항목이 하나라도 있는지."""
    in_done_section = False
    for line in text.splitlines():
        if ANY_TITLE.match(line):
            in_done_section = DONE_TITLE.fullmatch(line) is not None
            continue
        if not in_done_section:
            continue
        item = LIST_ITEM.fullmatch(line)
        if item is not None and item.group(2).strip() != "":
            return True
    return False


def issue_prompt(issue: Issue) -> str:
    """제목, 본문, 최근 대화를 이어 일꾼에게 줄 작업 지시를 만든다. 사람이 고른 모델과 노력은 맨 끝 줄에 둔다."""
    prompt = issue_text(issue)
    options = request_options(issue)
    if options == "":
        return prompt
    return f"{prompt}\n\n{options}"


def request_options(issue: Issue) -> str:
    """일꾼에게 넘길 「고른 것」 한 줄. 고른 적이 없으면 빈 글이다.

    모델과 노력은 가장 나중에 고른 것이다. 스킬은 이번에 함께 넘기는 요청들이 부른 것을 모두 모은다.
    """
    human_texts = [issue.body, *(comment.body for comment in issue.comments if not comment.from_agent)]
    choices = [choice for text in human_texts for choice in read_request_options(text) if not choice.startswith("skills=")]
    latest = {choice.split("=")[0]: choice for choice in choices}

    new_comments = comments_after_start(issue.comments)
    new_texts = [comment.body for comment in new_comments if not comment.from_agent]
    if len(new_comments) == len(issue.comments):  # 아직 착수하지 않아 본문도 이번 요청이다
        new_texts.append(issue.body)
    skills = []
    for text in new_texts:
        for choice in read_request_options(text):
            if choice.startswith("skills="):
                skills += choice.removeprefix("skills=").split(",")

    parts = list(latest.values())
    if skills:
        parts.append(f"skills={','.join(dict.fromkeys(skills))}")
    return f"<!-- claude-options {' '.join(parts)} -->" if parts else ""


def read_request_options(text: str) -> list[str]:
    """글 끝에 붙은 「고른 것」. 예: ["model=opus", "skills=review"]"""
    found = REQUEST_OPTIONS.search(text)
    return found.group(1).split() if found else []


def issue_text(issue: Issue) -> str:
    prompt = f"{issue.title}\n\n{remove_request_options(issue.body)}".strip()
    if not issue.comments:
        return prompt
    lines = ["", "", "## 이슈 대화 (오래된 순, 아래가 최신)", ""]
    for comment in comments_for_prompt(issue.comments):
        who = "에이전트" if comment.from_agent else f"사람({comment.login})"
        lines += [f"**{who}**:", remove_request_options(comment.body)[:MAX_COMMENT_LENGTH], ""]
    return prompt + "\n".join(lines).rstrip()


def remove_request_options(text: str) -> str:
    return REQUEST_OPTIONS.sub("", text)


def comments_for_prompt(comments: tuple[Comment, ...]) -> list[Comment]:
    """최근 코멘트와, 마지막 착수 뒤에 사람이 단 코멘트를 오래된 순으로 돌려준다.

    착수 뒤에 사람이 단 코멘트는 이번에 반영할 요청이라, 그 뒤에 엔진 코멘트가 많이 끼어도 빠지지 않게 따로 싣는다.
    """
    after_start = comments_after_start(comments)
    human_requests = [comment for comment in after_start if not comment.from_agent]
    human_requests = human_requests[-MAX_NEW_HUMAN_COMMENTS_IN_PROMPT:]
    recent_comments = comments[-MAX_COMMENTS_IN_PROMPT:]

    chosen = []
    for comment in comments:
        # 같은 글이 두 번 달렸을 수 있어 글이 같은지가 아니라 그 코멘트 자체인지로 가린다
        if any(comment is kept for kept in (*recent_comments, *human_requests)):
            chosen.append(comment)
    return chosen
