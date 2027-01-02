import fnmatch
import re
import sys
from datetime import datetime
from enum import StrEnum
from typing import NamedTuple
from zoneinfo import ZoneInfo

from github import get_all_pages, read_list, read_one, read_time, write_comment
from merge import merge_pr
from notes import DONE_SENTENCES, is_bot, set_step_label
from settings import read_number_setting, read_time_zone_setting

GATE_TITLE = "## 🚦 병합 관문"

# 예: <!-- claude-review sha=(커밋 번호 40자) -->
# 줄 머리에서만 읽는다. 일꾼 보고에 붙는 diff 의 줄은 +, -, 빈칸으로 시작해 표시가 되지 못한다
REVIEW_MARK = re.compile(r"^<!-- claude-review sha=([0-9a-f]{40}) -->", re.M)

# fnmatch 의 * 는 / 도 넘는다
RISK_PATHS = (
    ".github/*", ".claude/*", "CLAUDE.md", "*/CLAUDE.md", "AGENTS.md",
    "*migration*", "*.sql", ".env*", "*/.env*", "*.pem", "*.key", "*secret*", "*credential*",
    "Dockerfile*", "*/Dockerfile*", "*docker-compose*", "*.tf", "*k8s/*", "*helm/*",
    "package.json", "*/package.json", "*lock.json", "*.lock", "*lock.yaml", "requirements*.txt", "pyproject.toml",
    "go.mod", "go.sum", "Cargo.toml", "build.gradle*", "pom.xml",
)


class GateCheck(NamedTuple):
    text: str
    is_passed: bool


class Mode(StrEnum):
    OFF = "off"
    OBSERVE = "observe"
    ON = "on"


# 예전 값 "true" 도 on 이다
def read_merge_mode(value: str) -> Mode:
    value = value.strip().lower()
    if value in ("true", "on"):
        return Mode.ON
    if value in ("false", "off"):
        return Mode.OFF
    return Mode.OBSERVE


def run_gate(pr: dict, settings: dict[str, str], now: datetime) -> None:
    number = pr["number"]
    mode = read_merge_mode(settings.get("CLAUDE_AUTO_MERGE", Mode.OBSERVE))
    if mode == Mode.OFF:
        print(f"PR #{number}: 자동 병합이 꺼져(off) 관문 없이 claude-passed 를 붙여요", file=sys.stderr)
        hand_to_person(number)
        return
    if pr["mergeable"] is None:
        print(f"PR #{number}: GitHub 이 아직 병합 가능 여부를 계산 중 — 다음에 봐요", file=sys.stderr)
        DONE_SENTENCES.append(f"PR #{number} 은 GitHub 이 병합할 수 있는지 계산하기를 기다렸어요.")
        return

    file_names = [file["filename"] for file in get_all_pages(f"pulls/{number}/files")]
    default_branch = read_one("")["default_branch"]
    checks = get_gate_checks(pr, file_names, default_branch, settings, now)
    for check in checks:
        print(f"PR #{number}: 관문 {'✓' if check.is_passed else '✗'} {check.text}", file=sys.stderr)

    is_gate_passed = all(check.is_passed for check in checks)
    outcome = get_outcome_text(is_gate_passed, mode, pr["head"]["sha"])
    write_comment(number, make_gate_comment(mode, checks, outcome))

    if is_gate_passed and mode == Mode.ON:
        set_step_label(number, "claude-passed")
        merge_pr(pr, file_names, default_branch, settings)
    else:
        print(f"PR #{number}: claude-passed 를 붙여요 — {outcome}", file=sys.stderr)
        hand_to_person(number)


def hand_to_person(number: int) -> None:
    set_step_label(number, "claude-passed")
    DONE_SENTENCES.append(f"PR #{number} 이 자동 검사를 통과해 사람이 병합하도록 넘겼어요.")


def get_gate_checks(pr: dict, file_names: list[str], default_branch: str, settings: dict[str, str],
                    now: datetime) -> list[GateCheck]:
    reviewed = find_reviewed_sha(get_all_pages(f"issues/{pr['number']}/comments"))
    merged_count = count_merged_today(now, read_time_zone_setting(settings))
    return make_gate_checks(pr, file_names, reviewed, merged_count, default_branch, settings)


