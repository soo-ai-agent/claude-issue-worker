const fs = require("fs");

const textFile = process.argv[2];
const text = fs.readFileSync(textFile, "utf8");
process.stdout.write(JSON.stringify({ body: text }));
