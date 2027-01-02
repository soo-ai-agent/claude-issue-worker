from github import add_labels, is_bot_login, remove_label, write_comment

CI_LABEL = "claude-ci"
STEP_LABELS = ("claude-testing", "claude-reviewing", "claude-fixing", CI_LABEL, "claude-passed", "claude-halted")

DID = []


def set_step_label(number: int, new_label: str):
    for label in STEP_LABELS:
        if label != new_label:
            remove_label(number, label)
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
    user = comment["user"]  # 지워진 계정이면 None 이다
    return user is not None and is_bot_login(user["login"])
