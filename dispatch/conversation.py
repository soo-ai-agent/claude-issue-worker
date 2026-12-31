import re

from issues import Comment, Issue

START_MARK = "🤖 착수했어요"
QUESTION_MARK = "❓ 착수 전에 확인할게요"

ANY_TITLE = re.compile(r"\s*#{1,6}\s")  # 예: "## 할 일"
DONE_TITLE = re.compile(r"\s*#{1,6}\s*완료\s*기준\s*")  # 예: "## 완료 기준"
LIST_ITEM = re.compile(r"\s*[-*]\s*(\[.\])?\s*(.*)")  # 예: "- [ ] 버튼이 보인다"

# 대시보드와 일꾼의 shared/request-options.sh 가 같은 형식을 쓴다. 글의 맨 끝에만 온다
# 예: "<!-- claude-options model=opus effort=high skills=review -->"
REQUEST_OPTIONS = re.compile(r"\s*<!-- claude-options ([^\n]*?) -->\s*\Z")

MAX_COMMENTS_IN_PROMPT = 10
# 워크플로 입력은 6만 5천 자까지다
MAX_NEW_HUMAN_COMMENTS_IN_PROMPT = 20
MAX_COMMENT_LENGTH = 2000


# 결과나 실패 코멘트는 기준점이 아니다. 작업 중에 단 코멘트도 놓치지 않기 위해서다
def get_comments_after_start(comments: tuple[Comment, ...]) -> tuple[Comment, ...]:
    comments_after_mark = comments
    for index, comment in enumerate(comments):
        if comment.from_agent and comment.body.startswith((START_MARK, QUESTION_MARK)):
            comments_after_mark = comments[index + 1:]
    return comments_after_mark


def has_human_reply(comments: tuple[Comment, ...]) -> bool:
    return any(not comment.from_agent for comment in get_comments_after_start(comments))


def has_done_checklist(issue: Issue) -> bool:
    if has_done_checklist_in_text(issue.body):
        return True
    for comment in issue.comments:
        if not comment.from_agent and has_done_checklist_in_text(comment.body):
            return True
    return False


def has_done_checklist_in_text(text: str) -> bool:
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


def make_issue_prompt(issue: Issue) -> str:
    prompt = make_issue_text(issue)
    options = make_request_options(issue)
    if options == "":
        return prompt
    return f"{prompt}\n\n{options}"


def make_request_options(issue: Issue) -> str:
    choices = pick_latest_choices(issue)
    skills = collect_new_skills(issue)
    if skills:
        choices.append(f"skills={','.join(skills)}")
    if not choices:
        return ""
    return f"<!-- claude-options {' '.join(choices)} -->"


def pick_latest_choices(issue: Issue) -> list[str]:
    human_texts = [issue.body]
    human_texts += [comment.body for comment in issue.comments if not comment.from_agent]
    latest = {}
    for text in human_texts:
        for choice in read_request_options(text):
            if not choice.startswith("skills="):
                name = choice.split("=")[0]
                latest[name] = choice
    return list(latest.values())


def collect_new_skills(issue: Issue) -> list[str]:
    new_comments = get_comments_after_start(issue.comments)
    new_texts = [comment.body for comment in new_comments if not comment.from_agent]
    is_first_request = len(new_comments) == len(issue.comments)
    if is_first_request:
        new_texts.append(issue.body)
    skills = []
    for text in new_texts:
        for choice in read_request_options(text):
            if choice.startswith("skills="):
                skills += choice.removeprefix("skills=").split(",")
    return list(dict.fromkeys(skills))


def read_request_options(text: str) -> list[str]:
    found = REQUEST_OPTIONS.search(text)
    return found.group(1).split() if found else []


def make_issue_text(issue: Issue) -> str:
    prompt = f"{issue.title}\n\n{remove_request_options(issue.body)}".strip()
    if not issue.comments:
        return prompt
    lines = ["", "", "## 이슈 대화 (오래된 순, 아래가 최신)", ""]
    for comment in pick_comments_for_prompt(issue.comments):
        who = "에이전트" if comment.from_agent else f"사람({comment.login})"
        lines += [f"**{who}**:", remove_request_options(comment.body)[:MAX_COMMENT_LENGTH], ""]
    return prompt + "\n".join(lines).rstrip()


def remove_request_options(text: str) -> str:
    return REQUEST_OPTIONS.sub("", text)


def pick_comments_for_prompt(comments: tuple[Comment, ...]) -> list[Comment]:
    # 이번에 반영할 요청이라, 뒤에 엔진 코멘트가 많이 끼어도 빠지지 않게 최근 코멘트와 따로 고른다
    after_start = get_comments_after_start(comments)
    human_requests = [comment for comment in after_start if not comment.from_agent]
    human_requests = human_requests[-MAX_NEW_HUMAN_COMMENTS_IN_PROMPT:]
    recent_comments = comments[-MAX_COMMENTS_IN_PROMPT:]

    chosen = []
    for comment in comments:
        # 같은 글이 두 번 달렸을 수 있어 == 대신 is 로 견준다
        if any(comment is kept for kept in (*recent_comments, *human_requests)):
            chosen.append(comment)
    return chosen
