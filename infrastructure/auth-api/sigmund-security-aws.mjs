// The morning security check's run in the finder function (queue row SIGMUND-SECURITY; sigmund-security.mjs holds the
// rules). The rule DANZSTAK-Sigmund-Security calls the finder with {"source":"danzstak.security-check"} at 7:20 a.m.
// San Francisco time, after the night runs and the system check, before 9 a.m.
//
// What reads what (finder.md Part 8):
//   - AWS (aws-audit, backups): through DANZSTAK-Sigmund-Audit, a role only the finder's own role can take, read only;
//     its one write is the day's report to reports/ in his private bucket. It has no secretsmanager:GetSecretValue.
//   - GitHub (github-watch) and Stripe (stripe-read): read-only keys the owner pastes into Secrets Manager himself, read
//     by the finder's own role only while their switch is on. A key is never logged or kept.
//   - dns and DanzStak's own hosts (ports, pages, cookies): public, his user agent.
// The run log is counts only; the findings go to the private report and Admin → Sigmund, nowhere else.
import { levelFromLog } from "./sigmund-lockdown.mjs";
import { nightLines, parseNight } from "./sigmund-night.mjs";
import { connect } from "node:net";
import { resolveMx, resolveTxt } from "node:dns/promises";
import { CONNECTOR_NAMES, connectorStates, connectorsOff } from "./sigmund-connectors.mjs";
import { MEMORY_TABLE, dynamoMemoryStore, keys as memoryKeys } from "./sigmund-memory-table.mjs";
import { OWN_HOSTS, REGIONS, reportFile, reportIsClean, runSecurityCheck, sfDate } from "./sigmund-security.mjs";

export const AUDIT_ROLE = "DANZSTAK-Sigmund-Audit";
export const REPORTS_PREFIX = "reports/";
export const GITHUB_SECRET = "danzstak/github/sigmund-watch";
export const STRIPE_SECRET = "danzstak/stripe/sigmund-read";
export const REPO = "danzstak/danzstak-web";
export const OWNER_GROUP = "danzstak-owner";
export const ACCESS_LOG_GROUP = "/aws/apigateway/DANZSTAK-Auth-HTTP-API";
export const OPS_LOG_PK = "ops-log";
export const DAYS_KEPT = 14;
const SETTINGS_ID = "ops#sigmund";
const USER_AGENT = "DanzStakSigmund/1.0 (+https://danzstak.com)";
const S = value => ({ S: String(value) });

// The run: switches, baseline, the check, the save. `build` gives the parts (AWS here, fixtures in the tests).
export function createSecurityRun({ build, clock = Date.now, log = () => {} }) {
  return async () => {
    const parts = await build();
    let on;
    try { const off = connectorsOff(connectorStates(await parts.connectors())); on = name => !off.includes(name); }
    catch { console.warn("Sigmund security check", { stopped: "CONNECTORS_UNREAD" }); return { ok: false, stopped: "CONNECTORS_UNREAD" }; }
    const settings = await parts.settings().catch(() => ({}));
    const io = await parts.io({ on });
    const security = await runSecurityCheck({ io, on, baseline: settings.baseline || {}, answers: settings.answers || {}, clock, log });
    let file = reportFile({ security, system: settings.system?.date === security.date ? settings.system : null, night: settings.night ? nightLines(settings.night, clock()) : null });
    // A report that would carry anything shaped like a key, an address or an IP keeps its states and counts only.
    if (!reportIsClean(file)) file = { ...file, security: { ...file.security, lines: file.security.lines.map(({ names, ...rest }) => ({ ...rest, ...(names ? { note: rest.note || "NAMES_HELD" } : {}) })) } };
    let saved = false;
    if (on("backups") && io.aws?.putReport) {
      try { await io.aws.putReport(`${REPORTS_PREFIX}${security.date}.json`, file); saved = true; }
      catch (error) { log("Sigmund security report not saved", error?.name || "Error"); }
    }
    const summary = { date: security.date, at: security.at, red: security.red, amber: security.amber, green: security.green, saved };
    const days = [summary, ...(Array.isArray(settings.days) ? settings.days : []).filter(day => day?.date !== summary.date)].slice(0, DAYS_KEPT);
    // The answer's marks go to Admin only, beside their line, never into the saved report.
    const lines = file.security.lines.map((item, at) => (security.lines[at].ids ? { ...item, ids: security.lines[at].ids } : item));
    await parts.save({ last: { ...summary, lines }, days, baseline: security.baseline });
    console.log("Sigmund security check", { red: summary.red, amber: summary.amber, green: summary.green, saved });
    return { ok: true, ...summary };
  };
}

