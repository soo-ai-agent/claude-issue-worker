import urllib.parse

from github import REPOSITORY, read_list

ISSUE_BRANCH_START = "claude/issue-"


def has_open_pr(issue_number: int) -> bool:
    return len(get_prs(issue_number, "open")) > 0


def get_merged_prs(issue_number: int) -> list[dict]:
    return [pr for pr in get_prs(issue_number, "closed") if pr["merged_at"] is not None]


def get_prs(issue_number: int, state: str) -> list[dict]:
    owner = REPOSITORY.split("/")[0]
    head = urllib.parse.quote(f"{owner}:{ISSUE_BRANCH_START}{issue_number}", safe="")
    return read_list(f"pulls?head={head}&state={state}&per_page=100")


# 포크와 사람 브랜치의 PR 은 건드리지 않는다
def is_engine_pr(pr: dict) -> bool:
    head_repository = pr["head"]["repo"]  # 지워진 포크면 None 이다
    if head_repository is None or head_repository["full_name"] != REPOSITORY:
        return False
    branch = pr["head"]["ref"]
    return branch.startswith(ISSUE_BRANCH_START) and branch.removeprefix(ISSUE_BRANCH_START).isdigit()


def get_issue_number(engine_pr: dict) -> int:
    return int(engine_pr["head"]["ref"].removeprefix(ISSUE_BRANCH_START))
