# 커밋이 고친 파일을 테스트 파일, 설정 파일, 그 밖의 파일로 가른다. 역할마다 고치면 안 되는 파일이 다르다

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

changed_settings_files() {
  local start_commit="$1"
  # shellcheck disable=SC2086
  git diff --name-only "$start_commit" HEAD -- $(settings_file_paths)
}

# 설정의 CLAUDE_TEST_PATHS 는 빈칸으로 나눈 파일 꼴이다. 예: tests/* *.test.js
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

in_one_line() {
  local lines="$1"
  printf '%s' "$lines" | tr '\n' ' '
}
