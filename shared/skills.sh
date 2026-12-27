# Claude 에게 줄 스킬을 모은다. 공유 스킬 저장소에서 받기, 역할의 스킬을 한 파일로 잇기

SHARED_SKILLS_DIR=/tmp/claude-skills
# 받은 공유 스킬 저장소 전체. Eval 이 evals/<스킬> 사례를 여기서 찾는다
SHARED_SKILLS_SOURCE_DIR=/tmp/claude-skills-repo

# 이슈 초안, 답, PR 과 댓글, 마크다운 파일의 형식을 맞추려고 모든 역할에 늘 붙이는 스킬이다.
# 저장소나 공유 스킬 저장소에 같은 이름이 있으면 그것을, 없으면 엔진에 든 것(shared/skills)을 쓴다
REQUIRED_SKILLS="markdown-style"
ENGINE_SKILLS_DIR="$(cd "$SHARED_DIR" && pwd)/skills"

# 맞는 이름: soo-ai-agent/agent-skills
REPOSITORY_PATTERN='^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$'
# 맞는 이름: v1.2, release/2026
REF_PATTERN='^[A-Za-z0-9_./-]*$'
# 맞는 이름: web
SKILL_GROUP_PATTERN='^[A-Za-z0-9_.-]+$'

# 설정의 CLAUDE_SKILLS_REPO(공유 스킬 저장소)를 CLAUDE_SKILLS_REF 로 받아 작업 트리 밖에 풀고,
# CLAUDE_SKILLS_GROUPS 의 스킬만 /tmp/claude-skills/.claude/skills/<이름> 으로 이어 CLAUDE_ADD_DIRS 에 더한다.
# 같은 이름의 로컬 스킬(.claude/skills/<이름>)이 있으면 로컬이 이긴다
fetch_shared_skills() {
  if [ -z "${CLAUDE_SKILLS_REPO:-}" ]; then
    return 0
  fi
  check_shared_skills_settings
  download_shared_skills
  remove_links_to_outside
  link_shared_skills
  export CLAUDE_ADD_DIRS="${CLAUDE_ADD_DIRS:+$CLAUDE_ADD_DIRS }$SHARED_SKILLS_DIR"
}

