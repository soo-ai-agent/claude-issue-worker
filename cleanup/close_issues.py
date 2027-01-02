from branch_prs import get_merged_prs, has_open_pr
from github import change, get_all_pages, is_bot_login, write_comment
from issues import START_MARK, find_remaining_work


def close_merged_issues() -> list[str]:
    items = get_all_pages("issues?labels=claude,claude-sent&state=open")
    # 이슈 목록 API 는 PR 도 함께 돌려준다
    numbers = [item["number"] for item in items if "pull_request" not in item]
    print(f"착수한 열린 이슈 {len(numbers)}개를 봐요")

    did = []
    for number in numbers:
        reason = find_reason_to_keep(number)
        if reason:
            print(f"issue #{number}: 그대로 둬요 — {reason}")
            continue
        close_issue(number)
        did.append(f"일이 끝난 이슈 #{number} 를 닫았어요.")
    return did


def find_reason_to_keep(number: int) -> str:
    remaining_work = find_remaining_work(number)
    if remaining_work:
        return remaining_work
    if has_open_pr(number):
        return "열린 PR 이 있어요"

    merged_prs = get_merged_prs(number)
    if not merged_prs:
        return "병합된 PR 이 없어요"

    # 병합 뒤에 온 요청을 맡은 일꾼이 PR 없이 끝났으면 그 요청은 아직 남아 있다
    last_merged_at = max(pr["merged_at"] for pr in merged_prs)
    if has_started_after(number, last_merged_at):
        return "병합 뒤에 다시 착수했어요"
    return ""


def has_started_after(number: int, time: str) -> bool:
    for comment in get_all_pages(f"issues/{number}/comments"):
        if is_start_comment(comment) and comment["created_at"] > time:
            return True
    return False


def is_start_comment(comment: dict) -> bool:
    writer = comment["user"]  # 지워진 계정이면 None 이다
    if writer is None or not is_bot_login(writer["login"]):
        return False
    return comment["body"].startswith(START_MARK)


def close_issue(number: int) -> None:
    write_comment(number, "✅ 연결된 PR 이 머지되어 있어 이슈를 닫아요.")
    change("PATCH", f"issues/{number}", {"state": "closed"})
    print(f"issue #{number}: PR 이 병합돼 닫았어요")
