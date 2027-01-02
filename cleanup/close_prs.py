import urllib.error

from branch_prs import get_issue_number, is_engine_pr
from github import change, get_all_pages, read_one, write_comment
from issues import find_remaining_work


def close_prs_of_closed_issues() -> list[str]:
    prs = get_all_pages("pulls?state=open")
    print(f"열린 PR {len(prs)}개를 봐요")

    did = []
    for pr in prs:
        if not is_engine_pr(pr):
            continue
        number = pr["number"]
        reason = find_reason_to_keep(get_issue_number(pr))
        if reason:
            print(f"PR #{number}: 그대로 둬요 — {reason}")
            continue
        close_pr(pr)
        did.append(f"이슈가 닫힌 PR #{number} 을 닫았어요.")
    return did


def find_reason_to_keep(issue_number: int) -> str:
    try:
        issue = read_one(f"issues/{issue_number}")
    except urllib.error.HTTPError:
        return f"이슈 #{issue_number} 를 읽지 못했어요"

    if issue["state"] != "closed":
        return f"이슈 #{issue_number} 가 열려 있어요"

    remaining_work = find_remaining_work(issue_number)
    if remaining_work:
        return f"이슈 #{issue_number}: {remaining_work}"
    return ""


def close_pr(pr: dict) -> None:
    number = pr["number"]
    branch = pr["head"]["ref"]
    issue_number = get_issue_number(pr)
    write_comment(number, f"🧹 연결된 이슈 #{issue_number} 가 닫혀 있어 PR 도 닫아요. 변경 내용은 이 PR 에 남아요.")
    change("PATCH", f"pulls/{number}", {"state": "closed"})
    change("DELETE", f"git/refs/heads/{branch}")
    print(f"PR #{number}: 이슈 #{issue_number} 가 닫혀 닫고 브랜치 {branch} 를 지웠어요")
