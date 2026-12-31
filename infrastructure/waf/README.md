# Web firewall (AWS WAF) as code

Two web ACLs protect DanzStak today. Both were made by hand (the website's in the Amplify console on 29 Dec 2026)
and are adopted into CloudFormation here **by import**: import records the live resources in a stack and changes
nothing about them. No second web ACL is made and there is no moment without protection.

| Stack (us-east-1) | Template | Web ACL | Protects |
|---|---|---|---|
| `DANZSTAK-WAF-Site` | `site-firewall.json` | `CreatedByAmplify-d31oovi2mos5iz-…` (CLOUDFRONT scope) | Amplify app `d31oovi2mos5iz`: every branch and domain (danzstak.com, www, sigmund, review, and the amplifyapp.com branch addresses) |
| `DANZSTAK-WAF-Cognito` | `cognito-firewall.json` | `DANZSTAK-Cognito-Protection` (REGIONAL) | Cognito user pool `us-east-1_qA4B46ilc`: the hosted sign-up and sign-in pages and the Cognito API |

Both web ACLs and both associations are `DeletionPolicy: Retain` and `UpdateReplacePolicy: Retain`: deleting a stack
never removes the firewall. The account number is never written down: templates use `${AWS::AccountId}` and the
import script reads it in CloudShell.

## What each firewall does (matches live, 30 Dec 2026)

- **Website** (default Allow), three AWS managed rule groups, each with its own rules' actions (no override to Count):
  0 `AWSManagedRulesAmazonIpReputationList`, 1 `AWSManagedRulesCommonRuleSet`, 2 `AWSManagedRulesKnownBadInputsRuleSet`.
  Anti-DDoS low-reputation mode: active under DDoS. Amplify reaches the web ACL through a resource policy it attached
  when the console associated it; that policy is Amplify's and is not in the template.
- **Sign-in** (default Allow), one rate rule `DANZSTAK-Signup-RateLimit`: more than 100 requests in 5 minutes from one IP
  to a path starting `/signup` is **counted**, not blocked.

## Coverage

| Part of DanzStak | Web firewall | Other protection |
|---|---|---|
| Website and its files (Amplify) | Website web ACL | CloudFront DDoS protection |
| Sign-up and sign-in (Cognito) | Sign-in web ACL | Cognito's own limits |
| `api.danzstak.com` (DANZSTAK-Auth-HTTP-API) | None: HTTP APIs cannot take a web ACL | Stage throttling (250/s, burst 500); per-member caps in the code (codes, checks, reports) |
| DANZSTAK-Posts-HTTP-API | None | Stage throttling (10/s, burst 20) |

A web firewall in front of the APIs would need CloudFront in front of them (not added; owner decision).

## Adopting the live web ACLs (once, CloudShell, after this PR merges)

1. `cd ~/danzstak-web && git pull -q`
2. `bash scripts/waf-import.sh plan`: checks that the website and the user pool are on the expected web ACLs, then creates
   one IMPORT change set per stack and prints them. Every line must read `Import`. **Nothing changes yet.**
3. Show the two tables to the owner. Only after a yes: `bash scripts/waf-import.sh execute`. It runs the change sets,
   waits for IMPORT_COMPLETE, runs drift detection (expect `IN_SYNC` and an empty table) and checks the associations again.
4. `node scripts/waf-smoke.cjs` (any machine with Playwright): normal use must show 0 web-firewall 403s.

If step 2 prints anything other than Import, or stops, run `bash scripts/waf-import.sh cancel` (it only removes stacks that
were never run and hold nothing) and bring the output back.

## Changing a rule later

Edit the template in a PR (the test `test-waf-templates.cjs` keeps the guard rails), then in CloudShell:
`aws cloudformation create-change-set --region us-east-1 --stack-name <stack> --change-set-name <name> --template-body file://infrastructure/waf/<file>.json --parameters ...`
review it with `describe-change-set`, and run it with `execute-change-set` after the owner's yes.
Never change these web ACLs in the Amplify or WAF console again: `bash scripts/waf-import.sh drift` shows any difference.

## Rollback

- **Adoption:** delete the stack (`aws cloudformation delete-stack --region us-east-1 --stack-name <stack>`). Retain keeps
  the web ACL and its association exactly as they are; the firewall keeps running. Then import again when ready.
- **A rule change that blocks real traffic:** revert the template commit and run the change-set steps above. In an
  emergency, set only the offending rule inside the group to Count in the WAF console (never turn a whole group off),
  then put the same change in the template and run `drift` to confirm they match.

## Smoke test

`node scripts/waf-smoke.cjs` opens home, feed, new post, EPK, EPK builder, SYNC, messages, profile, gigs, royalties,
Signal and help, follows the sign-up and log-in redirects to the hosted pages, and fails on any 403 from the website or
the sign-in domain. It also shows that the API answers (401 without a session). It creates nothing and submits nothing.

## Cost (list price, before credits)

| | Through 31 Jan 2027 | From 1 Feb 2027 |
|---|---|---|
| Amplify firewall fee (Amplify's charge) | $15.00/month | $15.00/month |
| Website web ACL | $5 web ACL + 3 × $1 rule groups = $8.00 | 1 protected resource × $0.01/h ≈ $7.30 |
| Sign-in web ACL | $5 web ACL + 1 × $1 rule = $6.00 | 1 protected resource ≈ $7.30 |
| Requests | $0.60 per million (well under $0.10 today) | $0.60 per million inspected |
| **Total** | **≈ $29/month** ($23 of it the website) | **≈ $29.60/month** |

From 1 Feb 2027 web ACL, rule and rule-group fees end; every request a web ACL inspects is $0.60 per million whatever the
action; AWS managed rule groups used here are standard (no premium fee). At 10 million site requests a month the
request line is about $6. No paid rule groups (Bot Control, Fraud Control) are used; adding one needs the owner's yes.

## Proposals (not applied; each needs the owner's yes)

- **API route limits:** `proposed-route-limits.json` (stage `$default` of DANZSTAK-Auth-HTTP-API), stricter on sign-in,
  sign-up, codes and redeem routes. HTTP API limits are shared by everyone calling a route, so they cap cost and load, not
  one person. Apply: `aws apigatewayv2 update-stage --region us-west-1 --api-id <Auth HTTP API id> --stage-name '$default' --route-settings file://infrastructure/waf/proposed-route-limits.json`.
  Undo: the same command with each route's settings removed (`aws apigatewayv2 delete-route-settings --region us-west-1 --api-id <id> --stage-name '$default' --route-key '<route>'`).
- **Sign-up rule to Block:** see the PR. It stays Count until the owner approves.
