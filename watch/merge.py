import re
import sys
import urllib.error

from github import call_github_api, write_comment
from notes import DID, stop_pr

ISSUE_BRANCH = re.compile(r"^claude/issue-(\d+)$")  # 예: claude/issue-5


def merge_pr(pr: dict, file_names: list[str], default_branch: str, settings: dict[str, str]):
    number = pr["number"]
    sha = pr["head"]["sha"]
    target_branch = pr["base"]["ref"]
    merge_method = settings.get("CLAUDE_MERGE_METHOD", "merge")
    try:
        # sha 를 함께 보내면, 관문을 본 뒤에 새 커밋이 올라왔을 때 GitHub 이 병합을 거절한다
        call_github_api(f"pulls/{number}/merge", method="PUT", data={"merge_method": merge_method, "sha": sha})
    except urllib.error.HTTPError as error:
        print(f"⚠ PR #{number}: 병합하지 못했어요({error.code}) — 멈춤(claude-halted)", file=sys.stderr)
        stop_pr(number, "관문은 지났지만 자동으로 병합하지 못했어요.",
                why=f"GitHub 이 병합을 거절했어요({error.code}). 엔진은 다시 시도하지 않아요.",
                what_person_should_do="PR 화면에서 병합을 막는 것을 풀고 직접 병합해 주세요.")
        DID.append(f"PR #{number} 을 병합하지 못해 사람에게 넘겼어요.")
        return
    DID.append(f"PR #{number} 이 자동 검사를 통과해 {target_branch} 에 병합했어요.")
    print(f"PR #{number}: 관문을 모두 지나 {sha[:7]} 를 병합했어요", file=sys.stderr)

    if target_branch != default_branch:
        close_issue_merged_to(pr, target_branch, default_branch)
    elif has_skill_change(file_names):
        start_eval(default_branch, settings)


# GitHub 은 「Closes #N」을 기본 브랜치로 병합할 때만 따른다
def close_issue_merged_to(pr: dict, target_branch: str, default_branch: str):
    issue = read_issue_number(pr)
    if issue is None:
        return
    try:
        write_comment(issue, f"✅ PR #{pr['number']} 을 `{target_branch}` 브랜치에 병합해 이 이슈를 닫아요. "
                             f"`{default_branch}` 에는 아직 들어가지 않았어요.")
        call_github_api(f"issues/{issue}", method="PATCH", data={"state": "closed", "state_reason": "completed"})
    except urllib.error.HTTPError as error:
        print(f"⚠ 이슈 #{issue} 를 닫지 못했어요({error.code})", file=sys.stderr)


def read_issue_number(pr: dict) -> int | None:
    matched = ISSUE_BRANCH.match(pr["head"].get("ref", ""))
    if matched is None:
        return None
    return int(matched.group(1))


def has_skill_change(file_names: list[str]) -> bool:
    return any(name.startswith((".claude/skills/", ".claude/evals/")) for name in file_names)


# github.token 으로 병합한 push 는 claude-eval 을 띄우지 않는다
# 기본 브랜치로 병합했을 때만 부른다. 아니면 예전 스킬의 결과로 latest 를 덮는다
def start_eval(default_branch: str, settings: dict[str, str]):
    workflow = settings.get("CLAUDE_EVAL_WORKFLOW", "claude-eval.yml")
    try:
        call_github_api(f"actions/workflows/{workflow}/dispatches", method="POST", data={"ref": default_branch})
    except urllib.error.HTTPError as error:
        print(f"⚠ Eval({workflow})을 띄우지 못했어요({error.code})", file=sys.stderr)
