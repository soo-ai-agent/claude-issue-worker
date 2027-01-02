import re
import sys
import urllib.error
from datetime import datetime
from zoneinfo import ZoneInfo

from github import LIMIT_LABEL, REPOSITORY, call_github_api, get_all_pages, mark_working, write_comment
from notes import DID, is_bot, set_step_label, write_stop_comment

# 예: <!-- claude-resume at=1797000000 run=123 -->
# 줄 머리에서만 읽는다. 일꾼 보고에 붙는 diff 의 줄은 +, -, 빈칸으로 시작해 표시가 되지 못한다
RESUME_MARK = re.compile(r"^<!-- claude-resume at=(\d+) run=(\d+) -->", re.M)


def resume_if_reset(item: dict, now: datetime, time_zone: ZoneInfo):
    number = item["number"]
    mark = find_resume_mark(get_all_pages(f"issues/{number}/comments"))
    if mark is None:
        print(f"#{number}: 한도 라벨이 있지만 재개 표시가 없어요 — 라벨만 떼요", file=sys.stderr)
        call_github_api(f"issues/{number}/labels/{LIMIT_LABEL}", method="DELETE")
        DID.append(f"#{number} 에 남아 있던 사용량 한도 라벨을 뗐어요.")
        return

    reset_epoch, run_id = mark
    if now.timestamp() < reset_epoch:
        reset_at = datetime.fromtimestamp(reset_epoch, time_zone).strftime("%m-%d %H:%M")
        print(f"#{number}: 한도 리셋 시각 {reset_at} 전이라 기다려요", file=sys.stderr)
        DID.append(f"#{number} 의 사용량 한도가 풀리기를 기다렸어요.")
        return

    try:
        call_github_api(f"actions/runs/{run_id}/rerun", method="POST")
    except urllib.error.HTTPError as error:
        # 잠깐의 서버 오류나 요청 한도면 라벨을 남겨 다음 지켜보기 때 다시 돌린다
        if error.code >= 500 or error.code == 429:
            raise
        stop_resume(item, run_id, error.code)
        return
    # 다시 도는 일꾼이 뜨기 전에 착수가 다른 이슈를 시작하지 않게 한도 라벨보다 먼저 붙인다
    if "pull_request" not in item:
        mark_working(number)
    call_github_api(f"issues/{number}/labels/{LIMIT_LABEL}", method="DELETE")
    write_comment(number, f"▶️ 사용량 한도가 풀려 멈췄던 실행을 다시 돌려요 — 실행 {run_id}")
    print(f"#{number}: 한도 리셋 시각이 지나 다시 돌렸어요 — run {run_id}", file=sys.stderr)
    DID.append(f"사용량 한도로 멈췄던 #{number} 의 일을 다시 돌렸어요.")


def stop_resume(item: dict, run_id: int, error_code: int):
    number = item["number"]
    print(f"⚠ #{number}: run {run_id} 을 다시 돌리지 못했어요({error_code}) — 사람에게 넘겨요", file=sys.stderr)
    write_stop_comment(number, "사용량 한도가 풀렸지만 멈췄던 실행을 다시 돌리지 못했어요.",
                       why=f"GitHub 이 실행 {run_id} 을 다시 돌리기를 거절했어요({error_code}).",
                       what_person_should_do="이슈에 「다시 해 주세요」라고 코멘트를 남기거나, PR 이 있으면 대시보드의 이 이슈 "
                                             "화면에서 「테스트와 리뷰 다시 돌리기」를 눌러 주세요.")
    if "pull_request" in item:
        set_step_label(number, "claude-halted")
    else:
        halt_open_pr(number)
    call_github_api(f"issues/{number}/labels/{LIMIT_LABEL}", method="DELETE")
    DID.append(f"#{number} 의 멈춘 일을 다시 돌리지 못해 사람에게 넘겼어요.")


# 멈춘 일이 올리다 만 커밋이 PR 에 있을 수 있다. 그대로 두면 확인받지 않은 채 통과로 넘어간다
def halt_open_pr(issue_number: int):
    owner = REPOSITORY.split("/")[0]
    for pr in call_github_api(f"pulls?head={owner}:claude/issue-{issue_number}&state=open"):
        set_step_label(pr["number"], "claude-halted")


# 사람이 쓴 표시는 믿지 않는다
def find_resume_mark(comments: list[dict]) -> tuple[int, int] | None:
    for comment in reversed(comments):
        if not is_bot(comment):
            continue
        found = RESUME_MARK.search(comment.get("body") or "")
        if found:
            return int(found.group(1)), int(found.group(2))
    return None
