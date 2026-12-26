stop_with_message() {
  local message="$1"
  echo "$message" >&2
  exit 2
}

check_env() {
  local name
  for name in "$@"; do
    if ! printenv "$name" >/dev/null; then
      stop_with_message "환경변수 없음: $name"
    fi
  done
}

read_settings() {
  local settings_script=/tmp/agent-settings.sh
  # shellcheck disable=SC2086
  python3 - "$settings_script" ${SETTINGS_FILES:-$(settings_file_paths)} <<'PY'
import sys

import yaml


# BaseLoader 는 on, true, 3 같은 맨 값도 적힌 글 그대로 읽는다(safe_load 는 True 로 바꿔 "on" 비교가 어긋난다)
def read_file(path):
    try:
        with open(path) as file:
            settings = yaml.load(file, Loader=yaml.BaseLoader)
            if not settings:
                return {}
            return settings
    except OSError:
        print(f"설정 파일 없음({path}) — 엔진 기본값으로 돌아요", file=sys.stderr)
        return {}


def shell_lines(name, value):
    safe_value = str(value).replace("'", "'\\''")
    return f'if [ -z "${{{name}:-}}" ]; then\n  export {name}=\'{safe_value}\'\nfi\n'


def main():
    shell_script_path = sys.argv[1]
    settings_paths = sys.argv[2:]
    with open(shell_script_path, "w") as shell_script:
        for path in settings_paths:
            settings = read_file(path)
            variables = settings.get("variables") or settings
            for name, value in variables.items():
                if not name.isidentifier():
                    continue
                if isinstance(value, (dict, list)):
                    continue
                shell_script.write(shell_lines(name, value))


main()
PY
  if [ $? != 0 ]; then
    stop_with_message "설정 파일을 읽지 못했어요 — YAML 문법과 PyYAML 설치를 확인하세요"
  fi
  . "$settings_script"
  export_mcp_env
  fetch_shared_skills
}

SHARED_SKILLS_DIR=/tmp/claude-skills
# 받은 공유 스킬 저장소 전체. Eval 이 evals/<스킬> 사례를 여기서 찾는다
SHARED_SKILLS_SOURCE_DIR=/tmp/claude-skills-repo

