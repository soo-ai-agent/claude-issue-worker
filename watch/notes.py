from github import add_labels, is_bot_login, remove_label, write_comment

CI_LABEL = "claude-ci"
# 중간에 실패해도 watch 가 이 PR 을 다시 찾게 claude-ci 를 맨 나중에 뗀다
STEP_LABELS = ("claude-testing", "claude-reviewing", "claude-fixing", "claude-passed", "claude-halted", CI_LABEL)

DONE_SENTENCES: list[str] = []


def set_step_label(number: int, new_label: str) -> None:
    add_labels(number, [new_label])
    for label in STEP_LABELS:
        if label != new_label:
            remove_label(number, label)


def stop_pr(number: int, message: str, why: str, what_person_should_do: str) -> None:
    write_stop_comment(number, message, why, what_person_should_do)
    set_step_label(number, "claude-halted")


def write_stop_comment(number: int, message: str, why: str, what_person_should_do: str) -> None:
    write_comment(number, "\n".join([
        f"⚠️ {message}",
        "",
        f"- **왜**: {why}",
        f"- **사람이 할 일**: {what_person_should_do}",
    ]))


# 지워진 계정은 None 으로 온다
def is_bot(user: dict | None) -> bool:
    return user is not None and is_bot_login(user["login"])
