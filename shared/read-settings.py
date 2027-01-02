import sys

import yaml


def main() -> None:
    for path in sys.argv[1:]:
        settings = read_file(path)
        variables = settings.get("variables") or settings
        for name, value in variables.items():
            # 셸은 「이름」 같은 한글 변수 이름을 읽지 못한다
            if not (name.isascii() and name.isidentifier()):
                continue
            if isinstance(value, (dict, list)):
                continue
            print_export(name, value)


# safe_load 는 on 을 True 로 바꿔 "on" 비교가 어긋난다
def read_file(path: str) -> dict:
    try:
        with open(path) as file:
            settings = yaml.load(file, Loader=yaml.BaseLoader)
    except OSError:
        print(f"설정 파일 없음({path}) — 엔진 기본값으로 돌아요", file=sys.stderr)
        return {}
    if not settings:
        return {}
    return settings


def print_export(name: str, value: str) -> None:
    # 셸의 작은따옴표 글 안에서는 ' 를 '\'' 로 적는다
    safe_value = value.replace("'", "'\\''")
    print(f'if [ -z "${{{name}:-}}" ]; then')
    print(f"  export {name}='{safe_value}'")
    print("fi")


main()
