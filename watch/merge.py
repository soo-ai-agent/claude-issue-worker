"""관문을 모두 지난 PR 을 병합하고 뒷일을 한다. 뒷일은 이슈 닫기나 Eval 띄우기다."""
import re
import sys
import urllib.error

from github import github_api, write_comment
from notes import DID, set_step_label

ISSUE_BRANCH = re.compile(r"^claude/issue-(\d+)$")  # 예: claude/issue-5


def merge_pr(pr: dict, file_names: list[str], default_branch: str, settings: dict[str, str]):
    number = pr["number"]
    sha = pr["head"]["sha"]
    target_branch = pr["base"]["ref"]
    merge_method = settings.get("CLAUDE_MERGE_METHOD", "merge")
    try:
        # sha 를 함께 보내면, 관문을 본 뒤에 새 커밋이 올라왔을 때 GitHub 이 병합을 거절한다
        github_api(f"pulls/{number}/merge", method="PUT", data={"merge_method": merge_method, "sha": sha})
    except urllib.error.HTTPError as error:
        print(f"⚠ PR #{number}: 병합하지 못했어요({error.code}) — 멈춤(claude-halted)", file=sys.stderr)
        write_comment(number, "\n".join([
            "⚠️ 관문은 지났지만 자동으로 병합하지 못했어요.",
            "",
            f"- **왜**: GitHub 이 병합을 거절했어요({error.code}). 엔진은 다시 시도하지 않아요.",
            "- **사람이 할 일**: PR 화면에서 병합을 막는 것을 풀고 직접 병합해 주세요.",
        ]))
        set_step_label(number, "claude-halted")
        DID.append(f"PR #{number} 을 병합하지 못해 사람에게 넘겼어요.")
        return
    DID.append(f"PR #{number} 이 자동 검사를 통과해 {target_branch} 에 병합했어요.")
    print(f"PR #{number}: 관문을 모두 지나 {sha[:7]} 를 병합했어요", file=sys.stderr)

    if target_branch != default_branch:
        close_issue_merged_to(pr, target_branch, default_branch)
    elif has_skill_change(file_names):
        start_eval(default_branch, settings)


def close_issue_merged_to(pr: dict, base: str, default_branch: str):
    """기본 브랜치가 아닌 브랜치로 병합한 PR 의 이슈를 닫는다.

    GitHub 은 「Closes #N」을 기본 브랜치로 병합할 때만 따른다. 개발 브랜치로 병합하면 이슈가 열린 채 남아
    끝난 일이 「사람 확인」으로 보인다. 닫지 못해도 병합은 끝난 것이라 경고만 남긴다.
    """
    issue = issue_number_of(pr)
    if issue is None:
        return
    try:
        write_comment(issue, f"✅ PR #{pr['number']} 을 `{base}` 브랜치에 병합해 이 이슈를 닫아요. "
                             f"`{default_branch}` 에는 아직 들어가지 않았어요.")
        github_api(f"issues/{issue}", method="PATCH", data={"state": "closed", "state_reason": "completed"})
    except urllib.error.HTTPError as error:
        print(f"⚠ 이슈 #{issue} 를 닫지 못했어요({error.code})", file=sys.stderr)


def issue_number_of(pr: dict) -> int | None:
    """일꾼 브랜치(claude/issue-N) 이름에서 이슈 번호를 읽는다. 일꾼 브랜치가 아니면 None 이다."""
    matched = ISSUE_BRANCH.match(pr["head"].get("ref", ""))
    if matched is None:
        return None
    return int(matched.group(1))


def has_skill_change(file_names: list[str]) -> bool:
    return any(name.startswith((".claude/skills/", ".claude/evals/")) for name in file_names)


def start_eval(default_branch: str, settings: dict[str, str]):
    """바뀐 스킬의 Eval 을 띄워 결과를 쌓는다.

    github.token 으로 병합한 push 는 claude-eval 을 띄우지 않아 직접 띄운다.
    다른 브랜치로 병합했을 때는 부르지 않는다. 기본 브랜치에는 아직 변경이 없어, 띄우면 예전 스킬로 latest 를 덮는다.
    """
    workflow = settings.get("CLAUDE_EVAL_WORKFLOW", "claude-eval.yml")
    try:
        github_api(f"actions/workflows/{workflow}/dispatches", method="POST", data={"ref": default_branch})
    except urllib.error.HTTPError as error:
        print(f"⚠ Eval({workflow})을 띄우지 못했어요({error.code})", file=sys.stderr)
