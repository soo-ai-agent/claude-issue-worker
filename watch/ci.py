import sys
import urllib.error
from datetime import datetime
from typing import Literal

from gate import run_gate
from github import REPOSITORY_URL, WORK_WORKFLOW, change, get_all_pages, read_one, send_request, write_comment
from issues import find_remaining_work
from merge import read_issue_number
from notes import DONE_SENTENCES, is_bot, set_step_label, stop_pr
from settings import read_number_setting

# 일꾼이 앞선 실패를 찾는 제목(shared/next-role.sh 의 CI_FAILED_TITLE)과 같아야 한다
CI_FIX_TITLE = "## 🛠 CI 실패"
EVAL_RUN_NAME = "claude-eval"
CiResult = Literal["success", "failure", "pending"]
FAILED_CONCLUSIONS = ("failure", "timed_out", "cancelled", "action_required", "startup_failure")
MAX_LOGS = 3
LOG_LINES = 60
LOG_LINE_MAX_LENGTH = 300


def watch_ci(number: int, settings: dict[str, str], now: datetime) -> None:
    pr = read_one(f"pulls/{number}")
    remaining_work = find_remaining_issue_work(pr)
    if remaining_work:
        print(f"PR #{number}: 다음에 봐요 — {remaining_work}", file=sys.stderr)
        DONE_SENTENCES.append(f"PR #{number} 은 이슈에 남은 일이 끝나기를 기다렸어요.")
        return

    sha = pr["head"]["sha"]
    # Actions 는 검사(checks)에, 바깥 CI 는 커밋 상태(statuses)에도 결과를 남긴다
    checks = read_ci_checks(sha)
    statuses = read_one(f"commits/{sha}/status")["statuses"]
    result, failed = get_ci_result(checks, statuses)
    print(f"PR #{number}: CI {result} — 검사 {make_count_text(checks, statuses, failed)}", file=sys.stderr)

    if result == "failure":
        ask_ci_fix(pr, failed, settings)
    elif result == "success":
        run_gate(pr, settings, now)
    else:
        DONE_SENTENCES.append(f"PR #{number} 의 자동 검사가 끝나기를 기다렸어요.")


# 이 PR 에 커밋이 더 올라올 수 있어, 그 일이 끝나기 전에는 병합하지도 고치지도 않는다
def find_remaining_issue_work(pr: dict) -> str:
    issue_number = read_issue_number(pr)
    if issue_number is None:
        return ""
    return find_remaining_work(issue_number)


def read_ci_checks(sha: str) -> list[dict]:
    runs = read_one(f"actions/runs?head_sha={sha}&per_page=100")["workflow_runs"]
    # 다시 돌린 Eval 이 통과하면 앞선 실패와 취소는 보지 않는다. GitHub 은 새 실행부터 준다
    eval_run_ids = [run["id"] for run in runs if run["name"] == EVAL_RUN_NAME]
    engine_run_ids = [run["id"] for run in runs if is_engine_run(run)] + eval_run_ids[1:]
    checks = read_one(f"commits/{sha}/check-runs?per_page=100")["check_runs"]
    return [check for check in checks if not is_engine_check(check, engine_run_ids)]


# Eval 은 점수가 떨어진 PR 을 막는 검사라 CI 로 본다
def is_engine_run(run: dict) -> bool:
    return run["name"].startswith("claude") and run["name"] != EVAL_RUN_NAME


def is_engine_check(check: dict, engine_run_ids: list[int]) -> bool:
    url = check["details_url"] or ""
    return any(f"/actions/runs/{run_id}/" in url for run_id in engine_run_ids)


def get_ci_result(checks: list[dict], statuses: list[dict]) -> tuple[CiResult, list[dict]]:
    failed = [check for check in checks if check["conclusion"] in FAILED_CONCLUSIONS]
    for status in statuses:
        if status["state"] in ("failure", "error"):
            failed.append({"name": status["context"], "html_url": status["target_url"], "details_url": ""})
    if failed:
        return "failure", failed
    if any(check["status"] != "completed" for check in checks):
        return "pending", []
    if any(status["state"] == "pending" for status in statuses):
        return "pending", []
    return "success", []


def make_count_text(checks: list[dict], statuses: list[dict], failed: list[dict]) -> str:
    passed = [check for check in checks if check["conclusion"] == "success"]
    passed += [status for status in statuses if status["state"] == "success"]
    waiting = [check for check in checks if check["status"] != "completed"]
    waiting += [status for status in statuses if status["state"] == "pending"]
    text = f"성공 {len(passed)} · 대기 {len(waiting)}"
    if failed:
        text += f" · 실패 {len(failed)}"
    return text


