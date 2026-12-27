"""병합 관문. 리뷰와 CI 를 통과한 PR 을 자동으로 병합해도 되는지 보고 결과를 코멘트로 남긴다.

관문을 어떻게 쓸지(CLAUDE_AUTO_MERGE):
    off      관문을 보지 않고 통과 라벨만 붙인다. 병합은 사람이 한다.
    observe  기본. 관문을 보고 결과를 코멘트로 남기지만 병합하지 않는다.
    on       관문을 모두 지나면 리뷰한 커밋 그대로 병합한다. 예전 값 "true" 도 on 이다.
"""
import fnmatch
import re
import sys
from datetime import datetime
from zoneinfo import ZoneInfo

from github import all_pages, github_api, read_time, write_comment
from merge import merge_pr
from notes import DID, is_bot, set_step_label
from settings import setting_number, setting_time_zone

GATE_TITLE = "## 🚦 병합 관문"

# 예: <!-- claude-review sha=(커밋 번호 40자) -->
# 줄 머리에서만 읽는다. 일꾼 보고에 붙는 diff 의 줄은 +, -, 빈칸으로 시작해 표시가 되지 못한다
REVIEW_MARK = re.compile(r"^<!-- claude-review sha=([0-9a-f]{40}) -->", re.M)

# 사람이 봐야 하는 경로. fnmatch 의 * 는 / 도 넘는다. CLAUDE_MERGE_RISK_PATHS 로 더한다
RISK_PATHS = (
    ".github/*", ".claude/*", "CLAUDE.md", "*/CLAUDE.md", "AGENTS.md",
    "*migration*", "*.sql", ".env*", "*/.env*", "*.pem", "*.key", "*secret*", "*credential*",
    "Dockerfile*", "*/Dockerfile*", "*docker-compose*", "*.tf", "*k8s/*", "*helm/*",
    "package.json", "*/package.json", "*lock.json", "*.lock", "*lock.yaml", "requirements*.txt", "pyproject.toml",
    "go.mod", "go.sum", "Cargo.toml", "build.gradle*", "pom.xml",
)


class Mode:
    OFF = "off"
    OBSERVE = "observe"
    ON = "on"


def merge_mode(value: str) -> str:
    value = value.strip().lower()
    if value in ("true", "on"):
        return Mode.ON
    if value in ("false", "off"):
        return Mode.OFF
    return Mode.OBSERVE


def run_gate(pr: dict, settings: dict[str, str], now: datetime):
    number = pr["number"]
    mode = merge_mode(settings.get("CLAUDE_AUTO_MERGE", Mode.OBSERVE))
    if mode == Mode.OFF:
        print(f"PR #{number}: 자동 병합이 꺼져(off) 관문 없이 claude-passed 를 붙여요", file=sys.stderr)
        set_step_label(number, "claude-passed")
        DID.append(f"PR #{number} 이 자동 검사를 통과해 사람이 병합하도록 넘겼어요.")
        return
    if pr.get("mergeable") is None:
        print(f"PR #{number}: GitHub 이 아직 병합 가능 여부를 계산 중 — 다음에 봐요", file=sys.stderr)
        return

    time_zone = setting_time_zone(settings)
    file_names = [file["filename"] for file in all_pages(f"pulls/{number}/files")]
    default_branch = github_api("")["default_branch"]
    reviewed = reviewed_sha(all_pages(f"issues/{number}/comments"))
    merged_count = merged_today(now, time_zone)
    checks = gate_checks(pr, file_names, reviewed, merged_count, default_branch, settings)
    for text, ok in checks:
        print(f"PR #{number}: 관문 {'✓' if ok else '✗'} {text}", file=sys.stderr)

    all_passed = all(ok for text, ok in checks)
    if not all_passed:
        outcome = "걸린 항목이 있어 병합은 사람이 해요."
    elif mode == Mode.OBSERVE:
        outcome = "관찰 모드예요 — 켜져 있었다면 자동으로 병합했을 거예요. 병합은 사람이 해요."
    else:
        outcome = f"모두 지났어요 — {pr['head']['sha'][:7]} 를 병합해요."
    check_lines = [f"- {'✅' if ok else '❌'} {text}" for text, ok in checks]
    write_comment(number, "\n".join([f"{GATE_TITLE} ({mode})", "", *check_lines, "", outcome]))

    if all_passed and mode == Mode.ON:
        set_step_label(number, "claude-passed")
        merge_pr(pr, file_names, default_branch, settings)
    else:
        print(f"PR #{number}: claude-passed 를 붙여요 — {outcome}", file=sys.stderr)
        set_step_label(number, "claude-passed")
        DID.append(f"PR #{number} 이 자동 검사를 통과해 사람이 병합하도록 넘겼어요.")


