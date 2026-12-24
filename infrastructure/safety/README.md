# DANZSTAK-Safety (MEDIA-SAFETY)

Looks at every photo and video that reaches DanzStak and hides what looks like porn until the owner decides. `media-check.mjs` has the rules, `words-check.mjs` the public words, `stills.mjs` the video frames, `index.mjs` the AWS side, `template.yaml` the stack. The owner's list is in Admin → Reports (`infrastructure/auth-api/safety-desk.mjs`, `assets/ops-safety.js`).

**Deploying it is not part of `deploy.yml`.** It is its own stack, created switched off (`State: DISABLED`), and goes on only with the owner's yes.

The zip: `index.mjs`, `media-check.mjs`, `words-check.mjs`, `stills.mjs`, `hidden.jpg` and a static Linux x64 `ffmpeg` (executable) at the top level. The AWS SDK comes with the Lambda runtime.

Costs: Rekognition charges per picture; each video frame is one picture (20 at most a video). A picture where something was found also has its faces' ages looked at. The day's cap is `DAY_CAP`; over it, files wait for the next night's sweep.

Limits, so nobody relies on it for more than it is: the check is a guess and misses things; it reads no SYNC words and no friends-only or Tribe posts; it can't see live calls; a video is looked at by stills, so something between two of them can pass.
