// Checks the web-firewall templates (infrastructure/waf) against the rules in infrastructure/waf/README.md.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const read = (f) => fs.readFileSync(path.join(__dirname, f), "utf8").replace(/\r\n/g, "\n");
let passed = 0;
const t = (name, fn) => { fn(); passed++; };

const site = JSON.parse(read("infrastructure/waf/site-firewall.json"));
const cognito = JSON.parse(read("infrastructure/waf/cognito-firewall.json"));
const script = read("scripts/waf-import.sh");
const all = [site, cognito];

t("every resource is kept if its stack is deleted or replaced", () => {
  for (const tpl of all) for (const [id, r] of Object.entries(tpl.Resources)) {
    assert.strictEqual(r.DeletionPolicy, "Retain", id); assert.strictEqual(r.UpdateReplacePolicy, "Retain", id);
  }
});
t("no Outputs (an IMPORT change set cannot add them)", () => { for (const tpl of all) assert.ok(!tpl.Outputs); });
t("no account number in the templates or the import script", () => {
  for (const s of [read("infrastructure/waf/site-firewall.json"), read("infrastructure/waf/cognito-firewall.json"), script]) assert.ok(!/\b\d{12}\b/.test(s));
});
t("site web ACL: CLOUDFRONT scope, Allow by default, the three AWS rule groups in order, none overridden", () => {
  const p = site.Resources.SiteWebAcl.Properties;
  assert.strictEqual(p.Scope, "CLOUDFRONT"); assert.deepStrictEqual(p.DefaultAction, { Allow: {} });
  assert.deepStrictEqual(p.Rules.map((r) => [r.Priority, r.Statement.ManagedRuleGroupStatement.Name, JSON.stringify(r.OverrideAction)]), [
    [0, "AWSManagedRulesAmazonIpReputationList", '{"None":{}}'],
    [1, "AWSManagedRulesCommonRuleSet", '{"None":{}}'],
    [2, "AWSManagedRulesKnownBadInputsRuleSet", '{"None":{}}'],
  ]);
  for (const r of p.Rules) { assert.strictEqual(r.Name, "AWS-" + r.Statement.ManagedRuleGroupStatement.Name); assert.ok(!r.Statement.ManagedRuleGroupStatement.RuleActionOverrides, r.Name); }
});
t("site association targets the Amplify app ARN", () => {
  const a = site.Resources.SiteWebAclAssociation.Properties;
  assert.match(a.ResourceArn["Fn::Sub"], /:amplify:\$\{AmplifyRegion\}:\$\{AWS::AccountId\}:apps\/\$\{AmplifyAppId\}$/);
  assert.deepStrictEqual(a.WebACLArn, { "Fn::GetAtt": ["SiteWebAcl", "Arn"] });
});
t("sign-in web ACL: REGIONAL, one rate rule on /signup, still Count", () => {
  const p = cognito.Resources.CognitoWebAcl.Properties;
  assert.strictEqual(p.Scope, "REGIONAL"); assert.strictEqual(p.Rules.length, 1);
  const r = p.Rules[0]; const rb = r.Statement.RateBasedStatement;
  assert.deepStrictEqual(r.Action, { Count: {} }, "stays Count until the owner approves Block");
  assert.strictEqual(rb.AggregateKeyType, "IP"); assert.strictEqual(rb.EvaluationWindowSec, 300);
  assert.strictEqual(rb.ScopeDownStatement.ByteMatchStatement.SearchString, "/signup");
  assert.match(cognito.Resources.CognitoWebAclAssociation.Properties.ResourceArn["Fn::Sub"], /:cognito-idp:\$\{AWS::Region\}:\$\{AWS::AccountId\}:userpool\/\$\{UserPoolId\}$/);
});
t("no country or IP blocking, no paid rule groups", () => {
  const s = JSON.stringify(all);
  assert.ok(!/GeoMatchStatement|IPSetReferenceStatement|IPSet"/.test(s));
  assert.ok(!/BotControl|ATPRuleSet|ACFPRuleSet|AntiDDoSRuleSet|APISecurity|AISecurity/.test(s));
  assert.ok(!/"Block"/.test(s), "nothing set to Block in these templates");
});
t("import script only imports, checks live first and keeps change sets unrun on plan", () => {
  assert.match(script, /--change-set-type IMPORT/);
  assert.ok(!/create-stack |update-stack |deploy /.test(script));
  assert.match(script, /plan\)\n\s+check_live/); assert.match(script, /execute\)\n\s+check_live/);
  assert.ok(!/execute-change-set/.test(script.split("plan)")[1].split(";;")[0]));
});
console.log(`test-waf-templates: ${passed} passed`);
