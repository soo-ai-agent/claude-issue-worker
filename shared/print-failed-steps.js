const fs = require("fs");

const FAILED_CONCLUSIONS = ["failure", "cancelled", "timed_out"];

const jobs = JSON.parse(fs.readFileSync(0, "utf8")).jobs;
const steps = jobs.flatMap((job) => job.steps);
const failedSteps = steps.filter((step) => FAILED_CONCLUSIONS.includes(step.conclusion));
process.stdout.write(failedSteps.map((step) => step.name).join(", "));