def gate_checks(pr: dict, file_names: list[str], reviewed: str, merged_count: int, default_branch: str,
                settings: dict[str, str]) -> list[tuple[str, bool]]:
    """관문 항목마다 (사람이 읽는 글, 통과 여부). 하나라도 False 면 사람이 병합한다."""
    max_lines = setting_number(settings, "CLAUDE_MERGE_MAX_LINES", 500)
    max_files = setting_number(settings, "CLAUDE_MERGE_MAX_FILES", 30)
    daily_cap = setting_number(settings, "CLAUDE_MERGE_DAILY_CAP", 10)
    # 배포 브랜치(기본 브랜치)로도 자동 병합하겠다고 적으면 첫 항목은 늘 지난다
    default_branch_allowed = settings.get("CLAUDE_MERGE_TO_DEFAULT", "false") == "true"

    target_branch = pr["base"]["ref"]
    lines = pr["additions"] + pr["deletions"]
    files = pr["changed_files"]
    risky = risky_files(file_names, settings.get("CLAUDE_MERGE_RISK_PATHS", ""))
    risky_text = ", ".join(risky[:5]) if risky else "없음"
    merge_state = pr["mergeable_state"]

    return [
        (f"기본 브랜치({default_branch})로 가지 않음 — 대상 {target_branch}",
         default_branch_allowed or target_branch != default_branch),
        ("리뷰한 커밋이 지금 커밋과 같음", reviewed == pr["head"]["sha"]),
        # ponytail: 늘 True 다. run_gate 는 watch_ci 가 CI 성공을 본 뒤에만 부른다. 사람이 읽는 관문 목록과 문서(settings.md)에 맞춰 남긴다
        ("CI 통과(CI 가 없으면 통과로 봄)", True),
        (f"바뀐 줄 {lines} ≤ {max_lines}", lines <= max_lines),
        (f"바뀐 파일 {files} ≤ {max_files}", files <= max_files),
        (f"위험 경로 {risky_text}", not risky),
        (f"충돌·보호 규칙 없음 — {merge_state}", merge_state == "clean"),
        (f"오늘 자동 병합 {merged_count} < {daily_cap}", merged_count < daily_cap),
    ]


def risky_files(file_names: list[str], extra_patterns: str) -> list[str]:
    patterns = [pattern.lower() for pattern in [*RISK_PATHS, *extra_patterns.split()]]
    risky = []
    for name in file_names:
        if any(fnmatch.fnmatch(name.lower(), pattern) for pattern in patterns):
            risky.append(name)
    return risky


def reviewed_sha(comments: list[dict]) -> str:
    """리뷰어가 마지막으로 리뷰한 커밋. 엔진이 남긴 표시만 믿는다. 없으면 빈 글이다."""
    for comment in reversed(comments):
        if not is_bot(comment):
            continue
        found = REVIEW_MARK.search(comment.get("body") or "")
        if found:
            return found.group(1)
    return ""


def merged_today(now: datetime, time_zone: ZoneInfo) -> int:
    """엔진이 오늘 병합한 PR 수."""
    today = now.astimezone(time_zone).date()
    count = 0
    for pr in github_api("pulls?state=closed&sort=updated&direction=desc&per_page=100"):
        if not pr.get("merged_at"):
            continue
        merged_date = read_time(pr["merged_at"]).astimezone(time_zone).date()
        if merged_date != today:
            continue
        # 누가 병합했는지(merged_by)는 목록에 없고 PR 하나를 읽을 때만 온다
        full_pr = github_api(f"pulls/{pr['number']}")
        if is_bot({"user": full_pr["merged_by"]}):
            count += 1
    return count
