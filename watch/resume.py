"""사용량 한도로 멈춘 실행을 리셋 시각이 지나면 다시 돌린다."""
import re
import sys
from datetime import datetime
from zoneinfo import ZoneInfo

from github import all_pages, github_api, write_comment
from notes import DID, LIMIT_LABEL, is_bot

# 예: <!-- claude-resume at=1797000000 run=123 -->
# 줄 머리에서만 읽는다. 일꾼 보고에 붙는 diff 의 줄은 +, -, 빈칸으로 시작해 표시가 되지 못한다
RESUME_MARK = re.compile(r"^<!-- claude-resume at=(\d+) run=(\d+) -->", re.M)


def resume_if_reset(number: int, now: datetime, time_zone: ZoneInfo):
    mark = resume_mark(all_pages(f"issues/{number}/comments"))
    if mark is None:
        print(f"#{number}: 한도 라벨이 있지만 재개 표시가 없어요 — 라벨만 떼요", file=sys.stderr)
        github_api(f"issues/{number}/labels/{LIMIT_LABEL}", method="DELETE")
        return

    reset_epoch, run_id = mark
    if now.timestamp() < reset_epoch:
        reset_at = datetime.fromtimestamp(reset_epoch, time_zone).strftime("%m-%d %H:%M")
        print(f"#{number}: 한도 리셋 시각 {reset_at} 전이라 기다려요", file=sys.stderr)
        return

    github_api(f"actions/runs/{run_id}/rerun", method="POST")
    github_api(f"issues/{number}/labels/{LIMIT_LABEL}", method="DELETE")
    write_comment(number, f"▶️ 사용량 한도가 풀려 멈췄던 실행을 다시 돌려요 — 실행 {run_id}")
    print(f"#{number}: 한도 리셋 시각이 지나 다시 돌렸어요 — run {run_id}", file=sys.stderr)
    DID.append(f"사용량 한도로 멈췄던 #{number} 의 일을 다시 돌렸어요.")


def resume_mark(comments: list[dict]) -> tuple[int, int] | None:
    """엔진이 남긴 마지막 재개 표시에서 리셋 시각과 실행 번호를 읽는다. 사람이 쓴 표시는 믿지 않는다."""
    for comment in reversed(comments):
        if not is_bot(comment):
            continue
        found = RESUME_MARK.search(comment.get("body") or "")
        if found:
            return int(found.group(1)), int(found.group(2))
    return None
