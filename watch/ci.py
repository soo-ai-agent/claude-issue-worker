"""PR 의 CI 를 본다. 실패하면 일꾼에게 고쳐 달라고 하고, 통과하면 병합 관문으로 넘긴다."""
import sys
import urllib.error
from datetime import datetime

from gate import run_gate
from github import REPOSITORY_URL, all_pages, github_api, send_request, write_comment
from notes import DID, is_bot, set_step_label
from settings import setting_number

CI_FIX_TITLE = "## 🛠 CI 실패"
FAILED_CONCLUSIONS = ("failure", "timed_out", "cancelled", "action_required", "startup_failure")
MAX_LOGS = 3
LOG_LINES = 60
LOG_LINE_MAX_LENGTH = 300


def watch_ci(number: int, settings: dict[str, str], now: datetime):
    pr = github_api(f"pulls/{number}")
    sha = pr["head"]["sha"]
    # GitHub 의 CI 결과는 두 군데에 있다. Actions 는 검사(checks)에, 바깥 CI 는 커밋 상태(statuses)에도 남긴다
    checks = read_ci_checks(sha)
    statuses = github_api(f"commits/{sha}/status")["statuses"]
    result, failed = ci_result(checks, statuses)
    print(f"PR #{number}: CI {result} — 검사 {count_text(checks, statuses, failed)}", file=sys.stderr)

    if result == "failure":
        handle_ci_failure(pr, failed, settings)
    elif result == "success":
        run_gate(pr, settings, now)
    else:
        DID.append(f"PR #{number} 의 자동 검사가 끝나기를 기다렸어요.")


def read_ci_checks(sha: str) -> list[dict]:
    """이 커밋의 검사 가운데 엔진 워크플로(claude-*)의 것을 뺀 나머지. 엔진의 검사는 CI 로 치지 않는다."""
    runs = github_api(f"actions/runs?head_sha={sha}&per_page=100")["workflow_runs"]
    engine_run_ids = [run["id"] for run in runs if run["name"].startswith("claude")]
    checks = github_api(f"commits/{sha}/check-runs?per_page=100")["check_runs"]
    return [check for check in checks if not is_engine_check(check, engine_run_ids)]


def is_engine_check(check: dict, engine_run_ids: list[int]) -> bool:
    url = check.get("details_url") or ""
    return any(f"/actions/runs/{run_id}/" in url for run_id in engine_run_ids)


def ci_result(checks: list[dict], statuses: list[dict]) -> tuple[str, list[dict]]:
    """검사와 커밋 상태를 failure, pending, success 하나로 판정한다. 실패면 실패한 검사도 돌려준다.

    검사가 하나도 없으면 success 다.
    """
    failed = [check for check in checks if check["conclusion"] in FAILED_CONCLUSIONS]
    for status in statuses:
        if status["state"] in ("failure", "error"):
            failed.append({"name": status["context"], "html_url": status.get("target_url") or "", "id": None})
    if failed:
        return "failure", failed
    if any(check["status"] != "completed" for check in checks):
        return "pending", []
    if any(status["state"] == "pending" for status in statuses):
        return "pending", []
    return "success", []


def count_text(checks: list[dict], statuses: list[dict], failed: list[dict]) -> str:
    """예: 「성공 3 · 대기 1 · 실패 2」"""
    passed = [check for check in checks if check["conclusion"] == "success"]
    passed += [status for status in statuses if status["state"] == "success"]
    waiting = [check for check in checks if check["status"] != "completed"]
    waiting += [status for status in statuses if status["state"] == "pending"]
    text = f"성공 {len(passed)} · 대기 {len(waiting)}"
    if failed:
        text += f" · 실패 {len(failed)}"
    return text


def handle_ci_failure(pr: dict, failed: list[dict], settings: dict[str, str]):
    """일꾼에게 고쳐 달라고 한다. 이미 한도만큼 고쳤으면 멈추고 사람에게 넘긴다."""
    number = pr["number"]
    max_rounds = setting_number(settings, "CLAUDE_CI_FIX_MAX", 2)
    rounds = count_ci_fix_comments(all_pages(f"issues/{number}/comments"))
    failed_names = ", ".join(check["name"] for check in failed)

    if rounds >= max_rounds:
        print(f"PR #{number}: 멈춤 — 고치기를 이미 {rounds}/{max_rounds}번 해서 사람에게 넘겨요", file=sys.stderr)
        write_comment(number, "\n".join([
            f"⚠️ CI 자동 검사가 {rounds}번 고쳐도 통과하지 못해 멈췄어요.",
            "",
            f"- **왜**: 통과하지 못한 검사가 남았어요({failed_names}).",
            f"- **사람이 할 일**: 통과하지 못한 자동 검사({failed_names})를 어떻게 고칠지 이 PR 의 이슈에 코멘트로 알려 주세요.",
        ]))
        set_step_label(number, "claude-halted")
        DID.append(f"PR #{number} 은 자동 검사가 {rounds}번 고쳐도 통과하지 못해 사람에게 넘겼어요.")
        return

    round_text = f"{rounds + 1}/{max_rounds}"
    fix_request = ci_fix_request(failed, round_text)
    print(f"PR #{number}: 고치기 요청 {round_text} 을 보내요 ({failed_names})", file=sys.stderr)
    write_comment(number, fix_request)
    start_fix(pr, fix_request, settings)
    set_step_label(number, "claude-fixing")
    DID.append(f"PR #{number} 의 자동 검사가 실패해 일꾼에게 고쳐 달라고 했어요.")


def count_ci_fix_comments(comments: list[dict]) -> int:
    count = 0
    for comment in comments:
        body = comment.get("body") or ""
        if is_bot(comment) and body.startswith(CI_FIX_TITLE):
            count += 1
    return count


def ci_fix_request(failed: list[dict], round_text: str) -> str:
    """실패한 검사 이름과 로그 끝을 이은 글. 코멘트로도 남기고 일꾼에게도 넘긴다."""
    lines = [f"{CI_FIX_TITLE} ({round_text})", "", "PR 의 CI 가 실패했어요. 아래 실패만 고쳐 주세요.", ""]
    for check in failed:
        lines.append(f"- {check['name']}: {check.get('html_url') or ''}")
    for check in failed[:MAX_LOGS]:
        log = read_log_tail(check)
        if log:
            lines += ["", f"### {check['name']} 로그 끝", "", "````text", log, "````"]
    return "\n".join(lines)


def read_log_tail(check: dict) -> str:
    """검사의 로그 끝부분. GitHub Actions 의 검사가 아니거나 로그를 받지 못하면 빈 글이다."""
    url = check.get("details_url") or ""
    if check.get("id") is None or "/actions/runs/" not in url:
        return ""
    try:
        log = send_request(f"{REPOSITORY_URL}/actions/jobs/{check['id']}/logs").decode(errors="replace")
    except urllib.error.HTTPError:
        return ""
    last_lines = log.splitlines()[-LOG_LINES:]
    return "\n".join(line[:LOG_LINE_MAX_LENGTH] for line in last_lines)


def start_fix(pr: dict, fix_request: str, settings: dict[str, str]):
    """일꾼 워크플로의 수정 노드를 띄운다."""
    workflow = settings.get("CLAUDE_WORK_WORKFLOW", "claude-work.yml")
    inputs = {
        "node": "fix",
        "prompt": fix_request,
        "branch": pr["head"]["ref"],
        "context_type": "pr",
        "context_number": str(pr["number"]),
    }
    default_branch = github_api("")["default_branch"]
    github_api(f"actions/workflows/{workflow}/dispatches", method="POST",
               data={"ref": default_branch, "inputs": inputs})
