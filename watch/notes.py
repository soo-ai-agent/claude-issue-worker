"""이슈와 PR 에 남기는 라벨, 엔진이 남긴 코멘트인지의 확인, 이번 실행에서 한 일의 기록."""
import urllib.error

from github import add_labels, github_api, is_bot_login

LIMIT_LABEL = "claude-limit"
CI_LABEL = "claude-ci"
# PR 에는 이 가운데 하나만 붙는다
STEP_LABELS = ("claude-testing", "claude-reviewing", "claude-fixing", CI_LABEL, "claude-passed", "claude-halted")

DID = []  # 한 일을 쉬운 문장으로 모은다. 로그 머리말에 실려 대시보드의 로그 목록에 보인다


def set_step_label(number: int, new_label: str):
    for label in STEP_LABELS:
        if label == new_label:
            continue
        try:
            github_api(f"issues/{number}/labels/{label}", method="DELETE")
        except urllib.error.HTTPError:
            pass  # 붙어 있지 않은 라벨을 떼면 404 로 답한다
    add_labels(number, [new_label])


def is_bot(comment: dict) -> bool:
    user = comment.get("user") or {}
    return is_bot_login(user.get("login", ""))
