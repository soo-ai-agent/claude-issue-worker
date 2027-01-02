import re
import sys
import urllib.error
from datetime import datetime
from typing import NamedTuple
from zoneinfo import ZoneInfo

from github import LIMIT_LABEL, REPOSITORY, change, get_all_pages, mark_working, read_list, remove_label, write_comment
from notes import DONE_SENTENCES, is_bot, set_step_label, write_stop_comment

# 예: <!-- claude-resume at=1797000000 run=123 -->
# 줄 머리에서만 읽는다. 일꾼 보고에 붙는 diff 의 줄은 +, -, 빈칸으로 시작해 표시가 되지 못한다
RESUME_MARK = re.compile(r"^<!-- claude-resume at=(\d+) run=(\d+) -->", re.M)


class ResumeMark(NamedTuple):
    reset_epoch: int
    run_id: int


def resume_if_reset(item: dict, now: datetime, time_zone: ZoneInfo) -> None:
    number = item["number"]
    mark = find_resume_mark(get_all_pages(f"issues/{number}/comments"))
    if mark is None:
        print(f"#{number}: 한도 라벨이 있지만 재개 표시가 없어요 — 라벨만 떼요", file=sys.stderr)
        remove_label(number, LIMIT_LABEL)
        DONE_SENTENCES.append(f"#{number} 에 남아 있던 사용량 한도 라벨을 뗐어요.")
        return

    if now.timestamp() < mark.reset_epoch:
        reset_at = datetime.fromtimestamp(mark.reset_epoch, time_zone).strftime("%m-%d %H:%M")
        print(f"#{number}: 한도 리셋 시각 {reset_at} 전이라 기다려요", file=sys.stderr)
        DONE_SENTENCES.append(f"#{number} 의 사용량 한도가 풀리기를 기다렸어요.")
        return

    try:
        change("POST", f"actions/runs/{mark.run_id}/rerun")
    except urllib.error.HTTPError as error:
        # 잠깐의 서버 오류나 요청 한도면 라벨을 남겨 다음 지켜보기 때 다시 돌린다
        if error.code >= 500 or error.code == 429:
            raise
        stop_resume(item, mark.run_id, error.code)
        return
    # 다시 도는 일꾼이 뜨기 전에 착수가 다른 이슈를 시작하지 않게 한도 라벨보다 먼저 붙인다
    if "pull_request" not in item:
        mark_working(number)
    remove_label(number, LIMIT_LABEL)
    write_comment(number, f"▶️ 사용량 한도가 풀려 멈췄던 실행을 다시 돌려요 — 실행 {mark.run_id}")
    print(f"#{number}: 한도 리셋 시각이 지나 다시 돌렸어요 — run {mark.run_id}", file=sys.stderr)
    DONE_SENTENCES.append(f"사용량 한도로 멈췄던 #{number} 의 일을 다시 돌렸어요.")


def stop_resume(item: dict, run_id: int, error_code: int) -> None:
    number = item["number"]
    is_pr = "pull_request" in item
    # 착수는 이슈의 코멘트만 읽는다
    place = "이 PR 의 이슈에(PR 말고)" if is_pr else "이 이슈에"
    print(f"⚠ #{number}: run {run_id} 을 다시 돌리지 못했어요({error_code}) — 사람에게 넘겨요", file=sys.stderr)
    write_stop_comment(number, "사용량 한도가 풀렸지만 멈췄던 실행을 다시 돌리지 못했어요.",
                       why=f"GitHub 이 실행 {run_id} 을 다시 돌리기를 거절했어요({error_code}).",
                       what_person_should_do=f"멈춘 일이 다시 시작하도록 {place} 「다시 해 주세요」라고 코멘트를 남겨 주세요.")
    if is_pr:
        set_step_label(number, "claude-halted")
    else:
        halt_open_pr(number)
    remove_label(number, LIMIT_LABEL)
    DONE_SENTENCES.append(f"#{number} 의 멈춘 일을 다시 돌리지 못해 사람에게 넘겼어요.")


# 멈춘 일이 올리다 만 커밋이 PR 에 있을 수 있다. 그대로 두면 확인받지 않은 채 통과로 넘어간다
def halt_open_pr(issue_number: int) -> None:
    owner = REPOSITORY.split("/")[0]
    for pr in read_list(f"pulls?head={owner}:claude/issue-{issue_number}&state=open"):
        set_step_label(pr["number"], "claude-halted")


# 사람이 쓴 표시는 믿지 않는다
def find_resume_mark(comments: list[dict]) -> ResumeMark | None:
    for comment in reversed(comments):
        if not is_bot(comment["user"]):
            continue
        found = RESUME_MARK.search(comment["body"])
        if found:
            return ResumeMark(int(found.group(1)), int(found.group(2)))
    return None
