# 84 · Sigmund's nightly self-test

**Owner, 26 Dec 2026, through his teacher:** "sigmund needs self emprovment so its gets smarter"; "ok" to about $9 to $18 a month. The design is the teacher's.

## Built (off)

- Ten questions a night from the test sets, and from `sigmund-eval/self-test/extra.json` when the teacher adds course questions there. At most six he missed last time, then the ones not asked for longest.
- He answers as he would a signed-in member. A second model call grades the answer against the question's pass rule.
- The night is kept in `sigmund-eval/self-test/<date>.json` in the private bucket: question, answer, pass or miss, why, and whether the same question was missed before. No answer or no grade counts as neither.
- The hard stop is 60 cents a night, counted apart from the members' $15 a day.
- **The limit:** he never changes his own rules, prices or facts. The test finds the gap, the teacher writes the lesson from real sources, it is built, the owner says yes.

## To switch it on (owner's typed yes, after the Auth API deploy)

EventBridge rule `DANZSTAK-Sigmund-SelfTest`, `cron(0/3 14 ? * * *)` (6 to 7 a.m. San Francisco in winter, after the finder's last run), target the Auth API with the input `{"source":"danzstak.selftest"}`, and the permission for that rule to call it. It stops by itself after ten questions. To switch it off, disable the rule.

## Later

A self-check before an answer where he has slipped before (sums, dates, "here are N"); the topics he couldn't answer, once the privacy words are OK'd; a chart in Admin.

Check: `test-sigmund-self-test.cjs`.
