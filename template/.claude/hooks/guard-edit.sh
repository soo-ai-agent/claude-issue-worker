#!/bin/bash
# PreToolUse(Edit|Write|MultiEdit): 엔진과 훅의 설정 파일은 사람만 고치게 막고,
# 고치기 직전 작업 트리를 체크포인트 ref 로 남겨 언제든 restore.sh 로 되돌릴 수 있게 해요.

project_dir="${CLAUDE_PROJECT_DIR:-$(pwd)}"
input=$(cat)

file_path=$(printf '%s' "$input" | node -e '
const fs = require("fs");
try {
  process.stdout.write(String(JSON.parse(fs.readFileSync(0, "utf8")).tool_input.file_path || ""));
} catch (error) {}
')

relative_path=$(node -e '
const path = require("path");
process.stdout.write(path.relative(path.resolve(process.argv[1]), path.resolve(process.argv[1], process.argv[2])));
' "$project_dir" "$file_path")

case "$relative_path" in
  .github/claude.yml | .claude/settings.json | .claude/settings.local.json | .github/workflows/* | .claude/hooks/*)
    echo "훅이 막았어요: ${relative_path} 는 엔진과 안전장치의 설정이라 사람이 직접 고쳐요. 바꿔야 하면 결과 보고에 적어 주세요." >&2
    exit 2
    ;;
esac

# 체크포인트가 실패해도 편집은 막지 않아요
cd "$project_dir" 2>/dev/null || exit 0
checkpoint=$(git stash create 2>/dev/null)
if [ -z "$checkpoint" ]; then
  checkpoint=$(git rev-parse -q --verify HEAD 2>/dev/null)
fi
if [ -z "$checkpoint" ]; then
  exit 0
fi
epoch=$(date +%s)
count=$(git for-each-ref --format='%(refname)' "refs/claude/checkpoints/${epoch}-*" 2>/dev/null | wc -l | tr -d ' ')
git update-ref "refs/claude/checkpoints/${epoch}-$(printf %03d $((count + 1)))" "$checkpoint" 2>/dev/null
git for-each-ref --sort=-refname --format='%(refname)' refs/claude/checkpoints 2>/dev/null \
  | tail -n +51 \
  | while IFS= read -r old_ref; do
      git update-ref -d "$old_ref" 2>/dev/null
    done
exit 0