check_shared_skills_settings() {
  local repo="$CLAUDE_SKILLS_REPO" ref="${CLAUDE_SKILLS_REF:-}"
  if [[ ! "$repo" =~ $REPOSITORY_PATTERN || "/$repo/" == */./* || "/$repo/" == */../* ]]; then
    stop_with_message "CLAUDE_SKILLS_REPO 는 owner/name 형식이어야 해요: $repo"
  fi
  if [[ ! "$ref" =~ $REF_PATTERN || "$ref" == *..* ]]; then
    stop_with_message "CLAUDE_SKILLS_REF 에 쓸 수 없는 글자가 있어요: $ref"
  fi
}

download_shared_skills() {
  local repo="$CLAUDE_SKILLS_REPO" ref="${CLAUDE_SKILLS_REF:-}" archive=/tmp/claude-skills.tar.gz
  rm -rf "$SHARED_SKILLS_DIR" "$SHARED_SKILLS_SOURCE_DIR"
  mkdir -p "$SHARED_SKILLS_DIR/.claude/skills" "$SHARED_SKILLS_SOURCE_DIR"
  if ! curl -sfL --header "Authorization: Bearer ${CLAUDE_SKILLS_TOKEN:-$GITHUB_TOKEN}" \
    --header "Accept: application/vnd.github+json" --output "$archive" \
    "${GITHUB_API_URL:-https://api.github.com}/repos/${repo}/tarball${ref:+/$ref}" \
    || ! tar -xzf "$archive" -C "$SHARED_SKILLS_SOURCE_DIR" --strip-components=1; then
    stop_with_message "공유 스킬 저장소를 받지 못했어요 — ${repo}@${ref:-기본 브랜치}. 비공개 저장소면 Actions Secret CLAUDE_SKILLS_TOKEN 을 넣어 주세요"
  fi
  unset CLAUDE_SKILLS_TOKEN
}

# 저장소 밖(러너의 비밀 파일 등)을 가리키는 링크는 지운다. 스킬 파일은 Claude 에 그대로 실린다
remove_links_to_outside() {
  local link
  while IFS= read -r -d '' link; do
    if [[ "$(realpath -m "$link")" != "$SHARED_SKILLS_SOURCE_DIR"/* ]]; then
      rm -f "$link"
    fi
  done < <(find "$SHARED_SKILLS_SOURCE_DIR" -type l -print0)
}

link_shared_skills() {
  local repo="$CLAUDE_SKILLS_REPO" group skill_dir skill_name linked="" skipped=""
  for group in $(shared_skill_groups); do
    if [[ ! "$group" =~ $SKILL_GROUP_PATTERN || "$group" == . || "$group" == .. \
      || ! -d "$SHARED_SKILLS_SOURCE_DIR/skills/$group" ]]; then
      stop_with_message "공유 스킬 저장소(${repo})에 없는 그룹이에요: $group — CLAUDE_SKILLS_GROUPS 를 확인해 주세요"
    fi
    for skill_dir in "$SHARED_SKILLS_SOURCE_DIR/skills/$group"/*/; do
      skill_dir="${skill_dir%/}"
      skill_name=$(basename "$skill_dir")
      # 저장소 밖을 가리키는 링크는 잇지 않는다
      if [[ "$(realpath "$skill_dir")" != "$SHARED_SKILLS_SOURCE_DIR"/* || ! -f "$skill_dir/SKILL.md" ]]; then
        continue
      fi
      if has_local_skill "$skill_name" || [ -e "$SHARED_SKILLS_DIR/.claude/skills/$skill_name" ]; then
        skipped="$skipped $skill_name"
        continue
      fi
      ln -s "$skill_dir" "$SHARED_SKILLS_DIR/.claude/skills/$skill_name"
      linked="$linked $skill_name"
    done
  done
  echo "공유 스킬을 이었어요(${repo}@${CLAUDE_SKILLS_REF:-기본 브랜치}):${linked:- 없음}"
  if [ -n "$skipped" ]; then
    echo "같은 이름의 스킬(로컬이 먼저)이 있어 건너뛰었어요:$skipped"
  fi
}

# 설정에 그룹을 적지 않았으면 저장소의 모든 그룹이다
shared_skill_groups() {
  local groups
  groups=$(printf '%s' "${CLAUDE_SKILLS_GROUPS:-}" | tr ',' ' ')
  if [ -n "${groups// /}" ]; then
    printf '%s\n' "$groups"
    return 0
  fi
  # 그룹은 skills/ 아래 폴더만 센다(README.md 같은 파일은 그룹이 아니다)
  find "$SHARED_SKILLS_SOURCE_DIR/skills" -mindepth 1 -maxdepth 1 -type d -printf '%f\n' 2>/dev/null | sort
}

# 로컬 스킬은 맨 위 .claude/skills 와 CLAUDE_ADD_DIRS 폴더의 .claude/skills 둘 다다
has_local_skill() {
  local skill_name="$1" folder
  for folder in . ${CLAUDE_ADD_DIRS:-}; do
    if [ -e "$folder/.claude/skills/$skill_name" ]; then
      return 0
    fi
  done
  return 1
}

# 쉼표로 적은 스킬들의 글을 한 파일로 잇고 그 파일의 주소를 낸다
join_skill_files() {
  local skill_names="$1" joined_file=/tmp/agent-skills.md skill_name skill_file already_joined=" "
  : > "$joined_file"
  for skill_name in $(printf '%s' "$skill_names" | tr ',' ' '); do
    # 설정에 이미 적은 필수 스킬을 두 번 붙이지 않는다
    if [[ "$already_joined" == *" $skill_name "* ]]; then
      continue
    fi
    already_joined="$already_joined$skill_name "
    skill_file=$(find_skill_file "$skill_name")
    if [ -z "$skill_file" ]; then
      echo "경고: 스킬을 찾지 못했어요 — $skill_name" >&2
      continue
    fi
    cat "$skill_file" >> "$joined_file"
    printf '\n\n' >> "$joined_file"
  done
  echo "$joined_file"
}

# 저장소의 스킬, 공유 스킬, 엔진에 든 스킬 순서로 찾아 먼저 나온 것을 쓴다
find_skill_file() {
  local skill_name="$1" folder
  for folder in . $CLAUDE_ADD_DIRS; do
    if [ -f "$folder/.claude/skills/$skill_name/SKILL.md" ]; then
      echo "$folder/.claude/skills/$skill_name/SKILL.md"
      return 0
    fi
  done
  if [ -f "$ENGINE_SKILLS_DIR/$skill_name/SKILL.md" ]; then
    echo "$ENGINE_SKILLS_DIR/$skill_name/SKILL.md"
  fi
}
