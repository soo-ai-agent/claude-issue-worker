list_changed_test_files() {
  local start_commit="$1" file
  git diff --name-only -z "$start_commit" HEAD | while IFS= read -r -d '' file; do
    if is_test_file "$file"; then
      printf '%s\n' "$file"
    fi
  done
}

list_changed_other_files() {
  local start_commit="$1" file
  git diff --name-only -z "$start_commit" HEAD | while IFS= read -r -d '' file; do
    if ! is_test_file "$file"; then
      printf '%s\n' "$file"
    fi
  done
}

list_changed_settings_files() {
  local start_commit="$1"
  # shellcheck disable=SC2086
  git -c core.quotePath=false diff --name-only "$start_commit" HEAD -- $(list_settings_files)
}

# CLAUDE_TEST_PATHS 의 예: tests/* *.test.js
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

join_lines() {
  local lines="$1"
  printf '%s' "$lines" | tr '\n' ' '
}
