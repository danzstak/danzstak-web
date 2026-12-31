#!/usr/bin/env bash
# Adopt the two live DanzStak web ACLs and their associations into CloudFormation by IMPORT.
# Run in AWS CloudShell from the repo root. See infrastructure/waf/README.md.
#
#   bash scripts/waf-import.sh plan      # check live, create the two IMPORT change sets, print them. Changes nothing live.
#   bash scripts/waf-import.sh execute   # run the change sets made by "plan" (owner approval first), then the drift check
#   bash scripts/waf-import.sh drift     # drift check: template against live; prints any difference
#   bash scripts/waf-import.sh cancel    # throw away change sets from "plan" that were never run
#
# Import never creates, replaces or edits a web ACL: it only records the existing ones in a stack.
# Every resource is DeletionPolicy Retain, so deleting a stack later leaves the firewall in place.
set -euo pipefail
MODE="${1:-plan}"
REGION=us-east-1
cd "$(dirname "$0")/.."
ACCT="$(aws sts get-caller-identity --query Account --output text)"

SITE_STACK=DANZSTAK-WAF-Site
SITE_TEMPLATE=infrastructure/waf/site-firewall.json
SITE_ACL_NAME=CreatedByAmplify-d31oovi2mos5iz-12a94a1b-af52-4345-afc8-c51b0ffd3537
SITE_ACL_ID=25d797fc-c669-46fc-9d37-d698d8cd59c3
SITE_ACL_ARN="arn:aws:wafv2:us-east-1:${ACCT}:global/webacl/${SITE_ACL_NAME}/${SITE_ACL_ID}"
APP_ARN="arn:aws:amplify:us-west-1:${ACCT}:apps/d31oovi2mos5iz"

COG_STACK=DANZSTAK-WAF-Cognito
COG_TEMPLATE=infrastructure/waf/cognito-firewall.json
COG_ACL_NAME=DANZSTAK-Cognito-Protection
COG_ACL_ID=b6b54b6f-657f-482f-976a-f4d23a7bddf4
COG_ACL_ARN="arn:aws:wafv2:us-east-1:${ACCT}:regional/webacl/${COG_ACL_NAME}/${COG_ACL_ID}"
POOL_ARN="arn:aws:cognito-idp:us-east-1:${ACCT}:userpool/us-east-1_qA4B46ilc"

CS_NAME=import-waf
TMP="$(mktemp -d)"

check_live() {
  local got
  got="$(aws wafv2 get-web-acl-for-resource --region "$REGION" --resource-arn "$APP_ARN" --query WebACL.ARN --output text)"
  [ "$got" = "$SITE_ACL_ARN" ] || { echo "STOP: the Amplify app is not on the expected web ACL (got: ${got##*/webacl/}). Nothing changed."; exit 1; }
  got="$(aws wafv2 get-web-acl-for-resource --region "$REGION" --resource-arn "$POOL_ARN" --query WebACL.ARN --output text)"
  [ "$got" = "$COG_ACL_ARN" ] || { echo "STOP: the user pool is not on the expected web ACL (got: ${got##*/webacl/}). Nothing changed."; exit 1; }
  echo "Live check OK: the website and the user pool are each on the expected web ACL."
}

plan_one() { # stack template aclLogical aclName aclId scope assocLogical resourceArn aclArn
  local stack="$1" tpl="$2"
  if aws cloudformation describe-stacks --region "$REGION" --stack-name "$stack" >/dev/null 2>&1; then
    echo "STOP: stack $stack already exists. Run 'cancel' first if it is an unrun plan."; exit 1
  fi
  cat > "$TMP/$stack.json" <<JSON
[
  {"ResourceType":"AWS::WAFv2::WebACL","LogicalResourceId":"$3","ResourceIdentifier":{"Name":"$4","Id":"$5","Scope":"$6"}},
  {"ResourceType":"AWS::WAFv2::WebACLAssociation","LogicalResourceId":"$7","ResourceIdentifier":{"ResourceArn":"$8","WebACLArn":"$9"}}
]
JSON
  aws cloudformation create-change-set --region "$REGION" --stack-name "$stack" --change-set-name "$CS_NAME" \
    --change-set-type IMPORT --resources-to-import "file://$TMP/$stack.json" --template-body "file://$tpl" >/dev/null
  aws cloudformation wait change-set-create-complete --region "$REGION" --stack-name "$stack" --change-set-name "$CS_NAME"
  echo "== $stack: change set $CS_NAME (every line must be Import) =="
  aws cloudformation describe-change-set --region "$REGION" --stack-name "$stack" --change-set-name "$CS_NAME" \
    --query 'Changes[].ResourceChange.{Action:Action,Logical:LogicalResourceId,Type:ResourceType,Replace:Replacement}' --output table
}

drift_one() {
  local stack="$1" id
  id="$(aws cloudformation detect-stack-drift --region "$REGION" --stack-name "$stack" --query StackDriftDetectionId --output text)"
  while [ "$(aws cloudformation describe-stack-drift-detection-status --region "$REGION" --stack-drift-detection-id "$id" --query DetectionStatus --output text)" = DETECTION_IN_PROGRESS ]; do sleep 3; done
  echo "== $stack: $(aws cloudformation describe-stack-drift-detection-status --region "$REGION" --stack-drift-detection-id "$id" --query StackDriftStatus --output text) =="
  aws cloudformation describe-stack-resource-drifts --region "$REGION" --stack-name "$stack" \
    --stack-resource-drift-status-filters MODIFIED DELETED \
    --query 'StackResourceDrifts[].{Logical:LogicalResourceId,Status:StackResourceDriftStatus,Diff:PropertyDifferences[].PropertyPath}' --output table
}

case "$MODE" in
  plan)
    check_live
    plan_one "$SITE_STACK" "$SITE_TEMPLATE" SiteWebAcl "$SITE_ACL_NAME" "$SITE_ACL_ID" CLOUDFRONT SiteWebAclAssociation "$APP_ARN" "$SITE_ACL_ARN"
    plan_one "$COG_STACK" "$COG_TEMPLATE" CognitoWebAcl "$COG_ACL_NAME" "$COG_ACL_ID" REGIONAL CognitoWebAclAssociation "$POOL_ARN" "$COG_ACL_ARN"
    echo "Nothing has changed. Show these two tables to the owner; run 'execute' only after a yes." ;;
  execute)
    check_live
    for s in "$SITE_STACK" "$COG_STACK"; do
      aws cloudformation execute-change-set --region "$REGION" --stack-name "$s" --change-set-name "$CS_NAME"
      aws cloudformation wait stack-import-complete --region "$REGION" --stack-name "$s"
      echo "$s: IMPORT_COMPLETE"
    done
    drift_one "$SITE_STACK"; drift_one "$COG_STACK"
    check_live ;;
  drift)
    drift_one "$SITE_STACK"; drift_one "$COG_STACK" ;;
  cancel)
    for s in "$SITE_STACK" "$COG_STACK"; do
      st="$(aws cloudformation describe-stacks --region "$REGION" --stack-name "$s" --query 'Stacks[0].StackStatus' --output text 2>/dev/null || true)"
      if [ "$st" = REVIEW_IN_PROGRESS ]; then
        aws cloudformation delete-stack --region "$REGION" --stack-name "$s"; echo "$s: unrun plan removed (it held no resources)"
      elif [ -n "$st" ]; then echo "$s is $st: left alone (cancel only removes unrun plans)"; fi
    done ;;
  *) echo "usage: $0 plan|execute|drift|cancel"; exit 2 ;;
esac