def make_gate_checks(pr: dict, file_names: list[str], reviewed: str, merged_count: int, default_branch: str,
                     settings: dict[str, str]) -> list[GateCheck]:
    max_lines = read_number_setting(settings, "CLAUDE_MERGE_MAX_LINES", 500)
    max_files = read_number_setting(settings, "CLAUDE_MERGE_MAX_FILES", 30)
    daily_cap = read_number_setting(settings, "CLAUDE_MERGE_DAILY_CAP", 10)
    can_merge_to_default = settings.get("CLAUDE_MERGE_TO_DEFAULT", "false") == "true"

    target_branch = pr["base"]["ref"]
    lines = pr["additions"] + pr["deletions"]
    files = pr["changed_files"]
    risky = find_risky_files(file_names, settings.get("CLAUDE_MERGE_RISK_PATHS", ""))
    risky_text = ", ".join(risky[:5]) if risky else "없음"
    merge_state = pr["mergeable_state"]

    return [
        GateCheck(f"기본 브랜치({default_branch})로 가지 않음 — 대상 {target_branch}",
                  can_merge_to_default or target_branch != default_branch),
        GateCheck("리뷰한 커밋이 지금 커밋과 같음", reviewed == pr["head"]["sha"]),
        # watch_ci 가 CI 성공을 본 뒤에만 관문을 부른다
        GateCheck("CI 통과(CI 가 없으면 통과로 봄)", True),
        GateCheck(f"바뀐 줄 {lines} ≤ {max_lines}", lines <= max_lines),
        GateCheck(f"바뀐 파일 {files} ≤ {max_files}", files <= max_files),
        GateCheck(f"위험 경로 {risky_text}", not risky),
        GateCheck(f"충돌·보호 규칙 없음 — {merge_state}", merge_state == "clean"),
        GateCheck(f"오늘 자동 병합 {merged_count} < {daily_cap}", merged_count < daily_cap),
    ]


def get_outcome_text(is_gate_passed: bool, mode: Mode, sha: str) -> str:
    if not is_gate_passed:
        return "걸린 항목이 있어 병합은 사람이 해요."
    if mode == Mode.OBSERVE:
        return "관찰 모드예요 — 켜져 있었다면 자동으로 병합했을 거예요. 병합은 사람이 해요."
    return f"모두 지났어요 — {sha[:7]} 를 병합해요."


def make_gate_comment(mode: Mode, checks: list[GateCheck], outcome: str) -> str:
    check_lines = [f"- {'✅' if check.is_passed else '❌'} {check.text}" for check in checks]
    return "\n".join([f"{GATE_TITLE} ({mode})", "", *check_lines, "", outcome])


def find_risky_files(file_names: list[str], extra_patterns: str) -> list[str]:
    patterns = [pattern.lower() for pattern in [*RISK_PATHS, *extra_patterns.split()]]
    risky = []
    for name in file_names:
        if any(fnmatch.fnmatch(name.lower(), pattern) for pattern in patterns):
            risky.append(name)
    return risky


# 사람이 쓴 표시는 믿지 않는다
def find_reviewed_sha(comments: list[dict]) -> str:
    for comment in reversed(comments):
        if not is_bot(comment["user"]):
            continue
        found = REVIEW_MARK.search(comment["body"])
        if found:
            return found.group(1)
    return ""


def count_merged_today(now: datetime, time_zone: ZoneInfo) -> int:
    today = now.astimezone(time_zone).date()
    count = 0
    for pr in read_list("pulls?state=closed&sort=updated&direction=desc&per_page=100"):
        if pr["merged_at"] is None:
            continue
        merged_date = read_time(pr["merged_at"]).astimezone(time_zone).date()
        if merged_date != today:
            continue
        # 누가 병합했는지(merged_by)는 목록에 없고 PR 하나를 읽을 때만 온다
        full_pr = read_one(f"pulls/{pr['number']}")
        if is_bot(full_pr["merged_by"]):
            count += 1
    return count
