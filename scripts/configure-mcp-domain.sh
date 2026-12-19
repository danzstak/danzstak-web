#!/usr/bin/env bash
# Gives the Sigmund connector its own address, https://mcp.danzstak.com (docs/tasks/64-sigmund-connector.md, section 11,
# step 1; owner's build list 19 Dec: "It needs a DNS record for mcp.danzstak.com. Give me the exact CloudShell commands").
# Run by the owner in AWS CloudShell. It adds only what mcp.danzstak.com needs: a certificate (checked through DNS), the
# same API that answers on api.danzstak.com mapped to the new name, and one DNS record pointing the name at it.
# Nothing else in the danzstak.com zone changes. Safe to run twice. It prints no account number, ARN or key.
set -euo pipefail
REGION=us-west-1; NAME=mcp.danzstak.com; SOURCE=api.danzstak.com
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT

ZONE=$(aws route53 list-hosted-zones-by-name --dns-name danzstak.com --query "HostedZones[?Name=='danzstak.com.'].Id | [0]" --output text | sed 's#/hostedzone/##')
if [ -z "$ZONE" ] || [ "$ZONE" = "None" ]; then echo "Stopped: no danzstak.com zone in this account's DNS."; exit 1; fi

echo "1/5 the API behind $SOURCE"
read -r API STAGE KEY < <(aws apigatewayv2 get-api-mappings --region "$REGION" --domain-name "$SOURCE" --query "Items[?ApiMappingKey==''] | [0].[ApiId,Stage,ApiMappingKey]" --output text)
if [ -z "${API:-}" ] || [ "$API" = "None" ]; then echo "Stopped: $SOURCE has no API mapped in $REGION."; exit 1; fi
echo "   found (stage $STAGE)"

echo "2/5 certificate for $NAME"
CERT=$(aws acm list-certificates --region "$REGION" --query "CertificateSummaryList[?DomainName=='$NAME'].CertificateArn | [0]" --output text)
if [ -z "$CERT" ] || [ "$CERT" = "None" ]; then
  CERT=$(aws acm request-certificate --region "$REGION" --domain-name "$NAME" --validation-method DNS --query CertificateArn --output text)
  echo "   requested"
else
  echo "   already there"
fi
for _ in $(seq 1 30); do
  read -r RNAME RTYPE RVALUE < <(aws acm describe-certificate --region "$REGION" --certificate-arn "$CERT" --query "Certificate.DomainValidationOptions[0].ResourceRecord.[Name,Type,Value]" --output text)
  [ -n "${RNAME:-}" ] && [ "$RNAME" != "None" ] && break
  sleep 5
done
if [ -z "${RNAME:-}" ] || [ "$RNAME" = "None" ]; then echo "Stopped: the certificate's check record didn't appear. Run this again in a minute."; exit 1; fi
cat > "$TMP/check.json" <<JSON
{"Comment":"Certificate check for $NAME","Changes":[{"Action":"UPSERT","ResourceRecordSet":{"Name":"$RNAME","Type":"$RTYPE","TTL":300,"ResourceRecords":[{"Value":"$RVALUE"}]}}]}
JSON
aws route53 change-resource-record-sets --hosted-zone-id "$ZONE" --change-batch "file://$TMP/check.json" --query ChangeInfo.Status --output text >/dev/null
echo "   waiting for the certificate (usually 1-5 minutes)"
aws acm wait certificate-validated --region "$REGION" --certificate-arn "$CERT"
echo "   issued"

echo "3/5 $NAME on the API"
if ! aws apigatewayv2 get-domain-name --region "$REGION" --domain-name "$NAME" >/dev/null 2>&1; then
  aws apigatewayv2 create-domain-name --region "$REGION" --domain-name "$NAME" \
    --domain-name-configurations "CertificateArn=$CERT,EndpointType=REGIONAL,SecurityPolicy=TLS_1_2" >/dev/null
  echo "   added"
else
  echo "   already there"
fi
MAPPED=$(aws apigatewayv2 get-api-mappings --region "$REGION" --domain-name "$NAME" --query "length(Items[?ApiMappingKey==''])" --output text)
if [ "$MAPPED" = "0" ]; then
  aws apigatewayv2 create-api-mapping --region "$REGION" --domain-name "$NAME" --api-id "$API" --stage "$STAGE" >/dev/null
  echo "   mapped to the same API as $SOURCE"
else
  echo "   already mapped"
fi

echo "4/5 DNS record for $NAME"
read -r TARGET TARGET_ZONE < <(aws apigatewayv2 get-domain-name --region "$REGION" --domain-name "$NAME" --query "DomainNameConfigurations[0].[ApiGatewayDomainName,HostedZoneId]" --output text)
cat > "$TMP/alias.json" <<JSON
{"Comment":"Sigmund connector at $NAME","Changes":[{"Action":"UPSERT","ResourceRecordSet":{"Name":"$NAME","Type":"A","AliasTarget":{"HostedZoneId":"$TARGET_ZONE","DNSName":"$TARGET","EvaluateTargetHealth":false}}}]}
JSON
aws route53 change-resource-record-sets --hosted-zone-id "$ZONE" --change-batch "file://$TMP/alias.json" --query ChangeInfo.Status --output text >/dev/null
echo "   saved"

echo "5/5 check (DNS can take a few minutes to reach everyone)"
for _ in $(seq 1 20); do
  CODE=$(curl -s -o /dev/null -w "%{http_code}" "https://$NAME/mcp" || true)
  if [ "$CODE" = "405" ]; then echo "   https://$NAME/mcp answers (405 to a plain visit, as it should)."; echo "Done."; exit 0; fi
  sleep 15
done
echo "   Not answering yet (last answer: ${CODE:-none}). Everything is saved; DNS may still be spreading. Run this again in 10 minutes to check."
