# Builds the two monitoring templates (spec 49 part 5) as JSON, so they can be read without a YAML library.
# Run: python3 infrastructure/monitoring/build-templates.py  (test-monitoring-templates.cjs checks the files match).
import json, pathlib
here = pathlib.Path(__file__).parent
EMAIL = {"Type": "String", "Description": "Where alarms go. Given at deploy time in CloudShell; never written in the repository.", "AllowedPattern": r"^[^\s@]+@[^\s@]+\.[^\s@]+$", "NoEcho": True}
def topic(name):
    return {"Type": "AWS::SNS::Topic", "Properties": {"TopicName": name, "DisplayName": "DanzStak", "Subscription": [{"Protocol": "email", "Endpoint": {"Ref": "AlarmEmail"}}]}}
def alarm(name, description, metric, threshold, period, evaluations=1, comparison="GreaterThanOrEqualToThreshold", stat="Sum", dims=None, namespace="DanzStak"):
    props = {"AlarmName": name, "AlarmDescription": description, "Namespace": namespace, "MetricName": metric, "Statistic": stat, "Period": period, "EvaluationPeriods": evaluations, "DatapointsToAlarm": evaluations, "Threshold": threshold, "ComparisonOperator": comparison, "TreatMissingData": "notBreaching", "AlarmActions": [{"Ref": "AlarmTopic"}], "OKActions": [{"Ref": "AlarmTopic"}]}
    if dims: props["Dimensions"] = [{"Name": k, "Value": v} for k, v in dims.items()]
    return {"Type": "AWS::CloudWatch::Alarm", "Properties": props}
def lam(fn, metric, stat="Sum"):
    return {"Id": "x", "MetricStat": {"Metric": {"Namespace": "AWS/Lambda", "MetricName": metric, "Dimensions": [{"Name": "FunctionName", "Value": fn}]}, "Period": 300, "Stat": stat}, "ReturnData": False}
AUTH, SIGNAL = "DANZSTAK-Auth-API", "DANZSTAK-Call-Signaling"

throttles = {"Type": "AWS::CloudWatch::Alarm", "Properties": {"AlarmName": "DanzStak-Lambda-Throttles", "AlarmDescription": "AWS held back the Auth API or call-signaling (concurrency limit). Members may see failures.", "EvaluationPeriods": 1, "DatapointsToAlarm": 1, "Threshold": 1, "ComparisonOperator": "GreaterThanOrEqualToThreshold", "TreatMissingData": "notBreaching", "AlarmActions": [{"Ref": "AlarmTopic"}], "OKActions": [{"Ref": "AlarmTopic"}],
  "Metrics": [{**lam(AUTH, "Throttles"), "Id": "a"}, {**lam(SIGNAL, "Throttles"), "Id": "s"}, {"Id": "total", "Expression": "FILL(a, 0) + FILL(s, 0)", "Label": "Throttles", "ReturnData": True}]}}
api = lambda metric: {"Namespace": "AWS/ApiGateway", "MetricName": metric, "Dimensions": [{"Name": "ApiId", "Value": {"Ref": "HttpApiId"}}]}
rate = {"Type": "AWS::CloudWatch::Alarm", "Properties": {"AlarmName": "DanzStak-Api-5xx-Rate", "AlarmDescription": "More than 1% of API requests failed on the server for 5 minutes in a row (only counted when there are at least 20 requests a minute).", "EvaluationPeriods": 5, "DatapointsToAlarm": 5, "Threshold": 1, "ComparisonOperator": "GreaterThanThreshold", "TreatMissingData": "notBreaching", "AlarmActions": [{"Ref": "AlarmTopic"}], "OKActions": [{"Ref": "AlarmTopic"}],
  "Metrics": [{"Id": "errors", "MetricStat": {"Metric": api("5xx"), "Period": 60, "Stat": "Sum"}, "ReturnData": False}, {"Id": "requests", "MetricStat": {"Metric": api("Count"), "Period": 60, "Stat": "Sum"}, "ReturnData": False}, {"Id": "pct", "Expression": "IF(requests >= 20, 100 * FILL(errors, 0) / requests, 0)", "Label": "5xx %", "ReturnData": True}]}}

def widget(x, y, w, h, title, metrics, region="us-west-1", stat="Sum", period=300, extra=None):
    props = {"title": title, "region": region, "stat": stat, "period": period, "view": "timeSeries", "metrics": metrics}
    props.update(extra or {})
    return {"type": "metric", "x": x, "y": y, "width": w, "height": h, "properties": props}
