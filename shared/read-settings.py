"""설정 파일을 읽어 셸이 불러올 `export 이름='값'` 줄로 바꿔 출력한다. 쓰기: read-settings.py <설정 파일>..."""
import sys

import yaml


def main():
    for path in sys.argv[1:]:
        settings = read_file(path)
        variables = settings.get("variables") or settings
        for name, value in variables.items():
            if not name.isidentifier():
                continue
            if isinstance(value, (dict, list)):
                continue
            print_export(name, value)


# BaseLoader 는 on, true, 3 같은 맨 값도 적힌 글 그대로 읽는다(safe_load 는 True 로 바꿔 "on" 비교가 어긋난다)
def read_file(path):
    try:
        with open(path) as file:
            settings = yaml.load(file, Loader=yaml.BaseLoader)
    except OSError:
        print(f"설정 파일 없음({path}) — 엔진 기본값으로 돌아요", file=sys.stderr)
        return {}
    if not settings:
        return {}
    return settings


# 이미 있는 환경변수는 덮지 않는다. 워크플로가 넘긴 값과 먼저 읽은 설정 파일이 이긴다
def print_export(name, value):
    # 셸의 작은따옴표 글 안에서는 ' 를 '\'' 로 적는다
    safe_value = str(value).replace("'", "'\\''")
    print(f'if [ -z "${{{name}:-}}" ]; then')
    print(f"  export {name}='{safe_value}'")
    print("fi")


main()