// --- The AWS parts --------------------------------------------------------------------------------------------------
const iso = value => (value instanceof Date ? value.toISOString() : String(value || ""));
async function pages(send, first, next, items) {
  const out = []; let token, turns = 0;
  do { const page = await send(first(token)); out.push(...(items(page) || [])); token = next(page); turns += 1; } while (token && turns < 50);
  return out;
}

// CloudWatch Logs Insights: one query, waited for (at most a minute).
async function insights(logs, Commands, { groups, startMs, endMs, query }) {
  const { queryId } = await logs.send(new Commands.StartQueryCommand({ logGroupNames: groups, startTime: Math.floor(startMs / 1000), endTime: Math.floor(endMs / 1000), queryString: query, limit: 1000 }));
  for (let turn = 0; turn < 30; turn += 1) {
    await new Promise(resolve => setTimeout(resolve, 2000));
    const answer = await logs.send(new Commands.GetQueryResultsCommand({ queryId }));
    if (answer.status === "Complete") return (answer.results || []).map(row => Object.fromEntries(row.map(cell => [cell.field, cell.value])));
    if (["Failed", "Cancelled", "Timeout"].includes(answer.status)) throw Object.assign(new Error("Query failed"), { name: "QueryFailed" });
  }
  throw Object.assign(new Error("Query too slow"), { name: "QueryTimeout" });
}