widgets = [
  {"type": "alarm", "x": 0, "y": 0, "width": 24, "height": 3, "properties": {"title": "Alarms", "alarms": ["arn:aws:cloudwatch:us-west-1:${AWS::AccountId}:alarm:" + n for n in ["DanzStak-Api-5xx-Rate", "DanzStak-AuthApi-Errors", "DanzStak-CallSignaling-Errors", "DanzStak-Lambda-Throttles", "DanzStak-Sms-Failures", "DanzStak-Signup-Surge", "DanzStak-Doors-Full"]]}},
  widget(0, 3, 12, 6, "Lambda errors", [["AWS/Lambda", "Errors", "FunctionName", AUTH], ["...", SIGNAL]]),
  widget(12, 3, 12, 6, "Lambda duration p95 (ms)", [["AWS/Lambda", "Duration", "FunctionName", AUTH], ["...", SIGNAL]], stat="p95"),
  widget(0, 9, 12, 6, "Lambda calls and throttles", [["AWS/Lambda", "Invocations", "FunctionName", AUTH], ["...", SIGNAL], ["AWS/Lambda", "Throttles", "FunctionName", AUTH], ["...", SIGNAL]]),
  widget(12, 9, 12, 6, "API requests, 4xx and 5xx", [["AWS/ApiGateway", "Count", "ApiId", "${HttpApiId}"], [".", "4xx", ".", "."], [".", "5xx", ".", "."]]),
  widget(0, 15, 12, 6, "Sign-ups and texts", [["DanzStak", "Signups"], [".", "SignupsRefusedFull"], [".", "SmsSent"], [".", "SmsFailed"], [".", "Reports"]], period=3600),
  widget(12, 15, 12, 6, "Mail (us-east-1)", [["AWS/SES", "Send"], [".", "Bounce"], [".", "Complaint"]], region="us-east-1", period=3600),
  widget(0, 21, 12, 6, "Mail reputation (us-east-1)", [["AWS/SES", "Reputation.BounceRate"], [".", "Reputation.ComplaintRate"]], region="us-east-1", stat="Maximum", period=3600),
  widget(12, 21, 12, 6, "Media CDN", [["AWS/CloudFront", "Requests", "DistributionId", "${MediaDistributionId}", "Region", "Global"], [".", "4xxErrorRate", ".", ".", ".", ".", {"stat": "Average"}], [".", "5xxErrorRate", ".", ".", ".", ".", {"stat": "Average"}]], region="us-east-1"),
  widget(0, 27, 24, 6, "DynamoDB throttled requests", [["AWS/DynamoDB", "ThrottledRequests", "TableName", "DANZSTAK-Sessions", "Operation", "UpdateItem"], ["AWS/DynamoDB", "ThrottledRequests", "TableName", "DANZSTAK-Tours", "Operation", "TransactWriteItems"], ["AWS/DynamoDB", "ThrottledRequests", "TableName", "DANZSTAK-Tours", "Operation", "Query"]])
]
app = {"AWSTemplateFormatVersion": "2010-09-09",
  "Description": "DanzStak alarms and the DanzStak-Live dashboard (us-west-1). Spec 49 part 5. Counts only, no member data.",
  "Parameters": {"AlarmEmail": EMAIL, "HttpApiId": {"Type": "String", "AllowedPattern": "^[a-z0-9]{6,12}$", "Description": "The DANZSTAK-Auth-HTTP-API id."}, "MediaDistributionId": {"Type": "String", "Default": "E1IHQF8SMWIYPH", "AllowedPattern": "^[A-Z0-9]{8,20}$"}},
  "Resources": {
    "AlarmTopic": topic("DanzStak-Alarms"),
    "ApiErrorRate": rate,
    "AuthApiErrors": alarm("DanzStak-AuthApi-Errors", "10 or more Auth API errors in 5 minutes.", "Errors", 10, 300, namespace="AWS/Lambda", dims={"FunctionName": AUTH}),
    "CallSignalingErrors": alarm("DanzStak-CallSignaling-Errors", "10 or more call-signaling errors in 5 minutes.", "Errors", 10, 300, namespace="AWS/Lambda", dims={"FunctionName": SIGNAL}),
    "LambdaThrottles": throttles,
    "SmsFailures": alarm("DanzStak-Sms-Failures", "3 or more verification texts failed on our side (Twilio or AWS) in 15 minutes.", "SmsFailed", 3, 900),
    "SignupSurge": alarm("DanzStak-Signup-Surge", "25 or more new accounts in one hour.", "Signups", 25, 3600),
    "DoorsFull": alarm("DanzStak-Doors-Full", "Someone was sent to the waitlist: every place is taken.", "SignupsRefusedFull", 1, 3600),
    "Dashboard": {"Type": "AWS::CloudWatch::Dashboard", "Properties": {"DashboardName": "DanzStak-Live", "DashboardBody": {"Fn::Sub": json.dumps({"widgets": widgets}, separators=(",", ":"))}}}
  },
  "Outputs": {"AlarmTopicArn": {"Value": {"Ref": "AlarmTopic"}}}}
mail = {"AWSTemplateFormatVersion": "2010-09-09",
  "Description": "DanzStak mail alarms (us-east-1, where SES sends). Spec 49 part 5. The same limits as the Christmas card brake.",
  "Parameters": {"AlarmEmail": EMAIL},
  "Resources": {
    "AlarmTopic": topic("DanzStak-Alarms-Mail"),
    "MailComplaints": alarm("DanzStak-Mail-Complaints", "Complaint rate at 0.1% (1 in 1,000) or more.", "Reputation.ComplaintRate", 0.001, 3600, namespace="AWS/SES", stat="Maximum"),
    "MailBounces": alarm("DanzStak-Mail-Bounces", "Bounce rate at 5% or more.", "Reputation.BounceRate", 0.05, 3600, namespace="AWS/SES", stat="Maximum")
  },
  "Outputs": {"AlarmTopicArn": {"Value": {"Ref": "AlarmTopic"}}}}
for name, body in [("app-alarms.json", app), ("mail-alarms.json", mail)]:
    (here / name).write_text(json.dumps(body, indent=2, ensure_ascii=False) + "\n")
