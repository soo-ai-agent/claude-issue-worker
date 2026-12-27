// MCP 설정 파일에 적은 서버를 Claude 의 허용 도구 글로 바꿔 출력한다. 쓰기: print-mcp-tools.js <.mcp.json>
// 예: figma 와 db 서버 → ,mcp__figma,mcp__db
const fs = require("fs");

function readServerNames(file) {
  try {
    const servers = JSON.parse(fs.readFileSync(file, "utf8")).mcpServers || {};
    return Object.keys(servers);
  } catch (error) {
    // 설정 파일이 깨졌으면 MCP 도구 없이 돌린다
    return [];
  }
}

for (const name of readServerNames(process.argv[2])) {
  process.stdout.write(`,mcp__${name}`);
}