export async function auditAws(env) {
  const [sts, iam, trail, s3, s3control, secrets, logs, cognito, ses, ec2, lambda, backup, dynamo] = await Promise.all([
    import("@aws-sdk/client-sts"), import("@aws-sdk/client-iam"), import("@aws-sdk/client-cloudtrail"), import("@aws-sdk/client-s3"), import("@aws-sdk/client-s3-control"),
    import("@aws-sdk/client-secrets-manager"), import("@aws-sdk/client-cloudwatch-logs"), import("@aws-sdk/client-cognito-identity-provider"), import("@aws-sdk/client-sesv2"),
    import("@aws-sdk/client-ec2"), import("@aws-sdk/client-lambda"), import("@aws-sdk/client-backup"), import("@aws-sdk/client-dynamodb")
  ]);
  const home = env.AWS_REGION || "us-west-1", roleArn = String(env.AUDIT_ROLE_ARN || "");
  if (!roleArn) throw Object.assign(new Error("No audit role"), { name: "NoAuditRole" });
  const taken = await new sts.STSClient({ region: home }).send(new sts.AssumeRoleCommand({ RoleArn: roleArn, RoleSessionName: "sigmund-security", DurationSeconds: 900 }));
  const credentials = { accessKeyId: taken.Credentials.AccessKeyId, secretAccessKey: taken.Credentials.SecretAccessKey, sessionToken: taken.Credentials.SessionToken };
  const account = roleArn.split(":")[4];
  const client = (Kind, region, extra = {}) => new Kind({ region, credentials, maxAttempts: 3, ...extra });
  const iamClient = client(iam.IAMClient, "us-east-1"), s3Client = client(s3.S3Client, "us-east-1", { followRegionRedirects: true });
  const each = async run => (await Promise.all(REGIONS.map(region => run(region)))).flat();
  const lookup = async (region, attribute, since) => pages(params => client(trail.CloudTrailClient, region).send(new trail.LookupEventsCommand(params)), token => ({ LookupAttributes: [attribute], StartTime: new Date(since), ...(token ? { NextToken: token } : {}) }), page => page.NextToken, page => page.Events);
  const event = raw => { try { return JSON.parse(raw.CloudTrailEvent || "{}"); } catch { return {}; } };
  return {
    users: () => pages(params => iamClient.send(new iam.ListUsersCommand(params)), marker => (marker ? { Marker: marker } : {}), page => (page.IsTruncated ? page.Marker : null), page => (page.Users || []).map(user => ({ name: user.UserName, created: iso(user.CreateDate) }))),
    accessKeys: name => pages(params => iamClient.send(new iam.ListAccessKeysCommand(params)), marker => ({ UserName: name, ...(marker ? { Marker: marker } : {}) }), page => (page.IsTruncated ? page.Marker : null), page => (page.AccessKeyMetadata || []).map(key => ({ created: iso(key.CreateDate) }))),
    roles: () => pages(params => iamClient.send(new iam.ListRolesCommand(params)), marker => (marker ? { Marker: marker } : {}), page => (page.IsTruncated ? page.Marker : null), page => (page.Roles || []).map(role => ({ name: role.RoleName, created: iso(role.CreateDate), serviceLinked: String(role.Path || "").startsWith("/aws-service-role/") }))),
    // IAM is a global service: its events are kept in us-east-1.
    trailEvents: async ({ source, since }) => (await lookup("us-east-1", { AttributeKey: "EventSource", AttributeValue: source }, since)).map(raw => ({ name: raw.EventName, roleName: event(raw).requestParameters?.roleName || "", by: event(raw).userIdentity?.sessionContext?.sessionIssuer?.userName || event(raw).userIdentity?.type || "" })),
    consoleSignIns: async ({ since }) => (await each(region => lookup(region, { AttributeKey: "EventName", AttributeValue: "ConsoleLogin" }, since))).map(raw => { const detail = event(raw); return { at: iso(raw.EventTime), root: detail.userIdentity?.type === "Root", ip: detail.sourceIPAddress || "" }; }),
    trails: async () => {
      const list = (await client(trail.CloudTrailClient, home).send(new trail.DescribeTrailsCommand({ includeShadowTrails: true }))).trailList || [];
      const unique = [...new Map(list.map(item => [item.TrailARN, item])).values()];
      return Promise.all(unique.map(async item => ({ name: item.Name, logging: (await client(trail.CloudTrailClient, item.HomeRegion || home).send(new trail.GetTrailStatusCommand({ Name: item.TrailARN }))).IsLogging === true })));
    },
    accountPublicAccess: async () => (await client(s3control.S3ControlClient, home).send(new s3control.GetPublicAccessBlockCommand({ AccountId: account }))).PublicAccessBlockConfiguration || null,
    buckets: async () => ((await s3Client.send(new s3.ListBucketsCommand({}))).Buckets || []).map(bucket => bucket.Name),
    bucketIsPublic: async name => {
      try { return (await s3Client.send(new s3.GetBucketPolicyStatusCommand({ Bucket: name }))).PolicyStatus?.IsPublic === true; }
      catch (error) { if (error?.name === "NoSuchBucketPolicy") return false; throw error; }
    },
    // Names and dates only: never a secret's value (the role is denied it outright).
    secrets: () => each(region => pages(params => client(secrets.SecretsManagerClient, region).send(new secrets.ListSecretsCommand(params)), token => (token ? { NextToken: token } : {}), page => page.NextToken, page => (page.SecretList || []).map(item => ({ name: item.Name, created: iso(item.CreatedDate), changed: iso(item.LastChangedDate) })))),
    refusals: async ({ since }) => {
      const logsClient = client(logs.CloudWatchLogsClient, home), query = "filter status like /^40[13]$/ | stats count(*) as n";
      const [today, week] = await Promise.all([
        insights(logsClient, logs, { groups: [ACCESS_LOG_GROUP], startMs: since, endMs: Date.now(), query }),
        insights(logsClient, logs, { groups: [ACCESS_LOG_GROUP], startMs: since - 7 * 86400000, endMs: since, query })
      ]);
      return { today: Number(today[0]?.n || 0), week: Number(week[0]?.n || 0) };
    },
    ownerGroup: async () => (await ownerMembers()).map(member => member.name),
    ownerIds: async () => (await ownerMembers()).flatMap(member => [member.name, member.sub]).filter(Boolean),
    // The site's lockdown level, from the admin log's own lines for it, whenever they were written.
    lockdown: async () => levelFromLog(await pages(params => client(dynamo.DynamoDBClient, home).send(new dynamo.QueryCommand(params)), start => ({ TableName: env.TOURS_TABLE || "DANZSTAK-Tours", KeyConditionExpression: "userId = :p", FilterExpression: "#a = :set", ExpressionAttributeValues: { ":p": S(OPS_LOG_PK), ":set": S("lockdown_set") }, ProjectionExpression: "note, createdAt", ExpressionAttributeNames: { "#a": "action" }, ...(start ? { ExclusiveStartKey: start } : {}) }), page => page.LastEvaluatedKey, page => (page.Items || []).map(item => ({ note: item.note?.S || "", at: item.createdAt?.S || "" })))),
    adminLog: async ({ since }) => pages(params => client(dynamo.DynamoDBClient, home).send(new dynamo.QueryCommand(params)), start => ({ TableName: env.TOURS_TABLE || "DANZSTAK-Tours", KeyConditionExpression: "userId = :p", FilterExpression: "createdAt >= :since", ExpressionAttributeValues: { ":p": S(OPS_LOG_PK), ":since": S(new Date(since).toISOString()) }, ProjectionExpression: "#a, #b, accountId", ExpressionAttributeNames: { "#a": "action", "#b": "by" }, ...(start ? { ExclusiveStartKey: start } : {}) }), page => page.LastEvaluatedKey, page => (page.Items || []).map(item => ({ action: item.action?.S || "", by: item.by?.S || "", accountId: item.accountId?.S || "" }))),
    sesIdentities: async region => {
      const sesClient = client(ses.SESv2Client, region);
      const list = await pages(params => sesClient.send(new ses.ListEmailIdentitiesCommand(params)), token => (token ? { NextToken: token } : {}), page => page.NextToken, page => page.EmailIdentities);
      return Promise.all(list.map(async item => ({ region, name: item.IdentityName, type: item.IdentityType, dkim: item.IdentityType === "DOMAIN" ? (await sesClient.send(new ses.GetEmailIdentityCommand({ EmailIdentity: item.IdentityName }))).DkimAttributes?.Status || "" : "" })));
    },
    securityGroups: async region => ((await client(ec2.EC2Client, region).send(new ec2.DescribeSecurityGroupsCommand({}))).SecurityGroups || []).map(group => ({
      region, name: group.GroupName || group.GroupId,
      rules: (group.IpPermissions || []).map(rule => ({ world: (rule.IpRanges || []).some(range => range.CidrIp === "0.0.0.0/0") || (rule.Ipv6Ranges || []).some(range => range.CidrIpv6 === "::/0"), ports: rule.IpProtocol === "-1" ? "all" : `${rule.FromPort}-${rule.ToPort}` }))
    })),
    // A setting's value is read here only to test its shape (sigmund-security.mjs keyKinds); it is never kept or logged.
    functions: region => pages(params => client(lambda.LambdaClient, region).send(new lambda.ListFunctionsCommand(params)), marker => (marker ? { Marker: marker } : {}), page => page.NextMarker, page => (page.Functions || []).map(fn => ({ name: fn.FunctionName, settings: fn.Environment?.Variables || {} }))),
    logKeyMatches: async ({ since, pattern }) => each(async region => {
      const logsClient = client(logs.CloudWatchLogsClient, region);
      const groups = (await pages(params => logsClient.send(new logs.DescribeLogGroupsCommand(params)), token => ({ logGroupNamePrefix: "/aws/lambda/", ...(token ? { nextToken: token } : {}) }), page => page.nextToken, page => page.logGroups)).map(group => group.logGroupName).slice(0, 50);
      if (!groups.length) return [];
      const rows = await insights(logsClient, logs, { groups, startMs: since, endMs: Date.now(), query: `filter @message like ${pattern} | stats count(*) as n by @log` });
      // @log is "<account>:<group>": only the group's name is kept.
      return rows.map(row => ({ group: String(row["@log"] || "").split(":").slice(1).join(":"), count: Number(row.n || 0) }));
    }),
    backupJobs: ({ since }) => each(region => pages(params => client(backup.BackupClient, region).send(new backup.ListBackupJobsCommand(params)), token => ({ ByCreatedAfter: new Date(since), ...(token ? { NextToken: token } : {}) }), page => page.NextToken, page => (page.BackupJobs || []).map(job => ({ state: job.State })))),
    copyJobs: ({ since }) => each(region => pages(params => client(backup.BackupClient, region).send(new backup.ListCopyJobsCommand(params)), token => ({ ByCreatedAfter: new Date(since), ...(token ? { NextToken: token } : {}) }), page => page.NextToken, page => (page.CopyJobs || []).map(job => ({ state: job.State })))),
    // The role's one write: the day's report, in reports/ of his private bucket.
    putReport: (key, body) => s3Client.send(new s3.PutObjectCommand({ Bucket: env.BRAIN_BUCKET || "danzstak-sigmund-private", Key: key, Body: JSON.stringify(body), ContentType: "application/json" }))
  };
  async function ownerMembers() {
    const pool = String(env.USER_POOL_ID || "");
    if (!pool) throw Object.assign(new Error("No user pool"), { name: "NoUserPool" });
    const cognitoClient = client(cognito.CognitoIdentityProviderClient, pool.split("_")[0]);
    return pages(params => cognitoClient.send(new cognito.ListUsersInGroupCommand(params)), token => ({ UserPoolId: pool, GroupName: OWNER_GROUP, ...(token ? { NextToken: token } : {}) }), page => page.NextToken, page => (page.Users || []).map(user => ({ name: user.Username, sub: (user.Attributes || []).find(attribute => attribute.Name === "sub")?.Value || "" })));
  }
}

