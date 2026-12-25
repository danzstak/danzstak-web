"use strict";
// Alarms and the DanzStak-Live dashboard (spec 49 part 5). Checks:
// - the two templates are exactly what build-templates.py makes (so nobody hand-edits one and not the other);
// - every alarm the spec asks for exists, is named "DanzStak-…", and tells the owner (alarm and all-clear) through the
//   template's own topic; missing data never sets one off;
// - the email is a deploy-time parameter (never written in the repository) and no account number is in either file;
// - the DanzStak metrics the alarms watch are the ones the Auth API writes (embedded metric format, no PutMetricData);
// - the admin page reads only DanzStak alarms, and shows "--" (never an all-clear) when they can't be read;
// - the Auth API may only describe DanzStak alarms.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { execFileSync } = require("node:child_process");

(async () => {
  const O = await import("./infrastructure/auth-api/ops.mjs");
  const read = file => fs.readFileSync(file, "utf8");
  const app = JSON.parse(read("infrastructure/monitoring/app-alarms.json")), mail = JSON.parse(read("infrastructure/monitoring/mail-alarms.json"));

  // The JSON files are the builder's output.
  try {
    const before = [read("infrastructure/monitoring/app-alarms.json"), read("infrastructure/monitoring/mail-alarms.json")];
    execFileSync("python3", ["infrastructure/monitoring/build-templates.py"], { stdio: "pipe" });
    assert.deepEqual([read("infrastructure/monitoring/app-alarms.json"), read("infrastructure/monitoring/mail-alarms.json")], before, "run python3 infrastructure/monitoring/build-templates.py and commit the result");
  } catch (error) { if (error.code !== "ENOENT") throw error; }

  const alarms = template => Object.values(template.Resources).filter(resource => resource.Type === "AWS::CloudWatch::Alarm").map(resource => resource.Properties);
  const appAlarms = alarms(app), mailAlarms = alarms(mail);
  const names = [...appAlarms, ...mailAlarms].map(alarm => alarm.AlarmName).sort();
  assert.deepEqual(names, ["DanzStak-Api-5xx-Rate", "DanzStak-AuthApi-Errors", "DanzStak-CallSignaling-Errors", "DanzStak-Doors-Full", "DanzStak-Lambda-Throttles", "DanzStak-Mail-Bounces", "DanzStak-Mail-Complaints", "DanzStak-Signup-Surge", "DanzStak-Sms-Failures"], "every alarm in the spec: 5xx over 1%, Lambda error spikes, mail complaints, text failures, a sign-up surge, the doors full");
  for (const alarm of [...appAlarms, ...mailAlarms]) {
    assert.match(alarm.AlarmName, /^DanzStak-[A-Za-z0-9-]+$/);
    assert.deepEqual(alarm.AlarmActions, [{ Ref: "AlarmTopic" }], `${alarm.AlarmName} tells the owner`);
    assert.deepEqual(alarm.OKActions, [{ Ref: "AlarmTopic" }], `${alarm.AlarmName} says when it's clear`);
    assert.equal(alarm.TreatMissingData, "notBreaching", `${alarm.AlarmName}: a quiet night is not an alarm`);
    assert.ok(alarm.AlarmDescription && alarm.AlarmDescription.length > 10);
  }
  const rate = appAlarms.find(alarm => alarm.AlarmName === "DanzStak-Api-5xx-Rate");
  assert.deepEqual([rate.Threshold, rate.ComparisonOperator, rate.EvaluationPeriods], [1, "GreaterThanThreshold", 5], "5xx above 1% for 5 minutes");
  assert.match(rate.Metrics.find(metric => metric.ReturnData).Expression, /100 \* FILL\(errors, 0\) \/ requests/);
  assert.equal(mailAlarms.find(alarm => alarm.AlarmName === "DanzStak-Mail-Complaints").Threshold, 0.001, "1 complaint in 1,000, the Christmas card brake");
  assert.equal(mailAlarms.find(alarm => alarm.AlarmName === "DanzStak-Mail-Bounces").Threshold, 0.05, "5% bounces, the Christmas card brake");

  // The owner's email comes in at deploy time; nothing private is in the files.
  for (const [name, template] of [["app", app], ["mail", mail]]) {
    const text = JSON.stringify(template);
    assert.equal(template.Parameters.AlarmEmail.NoEcho, true, `${name}: the email isn't echoed back`);
    assert.ok(!/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+\.[A-Za-z]{2,}/.test(text.replace(/\^\[\^\\\\s@\][^"]*/g, "")), `${name}: no email address in the file`);
    assert.ok(!/\b\d{12}\b/.test(text), `${name}: no account number`);
    const topic = template.Resources.AlarmTopic;
    assert.equal(topic.Type, "AWS::SNS::Topic");
    assert.deepEqual(topic.Properties.Subscription, [{ Protocol: "email", Endpoint: { Ref: "AlarmEmail" } }]);
  }
  assert.equal(app.Resources.Dashboard.Properties.DashboardName, "DanzStak-Live");
  const dashboard = JSON.parse(app.Resources.Dashboard.Properties.DashboardBody["Fn::Sub"]);
  assert.ok(dashboard.widgets.length >= 8, "Lambda, API, sign-ups, mail, CDN and DynamoDB on one page");

  // The metrics the alarms watch are written by the Auth API.
  for (const alarm of appAlarms.filter(item => item.Namespace === O.METRIC_NAMESPACE)) assert.ok(Object.values(O.ALARM_METRICS).includes(alarm.MetricName), `${alarm.MetricName} is written by the Auth API`);
  const line = JSON.parse(O.metricLine({ signups: 1, smsFailed: 2, posts: 5, junk: 1, reports: 0 }, 1765000000000));
  assert.deepEqual(line._aws.CloudWatchMetrics, [{ Namespace: "DanzStak", Dimensions: [[]], Metrics: [{ Name: "Signups", Unit: "Count" }, { Name: "SmsFailed", Unit: "Count" }] }]);
  assert.deepEqual([line.Signups, line.SmsFailed, line.Posts, line.junk], [1, 2, undefined, undefined], "only the watched counts, only numbers");
  assert.equal(O.metricLine({ posts: 3 }, 1), "", "nothing to write, no line");
  const printed = [];
  const ops = O.createOps({ authenticate: async () => null, ownerSubs: async () => [], corsHeaders: () => ({}), allowedOrigins: new Set(), sha256: x => x, getDay: async () => null, addToDay: async () => { throw new Error("db down"); }, markActive: async () => {}, places: async () => null, waitlist: async () => null, epksPublished: async () => null, lambdaHealth: async () => null, emailHealth: async () => null, githubRuns: async () => null, print: text => printed.push(text) });
  await ops.bump({ signups: 1 });
  ops.metric({ signupsRefused: 1 });
  assert.equal(printed.length, 2, "a sign-up and a refused sign-up are written as metrics, even when the daily count fails");
  assert.equal(JSON.parse(printed[1]).SignupsRefusedFull, 1);

  // The health strip.
  assert.equal(O.alarmsOf(null), null, "unreadable alarms are unknown, never all-clear");
  assert.deepEqual(O.alarmsOf([{ name: "DanzStak-Sms-Failures", state: "ALARM" }, { name: "DanzStak-Doors-Full", state: "OK" }, { name: "Someone-Else", state: "ALARM" }, { name: "DanzStak-Api-5xx-Rate", state: "ALARM" }]), { total: 3, firing: ["DanzStak-Api-5xx-Rate", "DanzStak-Sms-Failures"] });

  // Wiring.
  const index = read("infrastructure/auth-api/index.mjs");
  assert.match(index, /AlarmNamePrefix: "DanzStak-"/);
  assert.match(index, /if \(!seat\.ok\) \{ ops\.metric\(\{ signupsRefused: 1 \}\);/, "a sign-up sent to the waitlist is counted");
  assert.ok(!/PutMetricData/.test(index), "metrics go through the log, not an API call");
  const deploy = read("aws-deploy-auth-api.ps1");
  assert.match(deploy, /Sid = "AlarmStates"; Effect = "Allow"; Action = @\("cloudwatch:DescribeAlarms"\); Resource = "\*" \}/, "DescribeAlarms only works on every alarm (AWS can't narrow it), and it only reads states");
  assert.match(deploy, /\$_\.Sid -eq 'AlarmStates'[\s\S]{0,120}\$opsAlarms\.Resource\)" -ne '\*'/, "a live role still on the old narrow grant gets this one");
  assert.ok(!/AlarmStates[^\n]*:alarm:DanzStak-\*/.test(deploy), "no narrow alarm grant: AWS cannot scope this read");
  const page = read("assets/ops.js");
  for (const name of names) assert.ok(page.includes(`"${name}"`), `the page has plain words for ${name}`);
  console.log("PASS test-monitoring-templates");
})().catch(error => { console.error(error); process.exit(1); });
