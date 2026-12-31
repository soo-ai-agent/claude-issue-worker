const fs = require("fs");

function readServerNames(file) {
  try {
    const servers = JSON.parse(fs.readFileSync(file, "utf8")).mcpServers || {};
    return Object.keys(servers);
  } catch (error) {
    return [];
  }
}

for (const name of readServerNames(process.argv[2])) {
  process.stdout.write(`,mcp__${name}`);
}
