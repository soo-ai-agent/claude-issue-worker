# 역할 프로그램이 함께 쓰는 셸 함수를 모두 불러온다. 역할 프로그램은 이 파일 하나만 불러오면 된다

# 일꾼은 /tmp/agent-run/shared 의 사본에서, 나머지는 엔진 폴더에서 돈다. 그래서 이 파일이 있는 폴더에서 찾는다
SHARED_DIR=$(dirname "${BASH_SOURCE[0]}")

. "$SHARED_DIR/run-log.sh"
. "$SHARED_DIR/github.sh"
. "$SHARED_DIR/stop.sh"
. "$SHARED_DIR/settings.sh"
. "$SHARED_DIR/skills.sh"
. "$SHARED_DIR/changed-files.sh"
. "$SHARED_DIR/pull-request.sh"
. "$SHARED_DIR/activity.sh"
. "$SHARED_DIR/request-options.sh"
. "$SHARED_DIR/run-claude.sh"
. "$SHARED_DIR/verdict.sh"