# 설정의 CLAUDE_SKILLS_REPO(공유 스킬 저장소)를 CLAUDE_SKILLS_REF 로 받아 작업 트리 밖에 풀고,
# CLAUDE_SKILLS_GROUPS 의 스킬만 /tmp/claude-skills/.claude/skills/<이름> 으로 이어 CLAUDE_ADD_DIRS 에 더한다.
# 같은 이름의 로컬 스킬(.claude/skills/<이름>)이 있으면 로컬이 이긴다
fetch_shared_skills() {
  local repo="${CLAUDE_SKILLS_REPO:-}" ref="${CLAUDE_SKILLS_REF:-}" source_dir="$SHARED_SKILLS_SOURCE_DIR"
  local group groups skill_dir name local_folder local_found linked="" skipped=""
  if [ -z "$repo" ]; then
    return 0
  fi
  if [[ ! "$repo" =~ ^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$ || "/$repo/" == */./* || "/$repo/" == */../* ]]; then
    stop_with_message "CLAUDE_SKILLS_REPO 는 owner/name 형식이어야 해요: $repo"
  fi
  if [[ ! "$ref" =~ ^[A-Za-z0-9_./-]*$ || "$ref" == *..* ]]; then
    stop_with_message "CLAUDE_SKILLS_REF 에 쓸 수 없는 글자가 있어요: $ref"
  fi
  rm -rf "$SHARED_SKILLS_DIR" "$source_dir" && mkdir -p "$SHARED_SKILLS_DIR/.claude/skills" "$source_dir"
  if ! curl -sfL --header "Authorization: Bearer ${CLAUDE_SKILLS_TOKEN:-$GITHUB_TOKEN}" \
    --header "Accept: application/vnd.github+json" --output /tmp/claude-skills.tar.gz \
    "${GITHUB_API_URL:-https://api.github.com}/repos/${repo}/tarball${ref:+/$ref}" \
    || ! tar -xzf /tmp/claude-skills.tar.gz -C "$source_dir" --strip-components=1; then
    stop_with_message "공유 스킬 저장소를 받지 못했어요 — ${repo}@${ref:-기본 브랜치}. 비공개 저장소면 Actions Secret CLAUDE_SKILLS_TOKEN 을 넣어 주세요"
  fi
  unset CLAUDE_SKILLS_TOKEN
  # 저장소 밖(러너의 비밀 파일 등)을 가리키는 링크는 지운다. 스킬 파일은 Claude 에 그대로 실린다
  local link
  while IFS= read -r -d '' link; do
    if [[ "$(realpath -m "$link")" != "$source_dir"/* ]]; then
      rm -f "$link"
    fi
  done < <(find "$source_dir" -type l -print0)
  groups=$(printf '%s' "${CLAUDE_SKILLS_GROUPS:-}" | tr ',' ' ')
  if [ -z "${groups// /}" ]; then
    # 그룹은 skills/ 아래 폴더만 센다(README.md 같은 파일은 그룹이 아니다)
    groups=$(find "$source_dir/skills" -mindepth 1 -maxdepth 1 -type d -printf '%f\n' 2>/dev/null | sort)
  fi
  for group in $groups; do
    if [[ ! "$group" =~ ^[A-Za-z0-9_.-]+$ || "$group" == . || "$group" == .. || ! -d "$source_dir/skills/$group" ]]; then
      stop_with_message "공유 스킬 저장소(${repo})에 없는 그룹이에요: $group — CLAUDE_SKILLS_GROUPS 를 확인해 주세요"
    fi
    for skill_dir in "$source_dir/skills/$group"/*/; do
      skill_dir="${skill_dir%/}"
      name=$(basename "$skill_dir")
      # 저장소 밖을 가리키는 링크는 잇지 않는다
      if [[ "$(realpath "$skill_dir")" != "$source_dir"/* || ! -f "$skill_dir/SKILL.md" ]]; then
        continue
      fi
      # 로컬 스킬은 맨 위 .claude/skills 와 CLAUDE_ADD_DIRS 폴더의 .claude/skills 둘 다다
      local_found=""
      for local_folder in . ${CLAUDE_ADD_DIRS:-}; do
        if [ -e "$local_folder/.claude/skills/$name" ]; then
          local_found=yes
        fi
      done
      if [ -n "$local_found" ] || [ -e "$SHARED_SKILLS_DIR/.claude/skills/$name" ]; then
        skipped="$skipped $name"
        continue
      fi
      ln -s "$skill_dir" "$SHARED_SKILLS_DIR/.claude/skills/$name"
      linked="$linked $name"
    done
  done
  echo "공유 스킬을 이었어요(${repo}@${ref:-기본 브랜치}):${linked:- 없음}"
  if [ -n "$skipped" ]; then
    echo "같은 이름의 스킬(로컬이 먼저)이 있어 건너뛰었어요:$skipped"
  fi
  export CLAUDE_ADD_DIRS="${CLAUDE_ADD_DIRS:+$CLAUDE_ADD_DIRS }$SHARED_SKILLS_DIR"
}

# 워크플로가 넘긴 비밀 CLAUDE_MCP_ENV(한 줄에 이름=값)를 내보내 .mcp.json 의 ${이름} 이 풀리게 한다
export_mcp_env() {
  local line
  while IFS= read -r line; do
    line="${line%$'\r'}"
    if [[ "${line%%=*}" =~ ^[A-Za-z_][A-Za-z0-9_]*$ && "$line" == *=* ]]; then
      export "$line"
      MCP_ENV_NAMES="${MCP_ENV_NAMES:-} ${line%%=*}"
    fi
  done <<< "${CLAUDE_MCP_ENV:-}"
  unset CLAUDE_MCP_ENV
}

# 테스터와 리뷰어는 PR 브랜치를 꺼내 둔다. 설정 파일과 .mcp.json 은 기본 브랜치의 것을 읽게 해서
# 대시보드에서 바꾼 설정이 열린 PR 에도 바로 들고, PR 이 제 테스트 명령이나 리뷰 설정을 고쳐 쓰지 못하게 한다
use_default_branch_settings() {
  local ref="origin/$CLAUDE_DEFAULT_BRANCH" path index=0
  git fetch -q origin "$CLAUDE_DEFAULT_BRANCH" 2>/dev/null
  if ! git rev-parse -q --verify "$ref" >/dev/null; then
    echo "경고: $ref 를 찾지 못해 꺼낸 브랜치의 설정을 읽어요" >&2
    return 0
  fi
  SETTINGS_FILES=""
  for path in $(settings_file_paths); do
    index=$((index + 1))
    if ! git show "$ref:$path" > "/tmp/default-settings-$index.yml" 2>/dev/null; then
      rm -f "/tmp/default-settings-$index.yml"
    fi
    SETTINGS_FILES="$SETTINGS_FILES /tmp/default-settings-$index.yml"
  done
  MCP_CONFIG=/tmp/default-mcp.json
  if ! git show "$ref:.mcp.json" > "$MCP_CONFIG" 2>/dev/null; then
    rm -f "$MCP_CONFIG"
  fi
}

SHARED_DIR=$(dirname "${BASH_SOURCE[0]}")
ACTIVITY_INTERVAL_SECONDS="${ACTIVITY_INTERVAL_SECONDS:-10}"
ACTIVITY_LINES=40

github_api() {
  local method="$1" path="$2"
  shift 2
  curl -s --fail-with-body --request "$method" \
    --header "Authorization: Bearer $GITHUB_TOKEN" --header "Accept: application/vnd.github+json" \
    "${GITHUB_API_URL}/repos/${GITHUB_REPOSITORY}/${path}" "$@"
}

print_comment_json() {
  local text_file="$1"
  node -e '
const fs = require("fs");

const textFile = process.argv[1];
const text = fs.readFileSync(textFile, "utf8");
process.stdout.write(JSON.stringify({ body: text }));
' "$text_file"
}

write_comment() {
  local issue_or_pr_number="$1" text_file="$2"
  print_comment_json "$text_file" \
    | github_api POST "issues/${issue_or_pr_number}/comments" --data-binary @- >/dev/null
}

write_prompt_comment() {
  local issue_or_pr_number="$1" role_name="$2" prompt_file="$3"
  if [ -z "$issue_or_pr_number" ]; then
    return 0
  fi
  {
    printf '🧭 %s 프롬프트예요.\n\n<details><summary>프롬프트 보기</summary>\n\n````text\n' "$role_name"
    cat "$prompt_file"
    printf '\n````\n\n</details>\n'
  } > /tmp/prompt-note.md
  if ! write_comment "$issue_or_pr_number" /tmp/prompt-note.md; then
    echo "⚠ 프롬프트 코멘트를 남기지 못했어요 — 작업은 계속"
  fi
}

# Claude 의 stream-json 출력을 받아, 한 일을 한 줄씩 잡 로그와 /tmp/claude-activity.txt 에 남긴다
# /tmp/claude-log.jsonl 은 이번 실행만(한도, 결과 판정용), /tmp/claude-log-all.jsonl 은 잡의 모든 실행을 이어 쌓는다(save-run-log 용)
show_claude_activity() {
  tee /tmp/claude-log.jsonl \
    | tee -a /tmp/claude-log-all.jsonl \
    | node "$SHARED_DIR/claude-log.js" \
    | tee -a /tmp/claude-activity.txt
}

write_activity_note() {
  {
    printf '📡 %s 활동이에요. 도는 동안 %s초마다 바뀌어요. 마지막 %s줄:\n\n````text\n' \
      "$ACTIVITY_ROLE_NAME" "$ACTIVITY_INTERVAL_SECONDS" "$ACTIVITY_LINES"
    tail -n "$ACTIVITY_LINES" /tmp/claude-activity.txt
    printf '````\n'
    # 대시보드가 이 코멘트를 실행과 짝짓고, 창이 밀려도 새 줄만 더하게 하는 숨은 표시
    if [ -n "$GITHUB_RUN_ID" ]; then
      printf '<!-- claude-run:%s lines:%s -->\n' "$GITHUB_RUN_ID" "$(wc -l < /tmp/claude-activity.txt | tr -d ' ')"
    fi
  } > /tmp/activity-note.md
}

start_activity_comment() {
  local issue_or_pr_number="$1"
  ACTIVITY_ROLE_NAME="$2"
  ACTIVITY_COMMENT_ID=""
  rm -f /tmp/activity-finished
  : > /tmp/claude-activity.txt
  if [ -z "$issue_or_pr_number" ]; then
    return 0
  fi
  write_activity_note
  ACTIVITY_COMMENT_ID=$(print_comment_json /tmp/activity-note.md \
    | github_api POST "issues/${issue_or_pr_number}/comments" --data-binary @- \
    | node -e '
const comment = JSON.parse(require("fs").readFileSync(0, "utf8"));
process.stdout.write(String(comment.id));
' 2>/dev/null)
  if [ -z "$ACTIVITY_COMMENT_ID" ]; then
    echo "⚠ 활동 코멘트를 남기지 못했어요 — 작업은 계속"
    return 0
  fi
  update_activity_comment_until_finished &
  ACTIVITY_PROCESS=$!
}

update_activity_comment_until_finished() {
  local shown_line_count=0 line_count waited_seconds=0
  until [ -f /tmp/activity-finished ]; do
    # 프로그램이 중간에 멈추면 finish_activity_comment 가 불리지 않는다
    if ! kill -0 $$ 2>/dev/null; then
      break
    fi
    sleep 1
    waited_seconds=$((waited_seconds + 1))
    if [ "$waited_seconds" -lt "$ACTIVITY_INTERVAL_SECONDS" ]; then
      continue
    fi
    waited_seconds=0
    line_count=$(wc -l < /tmp/claude-activity.txt)
    if [ "$line_count" = "$shown_line_count" ]; then
      continue
    fi
    shown_line_count="$line_count"
    update_activity_comment
  done
  update_activity_comment
}

update_activity_comment() {
  write_activity_note
  print_comment_json /tmp/activity-note.md \
    | github_api PATCH "issues/comments/${ACTIVITY_COMMENT_ID}" --data-binary @- >/dev/null
}

finish_activity_comment() {
  touch /tmp/activity-finished
  if [ -n "$ACTIVITY_COMMENT_ID" ]; then
    wait "$ACTIVITY_PROCESS"
  fi
}

# 실패 알림에 붙일 이유: 실패한 단계 이름과 Claude 가 마지막으로 한 일
print_failure_reason() {
  local failed_steps=""
  if [ -n "$GITHUB_RUN_ID" ]; then
    failed_steps=$(github_api GET "actions/runs/${GITHUB_RUN_ID}/jobs" | node -e '
const jobs = JSON.parse(require("fs").readFileSync(0, "utf8")).jobs;
const names = [];
for (const job of jobs) {
  for (const step of job.steps) {
    if (["failure", "cancelled", "timed_out"].includes(step.conclusion)) {
      names.push(step.name);
    }
  }
}
process.stdout.write(names.join(", "));
' 2>/dev/null)
  fi
  if [ -n "$failed_steps" ]; then
    printf '\n실패한 단계: %s\n' "$failed_steps"
  fi
  if [ -s /tmp/claude-activity.txt ]; then
    printf '\n마지막으로 한 일:\n\n````text\n%s\n````\n' "$(tail -n 15 /tmp/claude-activity.txt)"
  fi
}

# WORKFLOW_REF 를 주면 기본 브랜치 대신 그 브랜치의 워크플로를 띄워요
start_workflow() {
  local workflow_file="$1"
  shift
  node -e '
const branch = process.argv[1];
const namesAndValues = process.argv.slice(2);

const inputs = {};
for (const nameAndValue of namesAndValues) {
  const equalSign = nameAndValue.indexOf("=");
  const name = nameAndValue.slice(0, equalSign);
  const value = nameAndValue.slice(equalSign + 1);
  inputs[name] = value;
}
process.stdout.write(JSON.stringify({ ref: branch, inputs: inputs }));
' "${WORKFLOW_REF:-$CLAUDE_DEFAULT_BRANCH}" "$@" \
    | github_api POST "actions/workflows/${workflow_file}/dispatches" --data-binary @- >/dev/null
}

download_contract() {
  if [ -z "$CLAUDE_CONTRACT_PROJECT" ]; then
    return 0
  fi
  if ! git check-ignore -q CONTRACT.md; then
    stop_with_message "CONTRACT.md 가 .gitignore 에 없어요 — 계약 사본이 커밋될 수 있어 멈춥니다"
  fi
  if ! curl -sf --header "Authorization: Bearer $GITHUB_TOKEN" --header "Accept: application/vnd.github.raw+json" \
    --output CONTRACT.md "${GITHUB_API_URL}/repos/${CLAUDE_CONTRACT_PROJECT}/contents/CONTRACT.md"; then
    stop_with_message "계약 문서를 받지 못했어요 — ${CLAUDE_CONTRACT_PROJECT} 의 CONTRACT.md"
  fi
  echo "계약 문서를 받았어요 — ${CLAUDE_CONTRACT_PROJECT} 의 CONTRACT.md"
}

# 이슈 초안, 답, PR 과 댓글, 마크다운 파일의 형식을 맞추려고 모든 역할에 늘 붙이는 스킬이다.
# 저장소나 공유 스킬 저장소에 같은 이름이 있으면 그것을, 없으면 엔진에 든 것(shared/skills)을 쓴다
REQUIRED_SKILLS="markdown-style"
ENGINE_SKILLS_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/skills"

join_skill_files() {
  local skill_names="$1" joined_file=/tmp/agent-skills.md
  local skill_name skill_folder skill_folders=".claude/skills" extra_folder found seen=" "
  for extra_folder in $CLAUDE_ADD_DIRS; do
    skill_folders="$skill_folders $extra_folder/.claude/skills"
  done
  skill_folders="$skill_folders $ENGINE_SKILLS_DIR"
  : > "$joined_file"
  local skill_names_with_spaces
  skill_names_with_spaces=$(printf '%s' "$skill_names" | tr ',' ' ')
  for skill_name in $skill_names_with_spaces; do
    # 설정에 이미 적은 필수 스킬을 두 번 붙이지 않는다
    if [[ "$seen" == *" $skill_name "* ]]; then
      continue
    fi
    seen="$seen$skill_name "
    found=""
    for skill_folder in $skill_folders; do
      if [ -f "$skill_folder/$skill_name/SKILL.md" ]; then
        cat "$skill_folder/$skill_name/SKILL.md" >> "$joined_file"
        printf '\n\n' >> "$joined_file"
        found=yes
        break
      fi
    done
    if [ -z "$found" ]; then
      echo "경고: 스킬을 찾지 못했어요 — $skill_name" >&2
    fi
  done
  echo "$joined_file"
}

claude_options() {
  local options="" extra_folder
  for extra_folder in $CLAUDE_ADD_DIRS; do
    if [ -d "$extra_folder" ]; then
      options="$options --add-dir $extra_folder"
    fi
  done
  if [ -n "$AGENT_ROLE" ]; then
    options="$options --agent $AGENT_ROLE"
  fi
  options="$options --append-system-prompt-file $(join_skill_files "${AGENT_SKILLS:+$AGENT_SKILLS,}$REQUIRED_SKILLS")"
  if [ -n "$CLAUDE_MAX_TURNS" ]; then
    options="$options --max-turns $CLAUDE_MAX_TURNS"
  fi
  if [ -n "$AGENT_MODEL" ]; then
    options="$options --model $AGENT_MODEL"
  fi
  if [ -f "${MCP_CONFIG:-.mcp.json}" ]; then
    options="$options --mcp-config ${MCP_CONFIG:-.mcp.json}"
  fi
  echo "$options"
}

# claude -p 를 도는 꼴 하나. 역할마다 다른 권한 인자(--permission-mode, --allowedTools, --disallowedTools)는
# 부르는 쪽이 그대로 넘긴다. stdin 은 claude 로 이어진다(테스터와 리뷰어는 diff 를 stdin 으로 준다)
run_claude_cli() {
  local prompt="$1"
  shift
  # shellcheck disable=SC2046
  claude -p "$prompt" $(claude_options) "$@" --output-format stream-json --verbose \
    | show_claude_activity
}

# 읽기만 하는 실행(일꾼의 계획, 리뷰어)이 막을 도구
READ_ONLY_BLOCKED_TOOLS="Agent,Bash,Edit,Write,MultiEdit,NotebookEdit"

# 고치는 역할(일꾼, 테스터, 대화로 작업)이 막을 도구. CLAUDE_SUBAGENTS: "on" 이면 서브 에이전트(Agent)를 열어 둔다
blocked_tools() {
  if [ "$CLAUDE_SUBAGENTS" = "on" ]; then
    echo "NotebookEdit"
  else
    echo "Agent"
  fi
}

# 설정한 검사 명령을 묻지 않고 돌리게 한다. 앞에 쉼표를 붙여 allowedTools 끝에 잇는다.
# Claude Code 는 && 나 ; 로 이은 명령을 토막마다 따로 허락받는다. 전체만 허용하면 토막에서 막혀 「실행 못 함」이 된다.
# 쉼표가 든 토막은 뺀다: allowedTools 가 쉼표로 항목을 가른다
test_command_tools() {
  [ -n "$CLAUDE_TEST_COMMAND" ] || return 0
  node -e '
const whole = process.argv[1].trim();
const parts = whole.split(/&&|\|\||;/).map((part) => part.trim()).filter(Boolean);
for (const part of new Set([whole, ...parts])) {
  if (!part.includes(",")) {
    process.stdout.write(`,Bash(${part}:*)`);
  }
}
' "$CLAUDE_TEST_COMMAND"
}

# .mcp.json 에 적은 서버의 도구를 묻지 않고 쓰게 한다. 앞에 쉼표를 붙여 allowedTools 끝에 잇는다
mcp_allowed_tools() {
  if [ ! -f "${MCP_CONFIG:-.mcp.json}" ]; then
    return 0
  fi
  node -e '
const fs = require("fs");

try {
  const servers = JSON.parse(fs.readFileSync(process.argv[1], "utf8")).mcpServers || {};
  for (const name of Object.keys(servers)) {
    process.stdout.write(`,mcp__${name}`);
  }
} catch (error) {}
' "${MCP_CONFIG:-.mcp.json}"
}

STEP_LABELS="claude-testing claude-reviewing claude-fixing claude-ci claude-passed claude-halted"

set_step_label() {
  local pr_number="$1" new_label="$2" old_label
  for old_label in $STEP_LABELS; do
    if [ "$old_label" != "$new_label" ]; then
      github_api DELETE "issues/${pr_number}/labels/${old_label}" >/dev/null 2>&1
    fi
  done
  if ! github_api POST "issues/${pr_number}/labels" --data "{\"labels\":[\"${new_label}\"]}" >/dev/null; then
    echo "⚠ 단계 라벨을 붙이지 못했어요 — ${new_label}" >&2
  fi
}

write_summary() {
  local line="$1"
  if [ -z "$GITHUB_STEP_SUMMARY" ]; then
    return 0
  fi
  printf '%s\n' "$line" >> "$GITHUB_STEP_SUMMARY"
}

is_test_file() {
  local file="$1" test_path
  local -a test_paths
  read -ra test_paths <<< "$CLAUDE_TEST_PATHS"
  for test_path in "${test_paths[@]}"; do
    # shellcheck disable=SC2254
    case "$file" in
      $test_path) return 0 ;;
    esac
  done
  return 1
}

changed_test_files() {
  local start_commit="$1" file
  git diff --name-only "$start_commit" HEAD | while IFS= read -r file; do
    if is_test_file "$file"; then
      printf '%s\n' "$file"
    fi
  done
}

changed_other_files() {
  local start_commit="$1" file
  git diff --name-only "$start_commit" HEAD | while IFS= read -r file; do
    if ! is_test_file "$file"; then
      printf '%s\n' "$file"
    fi
  done
}

in_one_line() {
  local lines="$1"
  printf '%s' "$lines" | tr '\n' ' '
}

# PR(일꾼이 이슈에서 멈출 때는 이슈)에 ⚠️ 코멘트를 남기고 멈춤 라벨을 붙인다. exit 은 부르는 쪽이 정한다.
# 코멘트는 코드를 모르는 사람이 읽는다. 무슨 일 / 왜 / 사람이 할 일 순서로, 한 문장씩 쉬운 말로 쓴다.
# 「사람이 할 일」에는 부탁 하나를 「~해 주세요」로 끝나는 한 문장으로 적는다. 무엇을 할지 대상(파일, 검사, 설정 이름)을 문장 안에 넣는다.
# 대시보드가 이 문장을 카드 맨 위에 그대로 보여 준다(status/src/features/dashboard/utils/person.ts 의 askLineOfStopComment).
# 「왜」에는 구체적인 까닭을 그 자리에 적는다(검사 이름, 파일 이름, 역할이 적은 까닭). 「위 결과에 있어요」처럼 다른 곳을 가리키지 않는다.
# 첫 줄의 ⚠️ 와 첫 낱말(일꾼, 테스트, 테스터, 리뷰, CI, 관문)은 대시보드가 역할을 가리는 표식이라 바꾸지 않는다.
# 쓰기: halt_pr <번호> <무슨 일> [왜] [사람이 할 일] [라벨, 빈 값이면 안 붙임]
halt_pr() {
  local number="$1" message="$2" why="$3" what_person_should_do="$4" label="${5-claude-halted}"
  echo "$message" >&2
  {
    printf '⚠️ %s\n\n' "$message"
    if [ -n "$why" ]; then
      printf -- '- **왜**: %s\n' "$why"
    fi
    if [ -n "$what_person_should_do" ]; then
      printf -- '- **사람이 할 일**: %s\n' "$what_person_should_do"
    fi
    if [ -n "$CLAUDE_JOB_URL" ]; then
      printf -- '- 로그: %s\n' "$CLAUDE_JOB_URL"
    fi
  } > /tmp/stop-comment.md
  write_comment "$number" /tmp/stop-comment.md
  if [ -n "$label" ]; then
    set_step_label "$number" "$label"
  fi
  write_summary "⚠️ $message"
  # 실패 알림(notify-failure)이 같은 일을 두 번 알리지 않게 한다
  touch /tmp/pr-was-told
}

# 쓰기: tell_pr_and_stop <무슨 일> [왜] [사람이 할 일]
tell_pr_and_stop() {
  halt_pr "$PR_NUMBER" "$1" "$2" "$3"
  exit 1
}

save_diff() {
  local target_branch="$1"
  if ! git fetch origin "$target_branch"; then
    tell_pr_and_stop "바뀐 내용을 비교하지 못해 멈췄어요." "대상 브랜치(${target_branch})를 받지 못했어요." "대시보드의 이 이슈 화면에서 「테스트와 리뷰 다시 돌리기」를 눌러 주세요."
  fi
  if ! git diff -W "origin/${target_branch}...HEAD" > /tmp/diff.full; then
    tell_pr_and_stop "바뀐 내용을 비교하지 못해 멈췄어요." "대상 브랜치(${target_branch})와 견주지 못했어요." "대시보드의 이 이슈 화면에서 「테스트와 리뷰 다시 돌리기」를 눌러 주세요."
  fi
  head -c "$DIFF_MAX_BYTES" /tmp/diff.full > /tmp/diff.patch
}

# 대상 저장소의 글을 다루는 명령을 엔진의 비밀 없이 돌린다(테스트 명령, 영향 범위 계산)
without_secrets() {
  local secrets=(-u GITHUB_TOKEN -u CLAUDE_CODE_OAUTH_TOKEN -u CLAUDE_SKILLS_TOKEN -u CLAUDE_MCP_ENV) name
  for name in ${MCP_ENV_NAMES:-}; do
    secrets+=(-u "$name")
  done
  env "${secrets[@]}" "$@"
}

# 바뀐 파일을 import 하는 파일을 /tmp/impact.md 에 적는다. 리뷰어와 테스터가 stdin 의 절로 받는다.
# 계산하지 못해도 작업은 막지 않는다: 파일을 지우고 이유 한 줄만 남긴다.
# 지워진 파일도 넘긴다: 계산기가 「지워졌거나 목록에 없음」으로 세어 partial 로 답한다.
# 같은 결과의 JSON 을 IMPACT_JSON 에 둔다(테스터가 대시보드에 올린다). impact.md 가 없으면 빈 값이다.
# JSON 은 실행마다 새로 만든 임시 파일로 받아 곧바로 변수로 옮긴다: 이전 실행이 남긴 파일이나 Claude 가 고친 파일을 읽을 일이 없다
IMPACT_JSON=""
save_impact() {
  local target_branch="$1" codes reason json
  IMPACT_JSON=""
  rm -f /tmp/impact.md
  : > /tmp/impact.err
  json="$(mktemp)" || json=/dev/null
  git diff --name-only -z "origin/${target_branch}...HEAD" 2>> /tmp/impact.err \
    | without_secrets env "IMPACT_JSON_FILE=$json" timeout 60 node "$SHARED_DIR/impact.js" --stdin0 > /tmp/impact.md 2>> /tmp/impact.err
  codes="${PIPESTATUS[*]}"
  IMPACT_JSON="$(cat "$json")"
  [ "$json" = /dev/null ] || rm -f "$json"
  case "$codes" in
    "0 0")
      # 문서만 바꾼 PR 처럼 추적할 것이 없으면 「빠졌을 수 있음」 잡음만 되니 싣지 않는다.
      # 지워진 파일이 있으면 그 파일을 쓰던 곳이 깨질 수 있어 그대로 싣는다
      if head -n 1 /tmp/impact.md | grep -q "추적한 것 0개 → 영향 0개" && ! grep -q "지워졌거나 목록에 없음 [1-9]" /tmp/impact.md; then
        rm -f /tmp/impact.md
        IMPACT_JSON=""
        echo "영향 범위: 바뀐 파일 중 import 를 추적할 파일이 없어요 — 싣지 않음"
        return 0
      fi
      echo "영향 범위: $(head -n 1 /tmp/impact.md)"; return 0 ;;
    "0 2") reason="JS/TS 저장소가 아니거나 typescript 가 없어요" ;;
    "0 124") reason="60초 안에 끝나지 않았어요" ;;
    *) reason="실패(종료 코드 ${codes}): $(grep -m 1 . /tmp/impact.err | cut -c 1-300 || true)" ;;
  esac
  rm -f /tmp/impact.md
  IMPACT_JSON=""
  echo "영향 범위는 계산하지 않았어요 — ${reason} — 작업은 계속"
  return 0
}

changed_settings_files() {
  local start_commit="$1"
  # shellcheck disable=SC2086
  git diff --name-only "$start_commit" HEAD -- $(settings_file_paths)
}

settings_file_paths() {
  if [ -n "$CLAUDE_SETTINGS" ]; then
    echo "$CLAUDE_SETTINGS"
  else
    echo .github/claude.yml
  fi
}

read_verdict() {
  local report_file="$1"
  sed -n 's/^[[:space:]#>*-]*VERDICT:[[:space:]]*\([A-Z_]*\).*/\1/p' "$report_file" | head -n 1
}

# 보고에 판정 줄이 없으면 같은 대화를 이어 한 번만 더 묻는다: ask_verdict_again <보고 파일> <이슈/PR 번호> <받는 판정들>
# 모델이 「이제 결과를 정리해 보고해요」 같은 말로 턴을 끝내 판정이 빠지는 일이 있다.
# 다시 받은 답에 판정이 있으면 보고를 그것으로 바꾸고, 없으면 첫 보고를 그대로 둔다(사람에게 넘어간다).
# 방금 실행의 session_id 로 잇는다: 대화가 없으면(시작도 못 하고 죽음) 묻지 않고, 다른 대화를 잇는 일도 없다.
# 다시 물을 때는 내장 고치는 도구를 막는다. 그래도 바뀐 파일은 뒤의 파일 검사가 잡는다
ask_verdict_again() {
  local report_file="$1" issue_or_pr_number="$2" verdicts="$3" session_id
  if [ -n "$(read_verdict "$report_file")" ]; then
    return 0
  fi
  session_id=$(sed -n 's/.*"session_id":"\([A-Za-z0-9_-]*\)".*/\1/p' /tmp/claude-log.jsonl | head -n 1)
  if [ -z "$session_id" ]; then
    return 0
  fi
  echo "보고에 판정 줄이 없어요 — 한 번 더 물어요"
  run_claude_cli "방금 한 작업의 최종 결과 보고를 지금 써라. 더 조사하거나 고치지 마라.
첫 줄은 반드시 ${verdicts} 중 하나다. 그 아래는 앞에서 받은 지시의 보고 형식을 그대로 따른다." \
    --resume "$session_id" --disallowedTools "$READ_ONLY_BLOCKED_TOOLS" < /dev/null || true
  stop_if_usage_limit "$issue_or_pr_number"
  node "$SHARED_DIR/claude-result.js" > /tmp/verdict-again.md
  if [ -n "$(read_verdict /tmp/verdict-again.md)" ]; then
    cp /tmp/verdict-again.md "$report_file"
  else
    echo "⚠ 다시 물어도 판정 줄이 없어요 — 사람에게 넘깁니다" >&2
  fi
}

# 보고에서 엔진이 읽는 한 줄(`이름: 값`)을 낸다. 없으면 빈 값이다
read_report_line() {
  local name="$1" report_file="$2"
  node -e '
const [name, file] = process.argv.slice(1);
const match = new RegExp("^[\\s#>*-]*" + name + ":[ \\t]*(.*)$", "m").exec(require("fs").readFileSync(file, "utf8"));
if (match !== null) {
  process.stdout.write(match[1].trim().slice(0, 300));
}
' "$name" "$report_file"
}

# 판정 줄 아래의 까닭 줄(REASON: ...)을 읽는다. 테스터와 리뷰어가 그 판정을 내린 까닭을 한두 문장으로 적는다.
# 멈춤 코멘트의 「왜」에 그대로 넣으려고 한 줄, 300자까지만 낸다. 까닭 줄이 없으면 빈 값이다
read_reason() {
  read_report_line REASON "$1"
}

# 까닭 줄 아래의 부탁 줄(ASK: ...)을 읽는다. 사람에게 바라는 것 한 문장이고 멈춤 코멘트의 「사람이 할 일」에 그대로 넣는다.
# 「~해 주세요」로 끝나지 않으면 부탁이 아니라서 넘긴 문장을 낸다: ask_or <보고 파일> <부탁 줄이 없을 때 문장>
ask_or() {
  local report_file="$1" sentence_without_ask="$2" ask
  ask=$(read_report_line ASK "$report_file")
  case "$ask" in
    *주세요 | *주세요.) printf '%s' "$ask" ;;
    *) printf '%s' "$sentence_without_ask" ;;
  esac
}

# 보고에 까닭 줄이 있으면 그것을, 없으면 넘긴 문장을 낸다: reason_or <보고 파일> <까닭 줄이 없을 때 문장>
reason_or() {
  local report_file="$1" sentence_without_reason="$2" reason
  reason=$(read_reason "$report_file")
  if [ -n "$reason" ]; then
    printf '%s' "$reason"
  else
    printf '%s' "$sentence_without_reason"
  fi
}

# 판정, 까닭, 부탁 줄은 엔진이 읽는 줄이라 코멘트에 싣는 보고에서는 뺀다. 까닭과 부탁은 멈춤 코멘트의 「왜」와 「사람이 할 일」에 실린다
print_without_verdict_line() {
  local report_file="$1"
  sed -e '/^[[:space:]#>*-]*VERDICT:[[:space:]]*[A-Z_]*[[:space:]]*$/d' -e '/^[[:space:]#>*-]*REASON:/d' -e '/^[[:space:]#>*-]*ASK:/d' "$report_file"
}

stop_if_uncommitted_changes() {
  if [ -z "$(git status --porcelain)" ]; then
    return 0
  fi
  echo "작업 트리에 커밋되지 않은 변경이 있어요 — 정리한 뒤 다시 실행해 주세요:" >&2
  git status --short >&2
  exit 2
}

read_pr() {
  local skipped_work="$1" head_repository
  if ! github_api GET "pulls/${PR_NUMBER}" > /tmp/pr.json; then
    cat /tmp/pr.json >&2
    stop_with_message "PR #${PR_NUMBER} 을 읽지 못했어요"
  fi
  head_repository=$(pr_field head_repository)
  if [ "$head_repository" != "$GITHUB_REPOSITORY" ]; then
    if [ -z "$head_repository" ]; then
      head_repository="지워진 저장소"
    fi
    echo "포크에서 온 PR 이에요 (${head_repository}) — ${skipped_work}하지 않아요"
    exit 0
  fi
  TARGET_BRANCH=$(pr_field target_branch)
  SOURCE_BRANCH=$(pr_field source_branch)
  pr_field title_and_body > /tmp/request.md
}

pr_field() {
  local field_name="$1"
  node -e '
const fs = require("fs");

const fieldName = process.argv[1];
const pr = JSON.parse(fs.readFileSync("/tmp/pr.json", "utf8"));

let headRepository = "";
if (pr.head.repo) {
  headRepository = pr.head.repo.full_name;
}

let body = "";
if (pr.body) {
  body = pr.body;
}

const fields = {
  head_repository: headRepository,
  target_branch: pr.base.ref,
  source_branch: pr.head.ref,
  title_and_body: pr.title + "\n\n" + body,
};
console.log(fields[fieldName]);
' "$field_name"
}

role_file_is_missing() {
  if [ -z "$AGENT_ROLE" ]; then
    return 1
  fi
  if [ -f ".claude/agents/${AGENT_ROLE}.md" ]; then
    return 1
  fi
  return 0
}

stop_if_role_file_is_missing() {
  if role_file_is_missing; then
    stop_with_message "역할 파일 없음: .claude/agents/${AGENT_ROLE}.md"
  fi
}

print_diff_and_request() {
  echo "## DIFF"
  cat /tmp/diff.patch
  echo
  echo "## PR 요청"
  cat /tmp/request.md
  if [ -s /tmp/impact.md ]; then
    echo
    echo "## 영향 범위"
    cat /tmp/impact.md
  fi
}

LIMIT_LABEL=claude-limit

# Claude 가 사용량 한도로 멈췄으면 이 실행을 다시 돌릴 시각을 남기고 조용히 끝낸다.
# 착수의 watch 가 그 시각이 지나면 이 실행을 다시 돌린다(actions/runs/<id>/rerun)
stop_if_usage_limit() {
  local issue_or_pr_number="$1" reset_epoch reset_text
  reset_epoch=$(node "$SHARED_DIR/claude-limit.js")
  if [ -z "$reset_epoch" ]; then
    return 0
  fi
  reset_text=$(TZ="${CLAUDE_TIME_ZONE:-Asia/Seoul}" date -d "@${reset_epoch}" '+%m/%d %H:%M')
  echo "사용량 한도 — ${reset_text} 뒤 다시 돌아요" >&2
  write_summary "⏸ 사용량 한도 — ${reset_text} 뒤 다시 돌아요"
  if [ -z "$issue_or_pr_number" ] || [ -z "$GITHUB_RUN_ID" ]; then
    exit 1
  fi
  printf '⏸ 사용량 한도에 걸려 멈췄어요. %s 뒤 이 실행을 다시 돌려요.\n<!-- claude-resume at=%s run=%s -->\n' \
    "$reset_text" "$reset_epoch" "$GITHUB_RUN_ID" > /tmp/limit-comment.md
  write_comment "$issue_or_pr_number" /tmp/limit-comment.md
  github_api POST "issues/${issue_or_pr_number}/labels" --data "{\"labels\":[\"${LIMIT_LABEL}\"]}" >/dev/null
  exit 0
}

# 실행 로그에 단계 머리줄을 찍는다. 대시보드 로그 화면이 「── n/m 제목」 줄마다 상자를 나눈다
stage() {
  echo "── $*"
}

# 이 실행에서 한 일을 쉬운 한 문장으로 남긴다. save-run-log 가 마지막 「한 일: 」 줄을 로그 머리말의 did= 칸에 옮긴다
say_did() {
  echo "한 일: $*"
}