// --- GitHub and Stripe, with the owner's read-only keys -------------------------------------------------------------
export function githubWatch({ token, fetchImpl = fetch, clock = Date.now }) {
  if (!token) return null;
  const get = async (path, { all = false } = {}) => {
    const out = []; let url = `https://api.github.com${path}`;
    for (let turn = 0; url && turn < 10; turn += 1) {
      const response = await fetchImpl(url, { headers: { authorization: `Bearer ${token}`, accept: "application/vnd.github+json", "user-agent": USER_AGENT, "x-github-api-version": "2022-11-28" }, signal: AbortSignal.timeout(15000) });
      if (!response.ok) throw Object.assign(new Error(`GitHub ${response.status}`), { name: `GitHub${response.status}` });
      const body = await response.json();
      if (!all) return body;
      out.push(...body);
      url = /<([^>]+)>;\s*rel="next"/.exec(response.headers.get("link") || "")?.[1] || "";
    }
    return out;
  };
  return {
    settings: async () => { const repo = await get(`/repos/${REPO}`); return { secretScanning: repo.security_and_analysis?.secret_scanning?.status || "", pushProtection: repo.security_and_analysis?.secret_scanning_push_protection?.status || "" }; },
    secretAlerts: async () => (await get(`/repos/${REPO}/secret-scanning/alerts?state=open&per_page=100`, { all: true })).length,
    collaborators: async () => (await get(`/repos/${REPO}/collaborators?affiliation=all&per_page=100`, { all: true })).map(person => person.login),
    deployKeys: async () => (await get(`/repos/${REPO}/keys?per_page=100`, { all: true })).map(key => `${key.id} ${key.title}`),
    // The login only, never a commit's email.
    committers: async () => (await get(`/repos/${REPO}/commits?sha=main&per_page=100&since=${new Date(clock() - 26 * 3600000).toISOString()}`, { all: true })).map(commit => commit.author?.login || commit.committer?.login || "(no login)")
  };
}