def ask_ci_fix(pr: dict, failed: list[dict], settings: dict[str, str]) -> None:
    number = pr["number"]
    max_rounds = read_number_setting(settings, "CLAUDE_CI_FIX_MAX", 2)
    rounds = count_ci_fix_comments(get_all_pages(f"issues/{number}/comments"))
    failed_names = ", ".join(check["name"] for check in failed)

    if rounds >= max_rounds:
        print(f"PR #{number}: 멈춤 — 고치기를 이미 {rounds}/{max_rounds}번 해서 사람에게 넘겨요", file=sys.stderr)
        stop_pr(number, f"CI 자동 검사가 {rounds}번 고쳐도 통과하지 못해 멈췄어요.",
                why=f"통과하지 못한 검사가 남았어요({failed_names}).",
                what_person_should_do=f"통과하지 못한 자동 검사({failed_names})를 어떻게 고칠지 "
                                      "이 PR 의 이슈에 코멘트로 알려 주세요.")
        DONE_SENTENCES.append(f"PR #{number} 은 자동 검사가 {rounds}번 고쳐도 통과하지 못해 사람에게 넘겼어요.")
        return

    round_text = f"{rounds + 1}/{max_rounds}"
    fix_request = make_ci_fix_request(failed, round_text)
    print(f"PR #{number}: 고치기 요청 {round_text} 을 보내요 ({failed_names})", file=sys.stderr)
    # 일꾼을 띄운 뒤에 쓴다. 이 코멘트의 수가 고친 횟수라, 띄우지 못한 것까지 세지 않는다
    try:
        start_fix(pr, fix_request)
    except urllib.error.HTTPError as error:
        stop_pr(number, "CI 자동 검사가 실패했는데 일꾼을 다시 시작하지 못했어요.",
                why=f"통과하지 못한 검사가 있는데({failed_names}) 일꾼({WORK_WORKFLOW})을 띄우지 못했어요({error.code}).",
                what_person_should_do="일꾼이 다시 시작하도록 이 PR 의 이슈에 「다시 해 주세요」라고 코멘트를 남겨 주세요.")
        DONE_SENTENCES.append(f"PR #{number} 의 일꾼을 띄우지 못해 사람에게 넘겼어요.")
        return
    write_comment(number, fix_request)
    set_step_label(number, "claude-fixing")
    DONE_SENTENCES.append(f"PR #{number} 의 자동 검사가 실패해 일꾼에게 고쳐 달라고 했어요.")


def count_ci_fix_comments(comments: list[dict]) -> int:
    count = 0
    for comment in comments:
        if is_bot(comment["user"]) and comment["body"].startswith(CI_FIX_TITLE):
            count += 1
    return count


def make_ci_fix_request(failed: list[dict], round_text: str) -> str:
    lines = [f"{CI_FIX_TITLE} ({round_text})", "", "PR 의 CI 가 실패했어요. 아래 실패만 고쳐 주세요.", ""]
    for check in failed:
        lines.append(f"- {check['name']}: {check['html_url'] or ''}")
    for check in failed[:MAX_LOGS]:
        log = read_log_tail(check)
        if log:
            lines += ["", f"### {check['name']} 로그 끝", "", "````text", log, "````"]
    return "\n".join(lines)


def read_log_tail(check: dict) -> str:
    url = check["details_url"] or ""
    if "/actions/runs/" not in url:
        return ""
    try:
        log = send_request(f"{REPOSITORY_URL}/actions/jobs/{check['id']}/logs").decode(errors="replace")
    except urllib.error.HTTPError:
        return ""
    last_lines = drop_lines_after_error(log.splitlines())[-LOG_LINES:]
    return "\n".join(line[:LOG_LINE_MAX_LENGTH] for line in last_lines)


# 실패한 단계 뒤에도 보관과 정리 단계의 기록이 이어져, 끝에서만 자르면 실패한 까닭이 빠진다
def drop_lines_after_error(lines: list[str]) -> list[str]:
    for index in range(len(lines) - 1, -1, -1):
        if "##[error]" in lines[index]:
            return lines[:index + 1]
    return lines


def start_fix(pr: dict, fix_request: str) -> None:
    inputs = {
        "node": "fix",
        "prompt": fix_request,
        "branch": pr["head"]["ref"],
        "context_type": "pr",
        "context_number": str(pr["number"]),
    }
    default_branch = read_one("")["default_branch"]
    change("POST", f"actions/workflows/{WORK_WORKFLOW}/dispatches", {"ref": default_branch, "inputs": inputs})
