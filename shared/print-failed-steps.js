// 표준 입력으로 받은 실행의 잡 목록에서 실패하거나 취소된 단계의 이름을 쉼표로 이어 출력한다
const fs = require("fs");

const FAILED_CONCLUSIONS = ["failure", "cancelled", "timed_out"];

const jobs = JSON.parse(fs.readFileSync(0, "utf8")).jobs;
const steps = jobs.flatMap((job) => job.steps);
const failedSteps = steps.filter((step) => FAILED_CONCLUSIONS.includes(step.conclusion));
process.stdout.write(failedSteps.map((step) => step.name).join(", "));
