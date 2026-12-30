import urllib.error

from github import add_labels, call_github_api, is_bot_login, write_comment

LIMIT_LABEL = "claude-limit"
CI_LABEL = "claude-ci"
STEP_LABELS = ("claude-testing", "claude-reviewing", "claude-fixing", CI_LABEL, "claude-passed", "claude-halted")

DID = []


def set_step_label(number: int, new_label: str):
    for label in STEP_LABELS:
        if label == new_label:
            continue
        try:
            call_github_api(f"issues/{number}/labels/{label}", method="DELETE")
        except urllib.error.HTTPError:
            pass  # 붙어 있지 않은 라벨을 떼면 404 로 답한다
    add_labels(number, [new_label])


def stop_pr(number: int, message: str, why: str, what_person_should_do: str):
    write_stop_comment(number, message, why, what_person_should_do)
    set_step_label(number, "claude-halted")


def write_stop_comment(number: int, message: str, why: str, what_person_should_do: str):
    write_comment(number, "\n".join([
        f"⚠️ {message}",
        "",
        f"- **왜**: {why}",
        f"- **사람이 할 일**: {what_person_should_do}",
    ]))


def is_bot(comment: dict) -> bool:
    user = comment.get("user") or {}
    return is_bot_login(user.get("login", ""))