export function stripeRead({ key, fetchImpl = fetch }) {
  if (!key) return null;
  return {
    // The mode of the read key the owner gave him: the site's own key is in Secrets Manager, which he never reads.
    mode: async () => (/^(?:rk|sk)_live_/.test(key) ? "live" : "test"),
    webhooks: async () => {
      const response = await fetchImpl("https://api.stripe.com/v1/webhook_endpoints?limit=100", { headers: { authorization: `Bearer ${key}`, "user-agent": USER_AGENT }, signal: AbortSignal.timeout(15000) });
      if (!response.ok) throw Object.assign(new Error(`Stripe ${response.status}`), { name: `Stripe${response.status}` });
      return ((await response.json()).data || []).map(hook => ({ url: hook.url, status: hook.status, events: hook.enabled_events || [] }));
    }
  };
}

// --- Public: DNS and DanzStak's own hosts ---------------------------------------------------------------------------
export const dnsReader = () => ({ mx: host => resolveMx(host), txt: host => resolveTxt(host) });

export function ownHosts({ fetchImpl = fetch, tcp = tcpOpen } = {}) {
  const read = async url => {
    try {
      const response = await fetchImpl(url, { headers: { "user-agent": USER_AGENT }, redirect: "follow", signal: AbortSignal.timeout(15000) });
      if (!response.ok || !/^https:\/\/(?:www\.)?danzstak\.com\//.test(response.url || url)) return { text: "", cookies: [] };
      const text = (await response.text()).slice(0, 3000000);
      return { text, cookies: typeof response.headers.getSetCookie === "function" ? response.headers.getSetCookie() : [] };
    } catch { return { text: "", cookies: [] }; }
  };
  return {
    tcpOpen: (host, port) => (OWN_HOSTS.includes(host) ? tcp(host, port) : Promise.resolve(false)),
    fetchText: async url => (await read(url)).text,
    // The pages, and Log in's own first answer (a redirect, not followed): nothing is signed in.
    servedCookies: async () => {
      const login = await fetchImpl("https://api.danzstak.com/auth/login", { headers: { "user-agent": USER_AGENT }, redirect: "manual", signal: AbortSignal.timeout(15000) }).then(response => (typeof response.headers.getSetCookie === "function" ? response.headers.getSetCookie() : []));
      return login.length ? [...(await Promise.all(["https://danzstak.com/", "https://www.danzstak.com/"].map(read))).flatMap(result => result.cookies), ...login] : [];
    }
  };
}

export function tcpOpen(host, port, timeoutMs = 2500) {
  return new Promise(resolve => {
    const socket = connect({ host, port });
    const done = open => { socket.destroy(); resolve(open); };
    socket.setTimeout(timeoutMs, () => done(false));
    socket.once("connect", () => done(true));
    socket.once("error", () => done(false));
  });
}

// The finder's own parts for the run: the switches and ops#sigmund (his own role), the owner's GitHub and Stripe read
// keys (his own role, only while their switch is on), and the audit role's AWS reads.
export async function buildSecurityFromAws(env = process.env) {
  const [{ DynamoDBClient, GetItemCommand, PutItemCommand, UpdateItemCommand, BatchGetItemCommand, QueryCommand }, { SecretsManagerClient, GetSecretValueCommand }] = await Promise.all([import("@aws-sdk/client-dynamodb"), import("@aws-sdk/client-secrets-manager")]);
  const region = env.AWS_REGION || "us-west-1", db = new DynamoDBClient({ region }), opsTable = env.OPS_TABLE || "DANZSTAK-Sessions";
  const memory = dynamoMemoryStore({ db, commands: { GetItemCommand, PutItemCommand, BatchGetItemCommand, QueryCommand }, tableName: env.MEMORY_TABLE || MEMORY_TABLE });
  const secretText = async (name, fields) => {
    try {
      const value = (await new SecretsManagerClient({ region }).send(new GetSecretValueCommand({ SecretId: name }))).SecretString || "";
      try { const parsed = JSON.parse(value); for (const field of fields) if (parsed[field]) return String(parsed[field]).trim(); } catch {}
      return value.trim();
    } catch { return ""; }
  };
  const parse = text => { try { return JSON.parse(text || ""); } catch { return null; } };
  return {
    connectors: async () => {
      const items = await Promise.all(CONNECTOR_NAMES.map(name => memory.get(memoryKeys.settingsConnector(name))));
      return Object.fromEntries(items.filter(item => typeof item?.sk === "string" && item.sk.startsWith("connector#")).map(item => [item.sk.slice(10), { on: item.on, at: item.at }]));
    },
    settings: async () => {
      const item = (await db.send(new GetItemCommand({ TableName: opsTable, Key: { sessionId: S(SETTINGS_ID) }, ProjectionExpression: "securityDays, securityBaseline, securityAnswers, systemCheck, nightShift" }))).Item || {};
      return { days: parse(item.securityDays?.S) || [], baseline: parse(item.securityBaseline?.S) || {}, answers: parse(item.securityAnswers?.S) || {}, system: parse(item.systemCheck?.S), night: parseNight(item.nightShift?.S) };
    },
    save: ({ last, days, baseline }) => db.send(new UpdateItemCommand({ TableName: opsTable, Key: { sessionId: S(SETTINGS_ID) }, UpdateExpression: "SET securityLast = :l, securityDays = :d, securityBaseline = :b", ExpressionAttributeValues: { ":l": S(JSON.stringify(last)), ":d": S(JSON.stringify(days)), ":b": S(JSON.stringify(baseline)) } })),
    io: async ({ on }) => ({
      aws: on("aws-audit") || on("backups") ? await auditAws(env).catch(error => { console.warn("Sigmund security check", { auditRole: error?.name || "Error" }); return null; }) : null,
      github: on("github-watch") ? githubWatch({ token: await secretText(env.GITHUB_WATCH_SECRET_NAME || GITHUB_SECRET, ["token", "key", "value"]) }) : null,
      stripe: on("stripe-read") ? stripeRead({ key: await secretText(env.STRIPE_READ_SECRET_NAME || STRIPE_SECRET, ["key", "apiKey", "value"]) }) : null,
      dns: dnsReader(),
      net: ownHosts()
    })
  };
}

export const securityRunFromAws = (env, clock = Date.now) => createSecurityRun({ build: () => buildSecurityFromAws(env), clock, log: (message, name) => console.warn(message, { errorName: name }) });
export { sfDate };
