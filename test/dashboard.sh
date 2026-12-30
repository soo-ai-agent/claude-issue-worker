# 대시보드는 브라우저에서 Actions 아티팩트(zip)를 열 수 없어 전용 브랜치에 올린다.
# 캡처가 기록에 쌓여 저장소가 커지지 않게 브랜치는 늘 부모 없는 커밋 하나로 갈아 끼운다
# ponytail: 닫힌 PR 의 폴더는 지우지 않는다. 브랜치가 커지면 열린 PR 만 남기게
DASHBOARD_BRANCH=claude-tests
DASHBOARD_DIR=/tmp/dashboard-log
CAPTURE_MAX_FILES=40
CAPTURE_MAX_BYTES=2000000

publish_for_dashboard() {
  local folder="tests/pr-${PR_NUMBER}" try
  for try in 1 2 3; do
    if push_dashboard_folder "$folder"; then
      echo "대시보드에 테스트 결과를 올렸어요: ${DASHBOARD_BRANCH}/${folder}"
      git worktree remove --force "$DASHBOARD_DIR"
      return 0
    fi
    # 다른 테스터가 그사이 같은 브랜치에 썼을 수 있어 다시 받아 처음부터 쓴다
    sleep "$try"
  done
  git worktree remove --force "$DASHBOARD_DIR" 2>/dev/null
  echo "⚠ 대시보드에 테스트 결과를 올리지 못했어요 — 테스트는 계속"
}

push_dashboard_folder() {
  local folder="$1" files commit
  if ! open_dashboard_branch; then
    return 1
  fi
  if ! write_dashboard_folder "${DASHBOARD_DIR}/${folder}"; then
    return 1
  fi

  if ! git -C "$DASHBOARD_DIR" add -A .; then
    return 1
  fi
  files=$(git -C "$DASHBOARD_DIR" write-tree)
  if ! commit=$(git -C "$DASHBOARD_DIR" commit-tree "$files" -m "test:PR #${PR_NUMBER} 테스트 결과"); then
    return 1
  fi
  git -C "$DASHBOARD_DIR" push -q "--force-with-lease=refs/heads/${DASHBOARD_BRANCH}:${DASHBOARD_LEASE}" \
    origin "${commit}:refs/heads/${DASHBOARD_BRANCH}"
}

open_dashboard_branch() {
  git worktree remove --force "$DASHBOARD_DIR" 2>/dev/null
  rm -rf "$DASHBOARD_DIR"
  git worktree prune
  if git fetch -q origin "+refs/heads/${DASHBOARD_BRANCH}:refs/remotes/origin/${DASHBOARD_BRANCH}" 2>/dev/null; then
    DASHBOARD_LEASE=$(git rev-parse "origin/${DASHBOARD_BRANCH}")
    git worktree add -q --detach "$DASHBOARD_DIR" "origin/${DASHBOARD_BRANCH}"
    return $?
  fi

  # 빈 값이면 그사이 누가 브랜치를 만들었을 때 push 가 거절된다
  DASHBOARD_LEASE=""
  if ! git worktree add -q --detach "$DASHBOARD_DIR" HEAD; then
    return 1
  fi
  git -C "$DASHBOARD_DIR" rm -rqf .
}

write_dashboard_folder() {
  local folder="$1"
  rm -rf "${folder:?}"
  mkdir -p "$folder"
  print_without_verdict_line /tmp/test-report.md > "$folder/report.md"
  tail -n 400 /tmp/test-command.log > "$folder/command.log" 2>/dev/null
  copy_dashboard_captures "$folder/captures"
  if ! node "$TEST_DIR/write-result.js" "$folder/result.json" "$GITHUB_RUN_ID" "$PR_NUMBER" "$VERDICT" \
    "$TEST_EXIT_CODE" "$CLAUDE_TEST_COMMAND" "$folder/captures"; then
    return 1
  fi
  write_dashboard_impact "$folder/impact.json"
  write_dashboard_graph "$folder/graph.json"
}

copy_dashboard_captures() {
  local target="$1" file relative count=0
  if [ ! -d /tmp/test-captures ]; then
    return 0
  fi
  find /tmp/test-captures -type f \
    \( -iname '*.png' -o -iname '*.jpg' -o -iname '*.jpeg' -o -iname '*.gif' -o -iname '*.webp' \) \
    | sort > /tmp/capture-files.txt
  while IFS= read -r file; do
    if [ "$count" -ge "$CAPTURE_MAX_FILES" ]; then
      echo "캡처가 ${CAPTURE_MAX_FILES}개를 넘어 나머지는 대시보드에 올리지 않아요"
      break
    fi
    if [ "$(wc -c < "$file")" -gt "$CAPTURE_MAX_BYTES" ]; then
      continue
    fi
    relative="${file#/tmp/test-captures/}"
    mkdir -p "${target}/$(dirname "$relative")"
    cp "$file" "${target}/${relative}"
    count=$((count + 1))
  done < /tmp/capture-files.txt
}

# IMPACT_JSON 은 Claude 실행 전에 채운 변수다. /tmp/impact.json 은 Claude 가 바꿀 수 있어 쓰지 않는다
write_dashboard_impact() {
  local file="$1"
  if [ -z "$IMPACT_JSON" ]; then
    return 0
  fi
  if ! printf '%s\n' "$IMPACT_JSON" | add_commit_and_hide_secrets 2 > "$file"; then
    rm -f "$file"
    echo "⚠ 영향 범위를 대시보드에 올리지 못했어요 — 테스트 결과는 계속 올려요"
  fi
}

# 테스터가 쓴 테스트도 표에 들도록 save_impact 때가 아니라 올릴 때 계산한다
write_dashboard_graph() {
  local file="$1" table_file
  if ! table_file=$(mktemp); then
    return 0
  fi
  if ! make_dashboard_graph "$table_file" "$file"; then
    rm -f "$file"
    echo "영향 범위 표(graph.json)는 올리지 않았어요 — JS/TS 저장소가 아니거나 계산하지 못했어요 — 테스트 결과는 계속 올려요"
  fi
  rm -f "$table_file"
}

make_dashboard_graph() {
  local table_file="$1" file="$2"
  if ! run_without_secrets env "IMPACT_GRAPH_FILE=$table_file" timeout 60 node "$SHARED_DIR/impact.js" 2>/dev/null; then
    return 1
  fi
  add_commit_and_hide_secrets 0 < "$table_file" > "$file"
}

add_commit_and_hide_secrets() {
  local indent="$1" head_commit
  head_commit=$(git rev-parse HEAD)
  node "$TEST_DIR/add-commit.js" "$head_commit" "$indent" | node "$SHARED_DIR/scrub-secrets.js"
}
