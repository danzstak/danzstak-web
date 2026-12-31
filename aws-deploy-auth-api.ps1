param([switch]$EnableDeviceSmsOtp, [switch]$DryRun)
$ErrorActionPreference = "Stop"
# Unattended (D0, GitHub deploy.yml) and in CloudShell alike: no pager, no progress bars, no prompts. Any failure throws,
# so `pwsh -File` exits non-zero. -DryRun reads the live setup and prints what a real run would change ("PLAN ..."),
# then exits without changing anything; every change below goes through Invoke-Change or sits in an
# `if (-not $DryRun)` block (test-deploy-workflow.cjs checks this).
$env:AWS_PAGER = ""
$ProgressPreference = "SilentlyContinue"
$script:PlannedChanges = [System.Collections.Generic.List[string]]::new()
function Invoke-Change {
  param([Parameter(Mandatory = $true)][string]$Description, [Parameter(Mandatory = $true)][scriptblock]$Action)
  if ($DryRun) {
    $script:PlannedChanges.Add($Description)
    Write-Host "PLAN  $Description"
    return
  }
  & $Action
}
function Get-StatementMap($Document) {
  $map = @{}
  foreach ($statement in @($Document.Statement)) {
    $actions = (@($statement.Action) | Sort-Object) -join ","
    $resources = (@($statement.Resource) | Sort-Object) -join ","
    $map[[string]$statement.Sid] = "$($statement.Effect)|$actions|$resources"
  }
  return $map
}

$Region = "us-west-1"
$FunctionName = "DANZSTAK-Auth-API"
$RoleName = "DANZSTAK-Auth-API-role-zjknf4ur"
$Source = Join-Path $PSScriptRoot "infrastructure\auth-api\index.mjs"
$TourManagerBillingSource = Join-Path $PSScriptRoot "infrastructure\auth-api\tour-manager-billing.mjs"
$BookingPipelineSource = Join-Path $PSScriptRoot "infrastructure\auth-api\booking-pipeline.mjs"
$MarketplaceSource = Join-Path $PSScriptRoot "infrastructure\auth-api\marketplace.mjs"
$TicketingSource = Join-Path $PSScriptRoot "infrastructure\auth-api\ticketing.mjs"
$PhoneVerificationSource = Join-Path $PSScriptRoot "infrastructure\auth-api\personal-phone-verification.mjs"
$PhoneServiceSource = Join-Path $PSScriptRoot "infrastructure\auth-api\personal-phone-service.mjs"
$PhoneDynamoSource = Join-Path $PSScriptRoot "infrastructure\auth-api\personal-phone-dynamodb.mjs"
$Package = Join-Path $PSScriptRoot "infrastructure\auth-api\package.json"
$PackageLock = Join-Path $PSScriptRoot "infrastructure\auth-api\package-lock.json"
# Windows sets TEMP; CloudShell (Linux) doesn't, so fall back to the system's temp folder (/tmp there).
$TempRoot = if ($env:TEMP) { $env:TEMP } else { [IO.Path]::GetTempPath() }
$Bundle = Join-Path $TempRoot "danzstak-auth-api.zip"
$Stage = Join-Path $TempRoot ("danzstak-auth-api-" + [guid]::NewGuid().ToString("N"))
$Policy = Join-Path $TempRoot "danzstak-auth-api-policy.json"
$Environment = Join-Path $TempRoot "danzstak-auth-api-environment.json"
$SesEventDestination = Join-Path $TempRoot "danzstak-tour-manager-ses-events.json"
$AccessLogSettingsFile = Join-Path $TempRoot "danzstak-auth-api-access-log.json"
$ApiId = "0872gqal4m"
$AuthIntegrationId = "5pipi5a"
$ToursTable = "DANZSTAK-Tours"
$VenueDirectoryTable = "DANZSTAK-VenueDirectory"
$ReviewsTable = "DANZSTAK-Reviews"
$SessionDevicesTable = "DANZSTAK-SessionDevices"
$MarketplaceTable = "DANZSTAK-Marketplace"
$PhoneVerificationTable = "DANZSTAK-PhoneVerifications"
$PhoneVerificationSecret = "danzstak/phone-verification-secret"
$PhoneNotifyConfigurationId = "notify-14783ad0bae24a8b98063917c95a54e8"

$previousErrorPreference = $ErrorActionPreference
$ErrorActionPreference = "SilentlyContinue"
$identityJson = aws sts get-caller-identity --region $Region --output json 2>$null
$identityExitCode = $LASTEXITCODE
$ErrorActionPreference = $previousErrorPreference
if ($identityExitCode -ne 0 -or [string]::IsNullOrWhiteSpace([string]$identityJson)) {
  throw "AWS authentication is missing or expired. Run 'aws login', then rerun this deployment. No production resources were changed."
}
$identity = $identityJson | ConvertFrom-Json
if ([string]::IsNullOrWhiteSpace([string]$identity.Account)) {
  throw "AWS identity could not be verified. No production resources were changed."
}

node --check $Source
if ($LASTEXITCODE -ne 0) { throw "Auth API JavaScript validation failed." }
node --check $MarketplaceSource
if ($LASTEXITCODE -ne 0) { throw "Marketplace API JavaScript validation failed." }
node --check $TicketingSource
if ($LASTEXITCODE -ne 0) { throw "Ticketing API JavaScript validation failed." }
node --check $PhoneVerificationSource
if ($LASTEXITCODE -ne 0) { throw "Phone verification JavaScript validation failed." }
node --check $PhoneServiceSource
if ($LASTEXITCODE -ne 0) { throw "Phone verification service validation failed." }
node --check $PhoneDynamoSource
if ($LASTEXITCODE -ne 0) { throw "Phone verification database validation failed." }

try {
  aws dynamodb describe-table --region $Region --table-name $ToursTable --output json 2>$null | Out-Null
  if ($LASTEXITCODE -ne 0) { Invoke-Change "Create DynamoDB table $ToursTable" {
    aws dynamodb create-table --region $Region --table-name $ToursTable --billing-mode PAY_PER_REQUEST --attribute-definitions AttributeName=userId,AttributeType=S AttributeName=tourId,AttributeType=S --key-schema AttributeName=userId,KeyType=HASH AttributeName=tourId,KeyType=RANGE --tags Key=Application,Value=DanzStak Key=Purpose,Value=TourPlans --output json | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Tour plans table creation failed." }
    aws dynamodb wait table-exists --region $Region --table-name $ToursTable
    if ($LASTEXITCODE -ne 0) { throw "Tour plans table did not become ready." }
  } }
  $previousErrorPreference = $ErrorActionPreference
  $ErrorActionPreference = "SilentlyContinue"
  aws dynamodb describe-table --region $Region --table-name $VenueDirectoryTable --output json 2>$null | Out-Null
  $venueDirectoryDescribeExit = $LASTEXITCODE
  $ErrorActionPreference = $previousErrorPreference
  if ($venueDirectoryDescribeExit -ne 0) { Invoke-Change "Create DynamoDB table $VenueDirectoryTable (with recovery protection)" {
    aws dynamodb create-table --region $Region --table-name $VenueDirectoryTable --billing-mode PAY_PER_REQUEST --attribute-definitions AttributeName=venueKey,AttributeType=S --key-schema AttributeName=venueKey,KeyType=HASH --tags Key=Application,Value=DanzStak Key=Purpose,Value=ReviewedVenueDirectory --output json | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Venue directory table creation failed." }
    aws dynamodb wait table-exists --region $Region --table-name $VenueDirectoryTable
    if ($LASTEXITCODE -ne 0) { throw "Venue directory table did not become ready." }
    aws dynamodb update-continuous-backups --region $Region --table-name $VenueDirectoryTable --point-in-time-recovery-specification PointInTimeRecoveryEnabled=true --output json | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Venue directory recovery protection failed." }
  } }
  $previousErrorPreference = $ErrorActionPreference
  $ErrorActionPreference = "SilentlyContinue"
  aws dynamodb describe-table --region $Region --table-name $ReviewsTable --output json 2>$null | Out-Null
  $reviewsDescribeExit = $LASTEXITCODE
  $ErrorActionPreference = $previousErrorPreference
  if ($reviewsDescribeExit -ne 0) { Invoke-Change "Create DynamoDB table $ReviewsTable" {
    aws dynamodb create-table --region $Region --table-name $ReviewsTable --billing-mode PAY_PER_REQUEST --attribute-definitions AttributeName=pk,AttributeType=S AttributeName=sk,AttributeType=S --key-schema AttributeName=pk,KeyType=HASH AttributeName=sk,KeyType=RANGE --tags Key=Application,Value=DanzStak Key=Purpose,Value=MemberReviews --output json | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Reviews table creation failed." }
    aws dynamodb wait table-exists --region $Region --table-name $ReviewsTable
    if ($LASTEXITCODE -ne 0) { throw "Reviews table did not become ready." }
  } }
  $reviewsRecovery = "DISABLED"
  if ($DryRun -and $reviewsDescribeExit -eq 0) {
    $reviewsRecovery = aws dynamodb describe-continuous-backups --region $Region --table-name $ReviewsTable --query 'ContinuousBackupsDescription.PointInTimeRecoveryDescription.PointInTimeRecoveryStatus' --output text
    if ($LASTEXITCODE -ne 0) { throw "Reviews table recovery protection could not be read." }
  }
  if (-not $DryRun -or $reviewsRecovery -ne "ENABLED") { Invoke-Change "Turn on point-in-time recovery for $ReviewsTable" {
    aws dynamodb update-continuous-backups --region $Region --table-name $ReviewsTable --point-in-time-recovery-specification PointInTimeRecoveryEnabled=true --output json | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Reviews table recovery protection failed." }
  } }
  New-Item -ItemType Directory -Path $Stage -Force | Out-Null
  # Every API module ships: a fixed list silently dropped payouts.mjs, ticket-orders.mjs and link-preview.mjs before.
  $ApiModules = Get-ChildItem -LiteralPath (Split-Path -Parent $Source) -Filter "*.mjs" -File | ForEach-Object { $_.FullName }
  Copy-Item -LiteralPath (@($ApiModules) + @($Package, $PackageLock)) -Destination $Stage
  # The Signal's "Around the scene" feed list (spec 58 v2): a data file Claude keeps; the Auth API reads it next to its modules.
  Copy-Item -LiteralPath (Join-Path $PSScriptRoot "data\signal-feeds.json") -Destination $Stage
  Push-Location $Stage
  try {
    npm ci --omit=dev --ignore-scripts --no-audit --no-fund
    if ($LASTEXITCODE -ne 0) { throw "Auth API dependency installation failed." }
  } finally { Pop-Location }
  Compress-Archive -Path (Join-Path $Stage "*") -DestinationPath $Bundle -Force

  @{
    Version = "2012-10-17"
    Statement = @(
      @{
        Sid = "PostRecords"
        Effect = "Allow"
        Action = @("dynamodb:Scan", "dynamodb:PutItem", "dynamodb:GetItem", "dynamodb:UpdateItem", "dynamodb:DeleteItem")
        Resource = "arn:aws:dynamodb:us-west-1:$($identity.Account):table/DANZSTAK-Posts"
      },
      @{
        Sid = "FriendAudienceChecks"
        Effect = "Allow"
        Action = @("dynamodb:BatchGetItem", "dynamodb:GetItem", "dynamodb:ConditionCheckItem")
        Resource = "arn:aws:dynamodb:us-west-1:$($identity.Account):table/DANZSTAK-Friends"
      },
      @{
        Sid = "ResolveAccountEmail"
        Effect = "Allow"
        Action = @("cognito-idp:ListUsers")
        Resource = "arn:aws:cognito-idp:us-east-1:$($identity.Account):userpool/us-east-1_qA4B46ilc"
      },
      @{
        Sid = "DurableGroups"
        Effect = "Allow"
        Action = @("dynamodb:GetItem", "dynamodb:PutItem", "dynamodb:DeleteItem", "dynamodb:Scan")
        Resource = "arn:aws:dynamodb:us-west-1:$($identity.Account):table/DANZSTAK-GroupMembers"
      },
      @{
        Sid = "ProfileVideoSettings"
        Effect = "Allow"
        Action = @("dynamodb:GetItem", "dynamodb:UpdateItem", "dynamodb:ConditionCheckItem")
        Resource = "arn:aws:dynamodb:us-west-1:$($identity.Account):table/DanzStak-UserSettings"
      },
      @{
        Sid = "AccountSessionDevices"
        Effect = "Allow"
        Action = @("dynamodb:GetItem", "dynamodb:PutItem", "dynamodb:DeleteItem", "dynamodb:UpdateItem", "dynamodb:Query")
        Resource = "arn:aws:dynamodb:us-west-1:$($identity.Account):table/$SessionDevicesTable"
      },
      @{
        Sid = "PostDailies"
        Effect = "Allow"
        Action = @("dynamodb:PutItem")
        Resource = "arn:aws:dynamodb:us-west-1:$($identity.Account):table/DANZSTAK-Stories"
      },
      @{
        Sid = "DeletePostStoryReferences"
        Effect = "Allow"
        Action = @("dynamodb:Scan", "dynamodb:DeleteItem")
        Resource = "arn:aws:dynamodb:us-west-1:$($identity.Account):table/DANZSTAK-Stories"
      },
      @{
        Sid = "DeleteReplacedProfileVideo"
        Effect = "Allow"
        Action = @("s3:GetObject", "s3:DeleteObject")
        Resource = "arn:aws:s3:::danzstak-call-signaling-mediabucket-*/*"
      },
      @{
        Sid = "SupportTickets"
        Effect = "Allow"
        Action = @("dynamodb:PutItem", "dynamodb:UpdateItem")
        Resource = "arn:aws:dynamodb:us-west-1:$($identity.Account):table/DANZSTAK-SupportTickets"
      },
      @{
        Sid = "SupportMailNotification"
        Effect = "Allow"
        Action = @("ses:SendEmail")
        Resource = @(
          "arn:aws:ses:us-west-1:$($identity.Account):identity/danzstak.com",
          "arn:aws:ses:us-west-1:$($identity.Account):configuration-set/DanzStakTourManager",
          "arn:aws:ses:us-east-1:$($identity.Account):identity/danzstak.com",
          "arn:aws:ses:us-east-1:$($identity.Account):identity/support@danzstak.com",
          "arn:aws:ses:us-east-1:$($identity.Account):identity/signal.danzstak.com",
          "arn:aws:ses:us-east-1:$($identity.Account):identity/book.danzstak.com",
          "arn:aws:ses:us-east-1:$($identity.Account):configuration-set/DanzStakTourManager"
        )
      },
      @{
        Sid = "TourRoutePlanning"
        Effect = "Allow"
        Action = @("geo-places:Geocode", "geo-places:ReverseGeocode", "geo-places:SearchText", "geo-routes:CalculateRoutes")
        Resource = "*"
      },
      @{
        Sid = "SavedTourPlans"
        Effect = "Allow"
        # UpdateItem: venue freshness signals. Scan: club database counts (owner 2026-11-16). ConditionCheckItem: the
        # booking-email send checks the suppression list and opt-out token inside its transaction (L1, 2026-11-19).
        # BatchGetItem: venue freshness signals are read 100 at a time for every club search (denied until 2026-11-30).
        Action = @("dynamodb:PutItem", "dynamodb:GetItem", "dynamodb:BatchGetItem", "dynamodb:Query", "dynamodb:DeleteItem", "dynamodb:TransactWriteItems", "dynamodb:ConditionCheckItem", "dynamodb:UpdateItem", "dynamodb:Scan")
        Resource = "arn:aws:dynamodb:us-west-1:$($identity.Account):table/DANZSTAK-Tours"
      },
      @{
        Sid = "DanzStakStripeSecrets"
        Effect = "Allow"
        Action = @("secretsmanager:GetSecretValue")
        Resource = @(
          "arn:aws:secretsmanager:us-west-1:$($identity.Account):secret:danzstak/stripe/secret-key-*",
          "arn:aws:secretsmanager:us-west-1:$($identity.Account):secret:danzstak/stripe/webhook-secret-*",
          "arn:aws:secretsmanager:us-west-1:$($identity.Account):secret:danzstak/stripe/sync-network-webhook-secret-*",
          "arn:aws:secretsmanager:us-west-1:$($identity.Account):secret:danzstak/stripe/live-secret-key-*",
          "arn:aws:secretsmanager:us-west-1:$($identity.Account):secret:danzstak/stripe/live-webhook-secret-*",
          "arn:aws:secretsmanager:us-west-1:$($identity.Account):secret:danzstak/stripe/live-sync-network-webhook-secret-*"
        )
      },
      @{
        Sid = "ReviewedVenueDirectory"
        Effect = "Allow"
        # UpdateItem: the club database keeps every club a search finds (owner 2026-11-16).
        Action = @("dynamodb:Scan", "dynamodb:GetItem", "dynamodb:UpdateItem")
        Resource = "arn:aws:dynamodb:us-west-1:$($identity.Account):table/DANZSTAK-VenueDirectory"
      },
      @{
        Sid = "MemberReviews"
        Effect = "Allow"
        Action = @("dynamodb:BatchGetItem", "dynamodb:GetItem", "dynamodb:PutItem", "dynamodb:UpdateItem", "dynamodb:DeleteItem", "dynamodb:Query", "dynamodb:TransactWriteItems")
        Resource = "arn:aws:dynamodb:us-west-1:$($identity.Account):table/DANZSTAK-Reviews"
      },
      @{
        Sid = "MarketplaceCatalog"
        Effect = "Allow"
        Action = @("dynamodb:GetItem", "dynamodb:PutItem", "dynamodb:DeleteItem", "dynamodb:UpdateItem", "dynamodb:Query", "dynamodb:TransactWriteItems")
        Resource = "arn:aws:dynamodb:us-west-1:$($identity.Account):table/$MarketplaceTable"
      },
      @{
        Sid = "PrivatePhoneVerification"
        Effect = "Allow"
        # ConditionCheckItem: the 10-accounts-per-number claim is checked inside the send transaction. Without it every
        # "Text me a code" failed (L1, 2026-11-19); test-iam-condition-checks.cjs keeps every ConditionCheck table granted.
        Action = @("dynamodb:GetItem", "dynamodb:PutItem", "dynamodb:DeleteItem", "dynamodb:UpdateItem", "dynamodb:TransactWriteItems", "dynamodb:ConditionCheckItem")
        Resource = "arn:aws:dynamodb:us-west-1:$($identity.Account):table/$PhoneVerificationTable"
      },
      @{
        Sid = "PrivatePhoneVerificationSecret"
        Effect = "Allow"
        Action = @("secretsmanager:GetSecretValue")
        Resource = "arn:aws:secretsmanager:us-west-1:$($identity.Account):secret:$PhoneVerificationSecret-*"
      },
      @{
        Sid = "PrivatePhoneVerificationSms"
        Effect = "Allow"
        Action = @("sms-voice:SendNotifyTextMessage")
        Resource = "arn:aws:sms-voice:us-west-1:$($identity.Account):notify-configuration/$PhoneNotifyConfigurationId"
      },
      @{
        Sid = "DurableActivityPushOutbox"
        Effect = "Allow"
        Action = @("dynamodb:GetItem", "dynamodb:PutItem", "dynamodb:TransactWriteItems")
        Resource = @(
          "arn:aws:dynamodb:us-west-1:$($identity.Account):table/DANZSTAK-EngagementNotifications",
          "arn:aws:dynamodb:us-west-1:$($identity.Account):table/DANZSTAK-ActivityPushOutbox"
        )
      },
      @{
        Sid = "SigmundRunNow"
        Effect = "Allow"
        # Admin -> Sigmund -> Run now (finder.md Part 4): start one finder run, the manual event, without waiting. Only
        # his function; the finder keeps its own run and day caps.
        Action = @("lambda:InvokeFunction")
        Resource = "arn:aws:lambda:us-west-1:$($identity.Account):function:DANZSTAK-Sigmund-Finder"
      },
      @{
        Sid = "SafetyDecision"
        Effect = "Allow"
        # Admin -> Reports (MEDIA-SAFETY): the owner puts a hidden picture back or takes it down. Only that function.
        Action = @("lambda:InvokeFunction")
        Resource = "arn:aws:lambda:us-west-1:$($identity.Account):function:DANZSTAK-Safety"
      }
    )
  } | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath $Policy -Encoding ascii

  # Sigmund's own table (DANZSTAK-Sigmund), its own managed policy: DanzStakAuthApiAccess is near its 6,144-character
  # quota (test-infrastructure.ps1 keeps it under 5,800). Created, attached, and updated in place when it changes,
  # before DanzStakAuthApiAccess drops its old SigmundSwitch copy, so the switch never lapses.
  $sigTablePolicyName = "DanzStakSigmundTable"
  $sigTablePolicyArn = "arn:aws:iam::$($identity.Account):policy/$sigTablePolicyName"
  $sigTablePolicy = Join-Path $TempRoot "danzstak-sigmund-table-policy.json"
  @{
    Version = "2012-10-17"
    Statement = @(
      @{
        Sid = "SigmundSwitch"
        Effect = "Allow"
        # Admin -> Sigmund: the finder's kill switch, settings / switch in his own table (docs/sigmund-training/finder.md
        # Part 3b), read and written whole in the same transaction as its admin-log line. SIGMUND-BACKLINKS
        # (sigmund-outreach.mjs): the "outreach" partition too, its drafts, asked markers, day counts and unsubscribe
        # links (deploy run 159: the unsubscribe page answered 500, AccessDenied on GetItem). Only those two partitions.
        Action = @("dynamodb:GetItem", "dynamodb:PutItem", "dynamodb:UpdateItem", "dynamodb:Query", "dynamodb:TransactWriteItems")
        Resource = "arn:aws:dynamodb:us-west-1:$($identity.Account):table/DANZSTAK-Sigmund"
        Condition = @{ "ForAllValues:StringEquals" = @{ "dynamodb:LeadingKeys" = @("settings", "outreach") } }
      },
      @{
        Sid = "SigmundOutreachPutBack"
        Effect = "Allow"
        # When a send fails, sigmund-outreach.mjs gives the ask back in one transaction: it deletes the place's asked
        # marker, takes one off the day's count and puts the draft back to waiting. Only the outreach partition; his
        # settings and memory are never deleted from here (test-iam-table-grants.cjs found the missing delete, 19 Dec).
        Action = @("dynamodb:DeleteItem")
        Resource = "arn:aws:dynamodb:us-west-1:$($identity.Account):table/DANZSTAK-Sigmund"
        Condition = @{ "ForAllValues:StringEquals" = @{ "dynamodb:LeadingKeys" = @("outreach") } }
      },
      @{
        Sid = "SigmundJobsSelf"
        Effect = "Allow"
        # Several jobs in one message (sigmund-jobs.mjs): each job is another run of this same function, so the band's
        # phone needn't stay open. Only itself.
        Action = @("lambda:InvokeFunction")
        Resource = "arn:aws:lambda:us-west-1:$($identity.Account):function:$FunctionName"
      }
    )
  } | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath $sigTablePolicy -Encoding ascii
  $sigTableLive = aws iam get-policy --policy-arn $sigTablePolicyArn --output json 2>$null | ConvertFrom-Json
  $sigTablePolicyExists = $LASTEXITCODE -eq 0
  $global:LASTEXITCODE = 0
  if (-not $sigTablePolicyExists) { Invoke-Change "Create managed policy $sigTablePolicyName (Sigmund's settings and outreach)" {
    aws iam create-policy --policy-name $sigTablePolicyName --policy-document "file://$sigTablePolicy" --output json | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Sigmund table policy could not be created." }
  } } else {
    $sigTableLiveDocument = aws iam get-policy-version --policy-arn $sigTablePolicyArn --version-id $sigTableLive.Policy.DefaultVersionId --query 'PolicyVersion.Document' --output json | ConvertFrom-Json
    if ($LASTEXITCODE -ne 0) { throw "Sigmund table policy could not be read." }
    $sigTableWanted = Get-StatementMap (Get-Content -LiteralPath $sigTablePolicy -Raw | ConvertFrom-Json)
    $sigTableHave = Get-StatementMap $sigTableLiveDocument
    $sigTableSame = $sigTableWanted.Count -eq $sigTableHave.Count -and -not @($sigTableWanted.Keys | Where-Object { $sigTableHave[$_] -ne $sigTableWanted[$_] }).Count
    if (-not $sigTableSame) { Invoke-Change "Update managed policy $sigTablePolicyName" {
      $versions = @(aws iam list-policy-versions --policy-arn $sigTablePolicyArn --query 'Versions[?IsDefaultVersion==`false`]' --output json | ConvertFrom-Json | Sort-Object CreateDate)
      if ($versions.Count -ge 4) { aws iam delete-policy-version --policy-arn $sigTablePolicyArn --version-id $versions[0].VersionId }
      aws iam create-policy-version --policy-arn $sigTablePolicyArn --policy-document "file://$sigTablePolicy" --set-as-default --output json | Out-Null
      if ($LASTEXITCODE -ne 0) { throw "Sigmund table policy could not be updated." }
    } }
  }
  $sigTableAttached = @(aws iam list-attached-role-policies --role-name $RoleName --query 'AttachedPolicies[].PolicyArn' --output json | ConvertFrom-Json)
  if ($LASTEXITCODE -ne 0) { throw "Auth API role policies could not be read." }
  if ($sigTableAttached -notcontains $sigTablePolicyArn) { Invoke-Change "Attach $sigTablePolicyName to the Auth API role" {
    aws iam attach-role-policy --role-name $RoleName --policy-arn $sigTablePolicyArn
    if ($LASTEXITCODE -ne 0) { throw "Sigmund table policy could not be attached to the Auth API role." }
  } }

  # The role's inline policies share one 10,240-character quota, and with the others this one outgrew it (deploy
  # 2026-11-20: LimitExceeded on PutRolePolicy). It is a managed policy now, with its own 6,144-character quota (about
  # 5,200 used): created, or given a new default version, then attached, and only then is the old inline copy removed,
  # so access never lapses. The Dailies permission (T0-A1) moved into it, so the role keeps the same number of
  # attached policies.
  $accessPolicyName = "DanzStakAuthApiAccess"
  $accessPolicyArn = "arn:aws:iam::$($identity.Account):policy/$accessPolicyName"
  $existingPolicyJson = aws iam get-policy --policy-arn $accessPolicyArn --output json 2>$null
  $policyExists = $LASTEXITCODE -eq 0
  $global:LASTEXITCODE = 0
  if ($DryRun) {
    $wanted = Get-StatementMap (Get-Content -LiteralPath $Policy -Raw | ConvertFrom-Json)
    if (-not $policyExists) {
      Invoke-Change "Create managed policy $accessPolicyName ($($wanted.Count) statements)" {}
    } else {
      $defaultVersion = ($existingPolicyJson | ConvertFrom-Json).Policy.DefaultVersionId
      $liveDocument = (aws iam get-policy-version --policy-arn $accessPolicyArn --version-id $defaultVersion --output json | ConvertFrom-Json).PolicyVersion.Document
      if ($LASTEXITCODE -ne 0) { throw "Auth API access policy could not be read." }
      $live = Get-StatementMap $liveDocument
      $added = @($wanted.Keys | Where-Object { -not $live.ContainsKey($_) } | Sort-Object)
      $removed = @($live.Keys | Where-Object { -not $wanted.ContainsKey($_) } | Sort-Object)
      $changed = @($wanted.Keys | Where-Object { $live.ContainsKey($_) -and $live[$_] -ne $wanted[$_] } | Sort-Object)
      if ($added.Count + $removed.Count + $changed.Count -gt 0) {
        Invoke-Change "Update managed policy $accessPolicyName (added: $($added -join ', '); removed: $($removed -join ', '); changed: $($changed -join ', '))" {}
      }
    }
    $attachedArns = @(aws iam list-attached-role-policies --role-name $RoleName --query 'AttachedPolicies[].PolicyArn' --output json | ConvertFrom-Json)
    if ($LASTEXITCODE -ne 0) { throw "Auth API role policies could not be read." }
    if ($attachedArns -notcontains $accessPolicyArn) { Invoke-Change "Attach $accessPolicyName to the Auth API role" {} }
    if ($attachedArns -contains "arn:aws:iam::$($identity.Account):policy/DanzStakPostDailies") { Invoke-Change "Detach DanzStakPostDailies from the Auth API role" {} }
    $inlineNames = @(aws iam list-role-policies --role-name $RoleName --query 'PolicyNames' --output json | ConvertFrom-Json)
    if ($LASTEXITCODE -ne 0) { throw "Auth API role inline policies could not be read." }
    if ($inlineNames -contains "DanzStakPostAuthorization") { Invoke-Change "Delete the old inline policy DanzStakPostAuthorization" {} }
  }
  if (-not $DryRun) {
    if (-not $policyExists) {
      aws iam create-policy --policy-name $accessPolicyName --policy-document "file://$Policy" --output json | Out-Null
      if ($LASTEXITCODE -ne 0) { throw "Auth API access policy could not be created." }
    } else {
      # A managed policy keeps at most 5 versions: the oldest non-default one goes before the new default is added.
      $versions = aws iam list-policy-versions --policy-arn $accessPolicyArn --output json | ConvertFrom-Json
      if ($LASTEXITCODE -ne 0) { throw "Auth API access policy versions could not be read." }
      $older = @($versions.Versions | Where-Object { -not $_.IsDefaultVersion } | Sort-Object CreateDate)
      if (@($versions.Versions).Count -ge 5 -and $older.Count -gt 0) {
        aws iam delete-policy-version --policy-arn $accessPolicyArn --version-id $older[0].VersionId
        if ($LASTEXITCODE -ne 0) { throw "An old Auth API access policy version could not be removed." }
      }
      aws iam create-policy-version --policy-arn $accessPolicyArn --policy-document "file://$Policy" --set-as-default --output json | Out-Null
      if ($LASTEXITCODE -ne 0) { throw "Auth API access policy update failed." }
    }
    aws iam attach-role-policy --role-name $RoleName --policy-arn $accessPolicyArn
    if ($LASTEXITCODE -ne 0) { throw "Auth API access policy could not be attached to the Auth API role." }
    # Now covered by the managed policy: the old inline copy and the separate Dailies policy come off (a later run finds
    # them gone, which is fine).
    aws iam delete-role-policy --role-name $RoleName --policy-name DanzStakPostAuthorization 2>$null
    aws iam detach-role-policy --role-name $RoleName --policy-arn "arn:aws:iam::$($identity.Account):policy/DanzStakPostDailies" 2>$null
    $global:LASTEXITCODE = 0
  }

  # Task 38 / C1: Mix posts and The Roll through the CDN. Once the call-signaling stack has the CDN, the Auth API may read
  # only the signing-key secret and invalidate only the media distribution: its own managed policy (DanzStakMediaCdn),
  # because DanzStakAuthApiAccess is close to its size quota.
  $mediaCdnDomain = aws cloudformation describe-stacks --region $Region --stack-name DANZSTAK-Call-Signaling --query "Stacks[0].Outputs[?OutputKey=='MediaCdnDomain'].OutputValue | [0]" --output text
  if ($LASTEXITCODE -ne 0) { throw "Media CDN domain could not be read." }
  $mediaCdnDistribution = aws cloudformation describe-stacks --region $Region --stack-name DANZSTAK-Call-Signaling --query "Stacks[0].Outputs[?OutputKey=='MediaCdnDistributionId'].OutputValue | [0]" --output text
  if ($LASTEXITCODE -ne 0) { throw "Media CDN distribution could not be read." }
  $mediaCdnServe = aws cloudformation describe-stacks --region $Region --stack-name DANZSTAK-Call-Signaling --query "Stacks[0].Parameters[?ParameterKey=='MediaCdnServe'].ParameterValue | [0]" --output text
  if ($LASTEXITCODE -ne 0) { throw "Media CDN switch could not be read." }
  $mediaCdnReady = ($mediaCdnDomain -match '^[a-z0-9]+\.cloudfront\.net$') -and ($mediaCdnDistribution -match '^E[A-Z0-9]+$')
  if ($mediaCdnReady) {
    $cdnPolicyName = "DanzStakMediaCdn"
    $cdnPolicyArn = "arn:aws:iam::$($identity.Account):policy/$cdnPolicyName"
    $cdnPolicy = Join-Path $TempRoot "danzstak-media-cdn-policy.json"
    @{
      Version = "2012-10-17"
      Statement = @(
        @{ Sid = "MediaCdnSigningKey"; Effect = "Allow"; Action = @("secretsmanager:GetSecretValue"); Resource = "arn:aws:secretsmanager:us-west-1:$($identity.Account):secret:danzstak/cloudfront/media-signing-key-*" },
        @{ Sid = "MediaCdnInvalidate"; Effect = "Allow"; Action = @("cloudfront:CreateInvalidation"); Resource = "arn:aws:cloudfront::$($identity.Account):distribution/$mediaCdnDistribution" }
      )
    } | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath $cdnPolicy -Encoding ascii
    aws iam get-policy --policy-arn $cdnPolicyArn --output json 2>$null | Out-Null
    $cdnPolicyExists = $LASTEXITCODE -eq 0
    $global:LASTEXITCODE = 0
    if (-not $cdnPolicyExists) { Invoke-Change "Create managed policy $cdnPolicyName (read the CDN signing key, invalidate $mediaCdnDistribution)" {
      aws iam create-policy --policy-name $cdnPolicyName --policy-document "file://$cdnPolicy" --output json | Out-Null
      if ($LASTEXITCODE -ne 0) { throw "Media CDN policy could not be created." }
    } }
    $cdnAttached = @(aws iam list-attached-role-policies --role-name $RoleName --query 'AttachedPolicies[].PolicyArn' --output json | ConvertFrom-Json)
    if ($LASTEXITCODE -ne 0) { throw "Auth API role policies could not be read." }
    if ($cdnAttached -notcontains $cdnPolicyArn) { Invoke-Change "Attach $cdnPolicyName to the Auth API role" {
      aws iam attach-role-policy --role-name $RoleName --policy-arn $cdnPolicyArn
      if ($LASTEXITCODE -ne 0) { throw "Media CDN policy could not be attached to the Auth API role." }
    } }
    Remove-Item -LiteralPath $cdnPolicy -Force -ErrorAction SilentlyContinue
  }

  # Owner dashboard (owner 2026-12-01: "a dashboard to moniter the site"; ops.mjs): who is in the danzstak-owner group,
  # Lambda and SES health counts from CloudWatch. Read only: no member data, no message text, no write access.
  $opsPolicyName = "DanzStakOpsRead"
  $opsPolicyArn = "arn:aws:iam::$($identity.Account):policy/$opsPolicyName"
  $opsPolicy = Join-Path $TempRoot "danzstak-ops-policy.json"
  @{
    Version = "2012-10-17"
    Statement = @(
      @{ Sid = "OwnerGroup"; Effect = "Allow"; Action = @("cognito-idp:ListUsersInGroup"); Resource = "arn:aws:cognito-idp:us-east-1:$($identity.Account):userpool/*" },
      @{ Sid = "HealthMetrics"; Effect = "Allow"; Action = @("cloudwatch:GetMetricData"); Resource = "*" },
      # DescribeAlarms can't be narrowed to named alarms (AWS reads it against every alarm), so it is "*": it only reads alarm states.
      @{ Sid = "AlarmStates"; Effect = "Allow"; Action = @("cloudwatch:DescribeAlarms"); Resource = "*" },
      @{
        Sid = "MemberNames"
        Effect = "Allow"
        Action = @("dynamodb:BatchGetItem", "dynamodb:GetItem")
        Resource = @("arn:aws:dynamodb:us-west-1:$($identity.Account):table/DanzStak-UserSettings", "arn:aws:dynamodb:us-west-1:$($identity.Account):table/DanzStak-ProfileNames")
      }
    )
  } | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath $opsPolicy -Encoding ascii
  aws iam get-policy --policy-arn $opsPolicyArn --output json 2>$null | Out-Null
  $opsPolicyExists = $LASTEXITCODE -eq 0
  $global:LASTEXITCODE = 0
  if (-not $opsPolicyExists) { Invoke-Change "Create managed policy $opsPolicyName (owner group, health metrics, member names)" {
    aws iam create-policy --policy-name $opsPolicyName --policy-document "file://$opsPolicy" --output json | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Owner dashboard policy could not be created." }
  } } else {
    $opsCurrent = aws iam get-policy --policy-arn $opsPolicyArn --query 'Policy.DefaultVersionId' --output text
    $opsDocument = aws iam get-policy-version --policy-arn $opsPolicyArn --version-id $opsCurrent --query 'PolicyVersion.Document' --output json
    # The first AlarmStates named DanzStak alarms only, which AWS refuses for this read: put the one above in its place.
    $opsAlarms = (($opsDocument -join "`n") | ConvertFrom-Json).Statement | Where-Object { $_.Sid -eq 'AlarmStates' }
    if (-not ($opsDocument -match 'MemberNames') -or "$($opsAlarms.Resource)" -ne '*') { Invoke-Change "Update managed policy $opsPolicyName (member names, alarm states)" {
      $opsVersions = @(aws iam list-policy-versions --policy-arn $opsPolicyArn --query 'Versions[?IsDefaultVersion==`false`].VersionId' --output json | ConvertFrom-Json)
      foreach ($old in $opsVersions) { aws iam delete-policy-version --policy-arn $opsPolicyArn --version-id $old | Out-Null }
      aws iam create-policy-version --policy-arn $opsPolicyArn --policy-document "file://$opsPolicy" --set-as-default --output json | Out-Null
      if ($LASTEXITCODE -ne 0) { throw "Owner dashboard policy could not be updated." }
    } }
  }
  $opsAttached = @(aws iam list-attached-role-policies --role-name $RoleName --query 'AttachedPolicies[].PolicyArn' --output json | ConvertFrom-Json)
  if ($LASTEXITCODE -ne 0) { throw "Auth API role policies could not be read." }
  if ($opsAttached -notcontains $opsPolicyArn) { Invoke-Change "Attach $opsPolicyName to the Auth API role" {
    aws iam attach-role-policy --role-name $RoleName --policy-arn $opsPolicyArn
    if ($LASTEXITCODE -ne 0) { throw "Owner dashboard policy could not be attached to the Auth API role." }
  } }

  # Google Places for the club finder (owner 2026-12-01: "i will pay for google places"): the key lives only in Secrets
  # Manager danzstak/places/google-key (JSON {"apiKey": ...}); this managed policy lets the Auth API read that one secret.
  $placesPolicyName = "DanzStakGooglePlacesKeyRead"
  $placesPolicyArn = "arn:aws:iam::$($identity.Account):policy/$placesPolicyName"
  $placesPolicy = Join-Path $TempRoot "danzstak-google-places-policy.json"
  @{
    Version = "2012-10-17"
    Statement = @(@{ Sid = "GooglePlacesKey"; Effect = "Allow"; Action = @("secretsmanager:GetSecretValue"); Resource = "arn:aws:secretsmanager:us-west-1:$($identity.Account):secret:danzstak/places/google-key-*" },
      # YouTube's official API (My Numbers, my-watch.mjs): the key in danzstak/youtube/data-key. In this policy, so the role keeps the
      # same number of attached policies.
      @{ Sid = "YouTubeKey"; Effect = "Allow"; Action = @("secretsmanager:GetSecretValue"); Resource = "arn:aws:secretsmanager:us-west-1:$($identity.Account):secret:danzstak/youtube/data-key-*" },
      # Connect Facebook (facebook-connect.mjs): Meta's app key in danzstak/meta/app-key.
      @{ Sid = "MetaKey"; Effect = "Allow"; Action = @("secretsmanager:GetSecretValue"); Resource = "arn:aws:secretsmanager:us-west-1:$($identity.Account):secret:danzstak/meta/app-key-*" })
  } | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath $placesPolicy -Encoding ascii
  aws iam get-policy --policy-arn $placesPolicyArn --output json 2>$null | Out-Null
  $placesPolicyExists = $LASTEXITCODE -eq 0
  $global:LASTEXITCODE = 0
  if (-not $placesPolicyExists) { Invoke-Change "Create managed policy $placesPolicyName (read danzstak/places/google-key)" {
    aws iam create-policy --policy-name $placesPolicyName --policy-document "file://$placesPolicy" --output json | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Google Places key policy could not be created." }
  } } else {
    $placesCurrent = aws iam get-policy --policy-arn $placesPolicyArn --query 'Policy.DefaultVersionId' --output text
    $placesDocument = aws iam get-policy-version --policy-arn $placesPolicyArn --version-id $placesCurrent --query 'PolicyVersion.Document' --output json
    if (-not ($placesDocument -match 'MetaKey')) { Invoke-Change "Update managed policy $placesPolicyName (read danzstak/meta/app-key)" {
      $placesVersions = @(aws iam list-policy-versions --policy-arn $placesPolicyArn --query 'Versions[?IsDefaultVersion==`false`].VersionId' --output json | ConvertFrom-Json)
      foreach ($old in $placesVersions) { aws iam delete-policy-version --policy-arn $placesPolicyArn --version-id $old | Out-Null }
      aws iam create-policy-version --policy-arn $placesPolicyArn --policy-document "file://$placesPolicy" --set-as-default --output json | Out-Null
      if ($LASTEXITCODE -ne 0) { throw "Google Places key policy could not be updated." }
    } }
  }
  $placesAttached = @(aws iam list-attached-role-policies --role-name $RoleName --query 'AttachedPolicies[].PolicyArn' --output json | ConvertFrom-Json)
  if ($LASTEXITCODE -ne 0) { throw "Auth API role policies could not be read." }
  if ($placesAttached -notcontains $placesPolicyArn) { Invoke-Change "Attach $placesPolicyName to the Auth API role" {
    aws iam attach-role-policy --role-name $RoleName --policy-arn $placesPolicyArn
    if ($LASTEXITCODE -ne 0) { throw "Google Places key policy could not be attached to the Auth API role." }
  } }

  # Brave Search (the AI builders' web research, the promoter and venue search): the key lives in Secrets Manager
  # danzstak/ai/brave-search-key (JSON {"apiKey": ...}); this managed policy lets the Auth API read that one secret.
  $bravePolicyName = "DanzStakBraveKeyRead"
  $bravePolicyArn = "arn:aws:iam::$($identity.Account):policy/$bravePolicyName"
  $bravePolicy = Join-Path $TempRoot "danzstak-brave-key-policy.json"
  @{
    Version = "2012-10-17"
    Statement = @(@{ Sid = "BraveSearchKey"; Effect = "Allow"; Action = @("secretsmanager:GetSecretValue"); Resource = "arn:aws:secretsmanager:us-west-1:$($identity.Account):secret:danzstak/ai/brave-search-key-*" })
  } | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath $bravePolicy -Encoding ascii
  aws iam get-policy --policy-arn $bravePolicyArn --output json 2>$null | Out-Null
  $bravePolicyExists = $LASTEXITCODE -eq 0
  $global:LASTEXITCODE = 0
  if (-not $bravePolicyExists) { Invoke-Change "Create managed policy $bravePolicyName (read danzstak/ai/brave-search-key)" {
    aws iam create-policy --policy-name $bravePolicyName --policy-document "file://$bravePolicy" --output json | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Brave Search key policy could not be created." }
  } }
  $braveAttached = @(aws iam list-attached-role-policies --role-name $RoleName --query 'AttachedPolicies[].PolicyArn' --output json | ConvertFrom-Json)
  if ($LASTEXITCODE -ne 0) { throw "Auth API role policies could not be read." }
  if ($braveAttached -notcontains $bravePolicyArn) { Invoke-Change "Attach $bravePolicyName to the Auth API role" {
    aws iam attach-role-policy --role-name $RoleName --policy-arn $bravePolicyArn
    if ($LASTEXITCODE -ne 0) { throw "Brave Search key policy could not be attached to the Auth API role." }
  } }

  # Discogs (the AI EPK reads an act's vinyl history there; its API needs a key): Secrets Manager danzstak/discogs/token
  # (JSON {"token": ...}, saved by the owner in CloudShell); this managed policy lets the Auth API read that one secret.
  $discogsPolicyName = "DanzStakDiscogsKeyRead"
  $discogsPolicyArn = "arn:aws:iam::$($identity.Account):policy/$discogsPolicyName"
  $discogsPolicy = Join-Path $TempRoot "danzstak-discogs-key-policy.json"
  @{
    Version = "2012-10-17"
    Statement = @(@{ Sid = "DiscogsKey"; Effect = "Allow"; Action = @("secretsmanager:GetSecretValue"); Resource = "arn:aws:secretsmanager:us-west-1:$($identity.Account):secret:danzstak/discogs/token-*" })
  } | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath $discogsPolicy -Encoding ascii
  aws iam get-policy --policy-arn $discogsPolicyArn --output json 2>$null | Out-Null
  $discogsPolicyExists = $LASTEXITCODE -eq 0
  $global:LASTEXITCODE = 0
  if (-not $discogsPolicyExists) { Invoke-Change "Create managed policy $discogsPolicyName (read danzstak/discogs/token)" {
    aws iam create-policy --policy-name $discogsPolicyName --policy-document "file://$discogsPolicy" --output json | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Discogs key policy could not be created." }
  } }
  $discogsAttached = @(aws iam list-attached-role-policies --role-name $RoleName --query 'AttachedPolicies[].PolicyArn' --output json | ConvertFrom-Json)
  if ($LASTEXITCODE -ne 0) { throw "Auth API role policies could not be read." }
  if ($discogsAttached -notcontains $discogsPolicyArn) { Invoke-Change "Attach $discogsPolicyName to the Auth API role" {
    aws iam attach-role-policy --role-name $RoleName --policy-arn $discogsPolicyArn
    if ($LASTEXITCODE -ne 0) { throw "Discogs key policy could not be attached to the Auth API role." }
  } }

  # SIGMUND-ART (owner 18 Dec 2026: "Hugging Face schnell"): Sigmund's pictures come from FLUX.1-schnell through Hugging
  # Face Inference Providers. The token lives in Secrets Manager danzstak/huggingface/sigmund-art (JSON {"apiKey": ...},
  # saved by the owner in CloudShell); this managed policy lets the Auth API read that one secret.
  $fluxPolicyName = "DanzStakHuggingFaceKeyRead"
  $fluxPolicyArn = "arn:aws:iam::$($identity.Account):policy/$fluxPolicyName"
  $fluxPolicy = Join-Path $TempRoot "danzstak-huggingface-key-policy.json"
  @{
    Version = "2012-10-17"
    Statement = @(@{ Sid = "HuggingFaceKey"; Effect = "Allow"; Action = @("secretsmanager:GetSecretValue"); Resource = "arn:aws:secretsmanager:us-west-1:$($identity.Account):secret:danzstak/huggingface/sigmund-art-*" })
  } | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath $fluxPolicy -Encoding ascii
  aws iam get-policy --policy-arn $fluxPolicyArn --output json 2>$null | Out-Null
  $fluxPolicyExists = $LASTEXITCODE -eq 0
  $global:LASTEXITCODE = 0
  if (-not $fluxPolicyExists) { Invoke-Change "Create managed policy $fluxPolicyName (read danzstak/huggingface/sigmund-art)" {
    aws iam create-policy --policy-name $fluxPolicyName --policy-document "file://$fluxPolicy" --output json | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Hugging Face key policy could not be created." }
  } }
  $artAttached = @(aws iam list-attached-role-policies --role-name $RoleName --query 'AttachedPolicies[].PolicyArn' --output json | ConvertFrom-Json)
  if ($LASTEXITCODE -ne 0) { throw "Auth API role policies could not be read." }
  if ($artAttached -notcontains $fluxPolicyArn) { Invoke-Change "Attach $fluxPolicyName to the Auth API role" {
    aws iam attach-role-policy --role-name $RoleName --policy-arn $fluxPolicyArn
    if ($LASTEXITCODE -ne 0) { throw "Hugging Face key policy could not be attached to the Auth API role." }
  } }
  # Stability retired its image API on 10 Dec 2026, so the role no longer needs its key: the old policy comes off. The
  # policy and the secret themselves are left for the owner to delete.
  $stabilityPolicyArn = "arn:aws:iam::$($identity.Account):policy/DanzStakStabilityKeyRead"
  if ($artAttached -contains $stabilityPolicyArn) { Invoke-Change "Detach the retired DanzStakStabilityKeyRead from the Auth API role" {
    aws iam detach-role-policy --role-name $RoleName --policy-arn $stabilityPolicyArn
    if ($LASTEXITCODE -ne 0) { throw "The retired Stability key policy could not be detached from the Auth API role." }
  } }

  # Ask Sigmund (spec 51): his instructions are DanzStak's own and never in the public repository. They live in the private
  # bucket danzstak-sigmund-private under sigmund/; this managed policy lets the Auth API read only those objects.
  # The owner's "Run the test" (sigmund-eval.mjs, finder.md Part 24) writes Sigmund's answers to the listing test under
  # sigmund-eval/ in the same bucket and reads them back to gather the day's file: that prefix only, read and write.
  # Admin's Security by day (security-days.mjs) lists and reads the saved morning reports under reports/, and never writes there.
  $sigmundPolicyName = "DanzStakSigmundPromptRead"
  $sigmundPolicyArn = "arn:aws:iam::$($identity.Account):policy/$sigmundPolicyName"
  $sigmundPolicy = Join-Path $TempRoot "danzstak-sigmund-prompt-policy.json"
  @{
    Version = "2012-10-17"
    Statement = @(
      @{ Sid = "SigmundPrompt"; Effect = "Allow"; Action = @("s3:GetObject"); Resource = "arn:aws:s3:::danzstak-sigmund-private/sigmund/*" },
      @{ Sid = "SigmundEval"; Effect = "Allow"; Action = @("s3:GetObject", "s3:PutObject"); Resource = "arn:aws:s3:::danzstak-sigmund-private/sigmund-eval/*" },
      @{ Sid = "SecurityReports"; Effect = "Allow"; Action = @("s3:GetObject"); Resource = "arn:aws:s3:::danzstak-sigmund-private/reports/*" },
      @{ Sid = "SecurityReportList"; Effect = "Allow"; Action = @("s3:ListBucket"); Resource = "arn:aws:s3:::danzstak-sigmund-private"; Condition = @{ StringLike = @{ "s3:prefix" = "reports/*" } } }
    )
  } | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath $sigmundPolicy -Encoding ascii
  $sigmundLive = aws iam get-policy --policy-arn $sigmundPolicyArn --output json 2>$null | ConvertFrom-Json
  $sigmundPolicyExists = $LASTEXITCODE -eq 0
  $global:LASTEXITCODE = 0
  if (-not $sigmundPolicyExists) { Invoke-Change "Create managed policy $sigmundPolicyName (read danzstak-sigmund-private/sigmund/*, read and write sigmund-eval/*)" {
    aws iam create-policy --policy-name $sigmundPolicyName --policy-document "file://$sigmundPolicy" --output json | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Sigmund prompt policy could not be created." }
  } } else {
    $sigmundLiveDocument = aws iam get-policy-version --policy-arn $sigmundPolicyArn --version-id $sigmundLive.Policy.DefaultVersionId --query 'PolicyVersion.Document' --output json | ConvertFrom-Json
    if ($LASTEXITCODE -ne 0) { throw "Sigmund prompt policy could not be read." }
    $sigmundWanted = Get-StatementMap (Get-Content -LiteralPath $sigmundPolicy -Raw | ConvertFrom-Json)
    $sigmundHave = Get-StatementMap $sigmundLiveDocument
    $sigmundSame = $sigmundWanted.Count -eq $sigmundHave.Count -and -not @($sigmundWanted.Keys | Where-Object { $sigmundHave[$_] -ne $sigmundWanted[$_] }).Count
    if (-not $sigmundSame) { Invoke-Change "Update managed policy $sigmundPolicyName" {
      $versions = @(aws iam list-policy-versions --policy-arn $sigmundPolicyArn --query 'Versions[?IsDefaultVersion==`false`]' --output json | ConvertFrom-Json | Sort-Object CreateDate)
      if ($versions.Count -ge 4) { aws iam delete-policy-version --policy-arn $sigmundPolicyArn --version-id $versions[0].VersionId }
      aws iam create-policy-version --policy-arn $sigmundPolicyArn --policy-document "file://$sigmundPolicy" --set-as-default --output json | Out-Null
      if ($LASTEXITCODE -ne 0) { throw "Sigmund prompt policy could not be updated." }
    } }
  }
  $sigmundAttached = @(aws iam list-attached-role-policies --role-name $RoleName --query 'AttachedPolicies[].PolicyArn' --output json | ConvertFrom-Json)
  if ($LASTEXITCODE -ne 0) { throw "Auth API role policies could not be read." }
  if ($sigmundAttached -notcontains $sigmundPolicyArn) { Invoke-Change "Attach $sigmundPolicyName to the Auth API role" {
    aws iam attach-role-policy --role-name $RoleName --policy-arn $sigmundPolicyArn
    if ($LASTEXITCODE -ne 0) { throw "Sigmund prompt policy could not be attached to the Auth API role." }
  } }

  # Delete my account (ACCT part 2, owner 2026-11-30; account-eraser.mjs): seven days after a member asks, the eraser
  # removes everything they made or that names them, across the Auth API's tables and SYNC's, every version of their
  # media under their own folders, and last the sign-in itself. Money records are kept without the name. SIGMUND-ART
  # (sigmund-art.mjs) keeps pictures under sigmund/art/: the Auth API writes them there, and a member's own edits sit in
  # sigmund/art/<their prefix>/, erased with the rest. SIGMUND-DOCS (sigmund-docs.mjs): the files a member attaches in Ask
  # Sigmund are uploaded with the Auth API's signature into users/<their prefix>/sigmund/ only, erased with users/.
  # The policy is updated in place when it changes.
  $eraserPolicyName = "DanzStakAccountEraser"
  $eraserPolicyArn = "arn:aws:iam::$($identity.Account):policy/$eraserPolicyName"
  $eraserPolicy = Join-Path $TempRoot "danzstak-account-eraser-policy.json"
  $eraserBucket = aws cloudformation describe-stack-resource --region $Region --stack-name DANZSTAK-Call-Signaling --logical-resource-id MediaBucket --query 'StackResourceDetail.PhysicalResourceId' --output text
  if ($LASTEXITCODE -ne 0 -or -not $eraserBucket) { throw "DanzStak media bucket could not be resolved for the account eraser." }
  $eraserTables = @("DANZSTAK-Posts", "DANZSTAK-Comments", "DANZSTAK-Reactions", "DANZSTAK-EngagementNotifications", "DANZSTAK-Reviews", "DANZSTAK-Reports", "DANZSTAK-SupportTickets", "DANZSTAK-Tours", "DANZSTAK-Marketplace", "DANZSTAK-Sessions", "DANZSTAK-GroupMembers", "DANZSTAK-Friends", "DANZSTAK-Stories", "DANZSTAK-CallSignals", "DANZSTAK-Presence", "DANZSTAK-PushSubscriptions", "DANZSTAK-CallingDevices", "DanzStak-Messages", "DanzStak-MessageReactions", "DanzStak-Conversations", "DanzStak-CallInvites", "DanzStak-Plans", "DanzStak-UserSettings", "DanzStak-ProfileNames")
  @{
    Version = "2012-10-17"
    Statement = @(
      @{
        Sid = "EraseMemberRows"
        Effect = "Allow"
        Action = @("dynamodb:Query", "dynamodb:Scan", "dynamodb:GetItem", "dynamodb:PutItem", "dynamodb:DeleteItem", "dynamodb:UpdateItem")
        Resource = @($eraserTables | ForEach-Object { "arn:aws:dynamodb:us-west-1:$($identity.Account):table/$_"; "arn:aws:dynamodb:us-west-1:$($identity.Account):table/$_/index/*" })
      },
      @{ Sid = "ListMemberMediaVersions"; Effect = "Allow"; Action = @("s3:ListBucketVersions"); Resource = "arn:aws:s3:::$eraserBucket"; Condition = @{ StringLike = @{ "s3:prefix" = @("users/*", "stories/*", "messages/*", "epk/*", "sigmund/art/*") } } },
      @{ Sid = "EraseMemberMedia"; Effect = "Allow"; Action = @("s3:DeleteObject", "s3:DeleteObjectVersion"); Resource = @("arn:aws:s3:::$eraserBucket/users/*", "arn:aws:s3:::$eraserBucket/stories/*", "arn:aws:s3:::$eraserBucket/messages/*", "arn:aws:s3:::$eraserBucket/epk/*", "arn:aws:s3:::$eraserBucket/sigmund/art/*") },
      @{ Sid = "SigmundArtWrite"; Effect = "Allow"; Action = @("s3:PutObject"); Resource = "arn:aws:s3:::$eraserBucket/sigmund/art/*" },
      @{ Sid = "SigmundDocsWrite"; Effect = "Allow"; Action = @("s3:PutObject"); Resource = "arn:aws:s3:::$eraserBucket/users/*/sigmund/*" },
      @{ Sid = "EraseSignIn"; Effect = "Allow"; Action = @("cognito-idp:AdminDeleteUser", "cognito-idp:ListUsers"); Resource = "arn:aws:cognito-idp:us-east-1:$($identity.Account):userpool/*" },
      # SIGNUP-TIMEOUT (owner 2026-12-21): clear sign-ups that never entered their email code, on the one member pool only.
      @{ Sid = "SignupTimeout"; Effect = "Allow"; Action = @("cognito-idp:ListUsers", "cognito-idp:AdminGetUser", "cognito-idp:AdminDeleteUser"); Resource = "arn:aws:cognito-idp:us-east-1:$($identity.Account):userpool/us-east-1_qA4B46ilc" },
      @{ Sid = "DropCachedMedia"; Effect = "Allow"; Action = @("cloudfront:CreateInvalidation"); Resource = "arn:aws:cloudfront::$($identity.Account):distribution/*" }
    )
  } | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath $eraserPolicy -Encoding ascii
  $eraserLive = aws iam get-policy --policy-arn $eraserPolicyArn --output json 2>$null | ConvertFrom-Json
  $eraserPolicyExists = $LASTEXITCODE -eq 0
  $global:LASTEXITCODE = 0
  if (-not $eraserPolicyExists) { Invoke-Change "Create managed policy $eraserPolicyName (erase a deleted account)" {
    aws iam create-policy --policy-name $eraserPolicyName --policy-document "file://$eraserPolicy" --output json | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Account eraser policy could not be created." }
  } } else {
    $eraserLiveDocument = aws iam get-policy-version --policy-arn $eraserPolicyArn --version-id $eraserLive.Policy.DefaultVersionId --query 'PolicyVersion.Document' --output json | ConvertFrom-Json
    if ($LASTEXITCODE -ne 0) { throw "Account eraser policy could not be read." }
    $eraserWanted = Get-StatementMap (Get-Content -LiteralPath $eraserPolicy -Raw | ConvertFrom-Json)
    $eraserHave = Get-StatementMap $eraserLiveDocument
    $eraserSame = $eraserWanted.Count -eq $eraserHave.Count -and -not @($eraserWanted.Keys | Where-Object { $eraserHave[$_] -ne $eraserWanted[$_] }).Count
    if (-not $eraserSame) { Invoke-Change "Update managed policy $eraserPolicyName" {
      $versions = @(aws iam list-policy-versions --policy-arn $eraserPolicyArn --query 'Versions[?IsDefaultVersion==`false`]' --output json | ConvertFrom-Json | Sort-Object CreateDate)
      if ($versions.Count -ge 4) { aws iam delete-policy-version --policy-arn $eraserPolicyArn --version-id $versions[0].VersionId }
      aws iam create-policy-version --policy-arn $eraserPolicyArn --policy-document "file://$eraserPolicy" --set-as-default --output json | Out-Null
      if ($LASTEXITCODE -ne 0) { throw "Account eraser policy could not be updated." }
    } }
  }
  $eraserAttached = @(aws iam list-attached-role-policies --role-name $RoleName --query 'AttachedPolicies[].PolicyArn' --output json | ConvertFrom-Json)
  if ($LASTEXITCODE -ne 0) { throw "Auth API role policies could not be read." }
  if ($eraserAttached -notcontains $eraserPolicyArn) { Invoke-Change "Attach $eraserPolicyName to the Auth API role" {
    aws iam attach-role-policy --role-name $RoleName --policy-arn $eraserPolicyArn
    if ($LASTEXITCODE -ne 0) { throw "Account eraser policy could not be attached to the Auth API role." }
  } }

  # Admin actions (spec 49 part 2: pause, resume, sign out everywhere). A pause writes the pause record, the list of
  # paused accounts and one admin-log line together, so the role needs TransactWriteItems on those two tables.
  $opsActionsPolicyName = "DanzStakOpsActions"
  $opsActionsPolicyArn = "arn:aws:iam::$($identity.Account):policy/$opsActionsPolicyName"
  $opsActionsPolicy = Join-Path $TempRoot "danzstak-ops-actions-policy.json"
  @{
    Version = "2012-10-17"
    Statement = @(
      @{
        Sid = "AdminActions"
        Effect = "Allow"
        Action = @("dynamodb:TransactWriteItems", "dynamodb:PutItem", "dynamodb:UpdateItem", "dynamodb:DeleteItem")
        Resource = @("arn:aws:dynamodb:us-west-1:$($identity.Account):table/DANZSTAK-Sessions", "arn:aws:dynamodb:us-west-1:$($identity.Account):table/$ToursTable")
      }
    )
  } | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath $opsActionsPolicy -Encoding ascii
  aws iam get-policy --policy-arn $opsActionsPolicyArn --output json 2>$null | Out-Null
  $opsActionsPolicyExists = $LASTEXITCODE -eq 0
  $global:LASTEXITCODE = 0
  if (-not $opsActionsPolicyExists) { Invoke-Change "Create managed policy $opsActionsPolicyName (pause, resume, admin log)" {
    aws iam create-policy --policy-name $opsActionsPolicyName --policy-document "file://$opsActionsPolicy" --output json | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Admin actions policy could not be created." }
  } }
  $opsActionsAttached = @(aws iam list-attached-role-policies --role-name $RoleName --query 'AttachedPolicies[].PolicyArn' --output json | ConvertFrom-Json)
  if ($LASTEXITCODE -ne 0) { throw "Auth API role policies could not be read." }
  if ($opsActionsAttached -notcontains $opsActionsPolicyArn) { Invoke-Change "Attach $opsActionsPolicyName to the Auth API role" {
    aws iam attach-role-policy --role-name $RoleName --policy-arn $opsActionsPolicyArn
    if ($LASTEXITCODE -ne 0) { throw "Admin actions policy could not be attached to the Auth API role." }
  } }
  Remove-Item -LiteralPath $placesPolicy -Force -ErrorAction SilentlyContinue

  # D0-4 (owner 2026-11-21/22): the AI EPK, AI profile and AI shop read pages with Claude Haiku 4.5 on Amazon Bedrock,
  # billed on the DanzStak AWS account. Its own managed policy (DanzStakBedrockInvoke): only bedrock:InvokeModel (the
  # permission the Converse API uses) on the Haiku 4.5 cross-region inference profile and the foundation model it routes
  # to. Writing stays on the Anthropic API (DanzStakAnthropicKeyRead) until AWS opens Sonnet on Bedrock for this account;
  # flipping AI_WRITE_PROVIDER=bedrock then also needs the Sonnet profile added here. Updated in place when it changes.
  $bedrockPolicyName = "DanzStakBedrockInvoke"
  $bedrockPolicyArn = "arn:aws:iam::$($identity.Account):policy/$bedrockPolicyName"
  $bedrockPolicy = Join-Path $TempRoot "danzstak-bedrock-invoke-policy.json"
  @{
    Version = "2012-10-17"
    Statement = @(
      @{ Sid = "HaikuInferenceProfile"; Effect = "Allow"; Action = @("bedrock:InvokeModel"); Resource = "arn:aws:bedrock:${Region}:$($identity.Account):inference-profile/us.anthropic.claude-haiku-4-5-20251001-v1:0" },
      @{ Sid = "HaikuFoundationModel"; Effect = "Allow"; Action = @("bedrock:InvokeModel"); Resource = "arn:aws:bedrock:us-*::foundation-model/anthropic.claude-haiku-4-5-20251001-v1:0"; Condition = @{ StringLike = @{ "bedrock:InferenceProfileArn" = "arn:aws:bedrock:${Region}:$($identity.Account):inference-profile/us.anthropic.claude-haiku-4-5-20251001-v1:0" } } }
    )
  } | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath $bedrockPolicy -Encoding ascii
  $bedrockLive = aws iam get-policy --policy-arn $bedrockPolicyArn --output json 2>$null | ConvertFrom-Json
  $bedrockPolicyExists = $LASTEXITCODE -eq 0
  $global:LASTEXITCODE = 0
  if (-not $bedrockPolicyExists) { Invoke-Change "Create managed policy $bedrockPolicyName (Claude Haiku 4.5 on Bedrock only)" {
    aws iam create-policy --policy-name $bedrockPolicyName --policy-document "file://$bedrockPolicy" --output json | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Bedrock policy could not be created." }
  } } else {
    $bedrockLiveDocument = aws iam get-policy-version --policy-arn $bedrockPolicyArn --version-id $bedrockLive.Policy.DefaultVersionId --query 'PolicyVersion.Document' --output json | ConvertFrom-Json
    if ($LASTEXITCODE -ne 0) { throw "Bedrock policy could not be read." }
    $bedrockWanted = Get-StatementMap (Get-Content -LiteralPath $bedrockPolicy -Raw | ConvertFrom-Json)
    $bedrockHave = Get-StatementMap $bedrockLiveDocument
    $bedrockSame = $bedrockWanted.Count -eq $bedrockHave.Count -and -not @($bedrockWanted.Keys | Where-Object { $bedrockHave[$_] -ne $bedrockWanted[$_] }).Count
    if (-not $bedrockSame) { Invoke-Change "Update managed policy $bedrockPolicyName" {
      $versions = @(aws iam list-policy-versions --policy-arn $bedrockPolicyArn --query 'Versions[?IsDefaultVersion==`false`]' --output json | ConvertFrom-Json | Sort-Object CreateDate)
      if ($versions.Count -ge 4) { aws iam delete-policy-version --policy-arn $bedrockPolicyArn --version-id $versions[0].VersionId }
      aws iam create-policy-version --policy-arn $bedrockPolicyArn --policy-document "file://$bedrockPolicy" --set-as-default --output json | Out-Null
      if ($LASTEXITCODE -ne 0) { throw "Bedrock policy could not be updated." }
    } }
  }
  $bedrockAttached = @(aws iam list-attached-role-policies --role-name $RoleName --query 'AttachedPolicies[].PolicyArn' --output json | ConvertFrom-Json)
  if ($LASTEXITCODE -ne 0) { throw "Auth API role policies could not be read." }
  if ($bedrockAttached -notcontains $bedrockPolicyArn) { Invoke-Change "Attach $bedrockPolicyName to the Auth API role" {
    aws iam attach-role-policy --role-name $RoleName --policy-arn $bedrockPolicyArn
    if ($LASTEXITCODE -ne 0) { throw "Bedrock policy could not be attached to the Auth API role." }
  } }
  Remove-Item -LiteralPath $bedrockPolicy -Force -ErrorAction SilentlyContinue

  # Task 21 (owner 2026-11-25: "Need to make the real time translations up and working with sync"): live translated
  # captions in SYNC calls (call-translate.mjs). Its own managed policy (DanzStakCallTranslate): only starting an Amazon
  # Transcribe streaming session (signed WebSocket address handed to the speaker's own phone) and Amazon Translate's
  # TranslateText. Neither service supports narrower resources for these actions. No storage, no other AWS AI service.
  $translatePolicyName = "DanzStakCallTranslate"
  $translatePolicyArn = "arn:aws:iam::$($identity.Account):policy/$translatePolicyName"
  $translatePolicy = Join-Path $TempRoot "danzstak-call-translate-policy.json"
  @{
    Version = "2012-10-17"
    Statement = @(
      @{ Sid = "TranscribeStreaming"; Effect = "Allow"; Action = @("transcribe:StartStreamTranscriptionWebSocket"); Resource = "*" },
      @{ Sid = "TranslateText"; Effect = "Allow"; Action = @("translate:TranslateText"); Resource = "*" }
    )
  } | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath $translatePolicy -Encoding ascii
  $translateLive = aws iam get-policy --policy-arn $translatePolicyArn --output json 2>$null | ConvertFrom-Json
  $translatePolicyExists = $LASTEXITCODE -eq 0
  $global:LASTEXITCODE = 0
  if (-not $translatePolicyExists) { Invoke-Change "Create managed policy $translatePolicyName (Transcribe streaming + Translate only)" {
    aws iam create-policy --policy-name $translatePolicyName --policy-document "file://$translatePolicy" --output json | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Call translation policy could not be created." }
  } } else {
    $translateLiveDocument = aws iam get-policy-version --policy-arn $translatePolicyArn --version-id $translateLive.Policy.DefaultVersionId --query 'PolicyVersion.Document' --output json | ConvertFrom-Json
    if ($LASTEXITCODE -ne 0) { throw "Call translation policy could not be read." }
    $translateWanted = Get-StatementMap (Get-Content -LiteralPath $translatePolicy -Raw | ConvertFrom-Json)
    $translateHave = Get-StatementMap $translateLiveDocument
    $translateSame = $translateWanted.Count -eq $translateHave.Count -and -not @($translateWanted.Keys | Where-Object { $translateHave[$_] -ne $translateWanted[$_] }).Count
    if (-not $translateSame) { Invoke-Change "Update managed policy $translatePolicyName" {
      $versions = @(aws iam list-policy-versions --policy-arn $translatePolicyArn --query 'Versions[?IsDefaultVersion==`false`]' --output json | ConvertFrom-Json | Sort-Object CreateDate)
      if ($versions.Count -ge 4) { aws iam delete-policy-version --policy-arn $translatePolicyArn --version-id $versions[0].VersionId }
      aws iam create-policy-version --policy-arn $translatePolicyArn --policy-document "file://$translatePolicy" --set-as-default --output json | Out-Null
      if ($LASTEXITCODE -ne 0) { throw "Call translation policy could not be updated." }
    } }
  }
  $translateAttached = @(aws iam list-attached-role-policies --role-name $RoleName --query 'AttachedPolicies[].PolicyArn' --output json | ConvertFrom-Json)
  if ($LASTEXITCODE -ne 0) { throw "Auth API role policies could not be read." }
  if ($translateAttached -notcontains $translatePolicyArn) { Invoke-Change "Attach $translatePolicyName to the Auth API role" {
    aws iam attach-role-policy --role-name $RoleName --policy-arn $translatePolicyArn
    if ($LASTEXITCODE -ne 0) { throw "Call translation policy could not be attached to the Auth API role." }
  } }
  Remove-Item -LiteralPath $translatePolicy -Force -ErrorAction SilentlyContinue

  $mediaBucket = aws cloudformation describe-stack-resource --region $Region --stack-name DANZSTAK-Call-Signaling --logical-resource-id MediaBucket --query 'StackResourceDetail.PhysicalResourceId' --output text
  if ($LASTEXITCODE -ne 0 -or -not $mediaBucket) { throw "DanzStak media bucket could not be resolved." }
  $activityPushOutboxTable = aws cloudformation describe-stack-resource --region $Region --stack-name DANZSTAK-Call-Signaling --logical-resource-id ActivityPushOutboxTable --query 'StackResourceDetail.PhysicalResourceId' --output text
  if ($LASTEXITCODE -ne 0 -or -not $activityPushOutboxTable) { throw "Activity push outbox could not be resolved. Deploy the reviewed signaling stack first." }
  $current = aws lambda get-function-configuration --region $Region --function-name $FunctionName --output json | ConvertFrom-Json
  if ($LASTEXITCODE -ne 0) { throw "Auth API configuration could not be read." }
  # Lambda keeps the settings encrypted. A caller that may not decrypt them gets Environment.Error and no Variables: the
  # GitHub deploy role, whose boundary denies kms:Decrypt so it never sees a secret value. Writing the environment then
  # would replace every live setting (sign-in, sessions, Stripe, ...) with only the ones set below and take the Auth API
  # down, so the environment is written only when the live settings were read (deploy run 7, 2026-11-23, planned that).
  $settingsRead = -not $current.Environment.Error -and @($current.Environment.Variables.PSObject.Properties).Count -gt 0
  $variables = @{}
  foreach ($property in $current.Environment.Variables.PSObject.Properties) { $variables[$property.Name] = [string]$property.Value }
  $variables.MEDIA_BUCKET = [string]$mediaBucket
  $variables.ACTIVITY_PUSH_OUTBOX_TABLE = [string]$activityPushOutboxTable
  $postViewsTable = aws cloudformation describe-stacks --region $Region --stack-name DANZSTAK-Engagement --query "Stacks[0].Outputs[?OutputKey=='PostViewsTableName'].OutputValue | [0]" --output text
  if ($LASTEXITCODE -ne 0) { throw "Post view configuration could not be resolved." }
  if ($postViewsTable -and $postViewsTable -ne 'None') { $variables.POST_VIEWS_TABLE = [string]$postViewsTable }
  $variables.REVIEWS_TABLE = [string]$ReviewsTable
  $variables.MARKETPLACE_TABLE = [string]$MarketplaceTable
  $sessionDevicesTable = aws cloudformation describe-stacks --region $Region --stack-name DANZSTAK-Engagement --query "Stacks[0].Outputs[?OutputKey=='SessionDevicesTableName'].OutputValue | [0]" --output text
  if ($LASTEXITCODE -ne 0 -or -not $sessionDevicesTable -or $sessionDevicesTable -eq 'None') { throw "Session device registry configuration could not be resolved." }
  $variables.SESSION_DEVICES_TABLE = [string]$sessionDevicesTable
  $phoneVerificationTable = aws cloudformation describe-stacks --region $Region --stack-name DANZSTAK-Engagement --query "Stacks[0].Outputs[?OutputKey=='PhoneVerificationTableName'].OutputValue | [0]" --output text
  if ($LASTEXITCODE -ne 0 -or -not $phoneVerificationTable -or $phoneVerificationTable -eq 'None') { throw "Phone verification table configuration could not be resolved." }
  $variables.PHONE_VERIFICATION_TABLE = [string]$phoneVerificationTable
  $variables.PHONE_VERIFICATION_SECRET_NAME = $PhoneVerificationSecret
  $variables.PHONE_NOTIFY_CONFIGURATION_ID = $PhoneNotifyConfigurationId
  $variables.PHONE_NOTIFY_TEMPLATE_ID = "notify-code-verification-english-001"
  $notifyStatus = aws pinpoint-sms-voice-v2 describe-notify-configurations --region $Region --query "NotifyConfigurations[?NotifyConfigurationId=='$PhoneNotifyConfigurationId'].Status | [0]" --output text
  if ($LASTEXITCODE -ne 0) { throw "SYNC SMS verification provider status could not be inspected." }
  $variables.PHONE_VERIFICATION_ENABLED = if ($notifyStatus -eq 'ACTIVE') { 'true' } else { 'false' }
  # Fail closed: provider availability controls whether a text can be sent,
  # never whether an unverified device is allowed to register.
  $variables.PHONE_DEVICE_OTP_REQUIRED = if ($EnableDeviceSmsOtp) { 'true' } else { 'false' }
  # CDN URLs only while call-signaling serves the CDN (the pages allow that host); S3 links otherwise.
  if ($mediaCdnReady -and $mediaCdnServe -eq 'true') { $variables.MEDIA_CDN_DOMAIN = [string]$mediaCdnDomain; $variables.MEDIA_CDN_DISTRIBUTION_ID = [string]$mediaCdnDistribution }
  else { $variables.Remove('MEDIA_CDN_DOMAIN'); $variables.Remove('MEDIA_CDN_DISTRIBUTION_ID') }
  @{ Variables = $variables } | ConvertTo-Json -Depth 6 -Compress | Set-Content -LiteralPath $Environment -Encoding ascii
  # Names only (values can be private settings): which environment variables a real run adds or changes.
  $liveVariables = @{}
  foreach ($property in $current.Environment.Variables.PSObject.Properties) { $liveVariables[$property.Name] = [string]$property.Value }
  $changedVariables = @($variables.Keys | Where-Object { -not $liveVariables.ContainsKey($_) -or $liveVariables[$_] -ne [string]$variables[$_] } | Sort-Object)
  if (-not $settingsRead) {
    Write-Host "SKIP  Auth API environment: this account can't read the live settings (they are encrypted), so they stay exactly as they are. Change a setting from CloudShell."
  } elseif (-not $DryRun -or $changedVariables.Count -gt 0) { Invoke-Change "Set Auth API environment: $($changedVariables -join ', ')" {
    aws lambda update-function-configuration --region $Region --function-name $FunctionName --environment "file://$Environment" --output json | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Auth API media configuration failed." }
    aws lambda wait function-updated --region $Region --function-name $FunctionName
    if ($LASTEXITCODE -ne 0) { throw "Auth API media configuration did not finish updating." }
  } }

  # C2 (task 38 step 4): 1024 MB gives the function four times the CPU of 256 MB, so cold starts and every request finish
  # sooner; Lambda bills per millisecond, so the cost stays about the same.
  if (-not $DryRun -or [int]$current.Timeout -ne 30 -or [int]$current.MemorySize -ne 1024) { Invoke-Change "Set Auth API timeout 30 s and memory 1024 MB (now $($current.Timeout) s, $($current.MemorySize) MB)" {
    aws lambda update-function-configuration --region $Region --function-name $FunctionName --timeout 30 --memory-size 1024 --output json | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Auth API route-planning runtime configuration failed." }
    aws lambda wait function-updated --region $Region --function-name $FunctionName
    if ($LASTEXITCODE -ne 0) { throw "Auth API route-planning runtime configuration did not finish updating." }
  } }

  Invoke-Change "Upload Auth API code ($(@($ApiModules).Count) modules, $([math]::Round((Get-Item -LiteralPath $Bundle).Length / 1MB, 1)) MB bundle)" {
    aws lambda update-function-code `
      --region $Region `
      --function-name $FunctionName `
      --zip-file "fileb://$Bundle" `
      --output json | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Auth API code deployment failed." }

    aws lambda wait function-updated --region $Region --function-name $FunctionName
    if ($LASTEXITCODE -ne 0) { throw "Auth API did not finish updating." }
  }

  $configuration = aws lambda get-function-configuration `
    --region $Region `
    --function-name $FunctionName `
    --output json | ConvertFrom-Json
  if ($LASTEXITCODE -ne 0) { throw "Auth API configuration could not be read." }
  if ($configuration.LastUpdateStatus -ne "Successful") {
    throw "Auth API deployment status is $($configuration.LastUpdateStatus)."
  }

  # The payments function runs this same code (handler index.handler): it serves both Stripe webhooks, booking-credit and
  # contact-unlock checkout and booking-email sends. Every deploy uploads the same bundle to it, so it never falls behind
  # again (it ran 11 Dec code until 15 Dec). Code only: its settings (Stripe keys, the live switch, memory) stay exactly as
  # they are and change only from CloudShell. test-deploy-payments-function.cjs checks this block.
  $PaymentsFunctionName = "DANZSTAK-TourManager-Stripe-Test"
  $previousErrorPreference = $ErrorActionPreference
  $ErrorActionPreference = "SilentlyContinue"
  $paymentsJson = aws lambda get-function-configuration --region $Region --function-name $PaymentsFunctionName --output json 2>$null
  $paymentsReadExit = $LASTEXITCODE
  $ErrorActionPreference = $previousErrorPreference
  if ($paymentsReadExit -ne 0) {
    Write-Host "::warning::SKIP  Payments function code: this account can't reach $PaymentsFunctionName yet, so it keeps its current code. Update the deploy role (docs/DEPLOY.md, Payments function) or run this script from CloudShell."
  } else {
    $paymentsConfiguration = $paymentsJson | ConvertFrom-Json
    if ($paymentsConfiguration.Handler -ne "index.handler") { throw "Payments function handler is $($paymentsConfiguration.Handler), not index.handler, so its code was left alone." }
    Invoke-Change "Upload the same code to the payments function $PaymentsFunctionName (code only, settings unchanged)" {
      aws lambda update-function-code `
        --region $Region `
        --function-name $PaymentsFunctionName `
        --zip-file "fileb://$Bundle" `
        --output json | Out-Null
      if ($LASTEXITCODE -ne 0) { throw "Payments function code deployment failed." }
      aws lambda wait function-updated --region $Region --function-name $PaymentsFunctionName
      if ($LASTEXITCODE -ne 0) { throw "Payments function did not finish updating." }
      $paymentsAfter = aws lambda get-function-configuration --region $Region --function-name $PaymentsFunctionName --output json | ConvertFrom-Json
      if ($LASTEXITCODE -ne 0 -or $paymentsAfter.LastUpdateStatus -ne "Successful") { throw "Payments function deployment status is $($paymentsAfter.LastUpdateStatus)." }
      if ($paymentsAfter.CodeSha256 -ne $configuration.CodeSha256) { throw "Payments function code differs from the Auth API code after the upload." }
      Write-Host "Payments function $PaymentsFunctionName runs the same code as the Auth API."
    }
  }

  $sesTopicName = "DANZSTAK-TourManager-SES-Events"
  if (-not $DryRun) {
    $sesTopicArn = aws sns create-topic --region $Region --name $sesTopicName --query TopicArn --output text
    if ($LASTEXITCODE -ne 0 -or [string]::IsNullOrWhiteSpace([string]$sesTopicArn)) { throw "Tour Manager SES event topic could not be created or resolved." }
  } else {
    $sesTopicArn = "arn:aws:sns:${Region}:$($identity.Account):$sesTopicName"
    $previousErrorPreference = $ErrorActionPreference
    $ErrorActionPreference = "SilentlyContinue"
    aws sns get-topic-attributes --region $Region --topic-arn $sesTopicArn --output json 2>$null | Out-Null
    $topicExit = $LASTEXITCODE
    $ErrorActionPreference = $previousErrorPreference
    if ($topicExit -ne 0) { Invoke-Change "Create SNS topic $sesTopicName" {}; $sesTopicArn = "" }
  }
  $lambdaArn = [string]$configuration.FunctionArn
  $subscriptionArn = ""
  if ($sesTopicArn) {
    $subscriptionArn = aws sns list-subscriptions-by-topic --region $Region --topic-arn $sesTopicArn --query "Subscriptions[?Protocol=='lambda' && Endpoint=='$lambdaArn'].SubscriptionArn | [0]" --output text
    if ($LASTEXITCODE -ne 0) { throw "Tour Manager SES event subscription could not be inspected." }
  }
  if (-not $subscriptionArn -or $subscriptionArn -eq 'None') { Invoke-Change "Subscribe the Auth API to $sesTopicName (and allow SNS to invoke it)" {
    $previousErrorPreference = $ErrorActionPreference
    $ErrorActionPreference = "SilentlyContinue"
    aws lambda add-permission --region $Region --function-name $FunctionName --statement-id AllowTourManagerSesEvents --action lambda:InvokeFunction --principal sns.amazonaws.com --source-arn $sesTopicArn --output json 2>$null | Out-Null
    $permissionExit = $LASTEXITCODE
    $ErrorActionPreference = $previousErrorPreference
    if ($permissionExit -ne 0) {
      $policyText = aws lambda get-policy --region $Region --function-name $FunctionName --query Policy --output text
      if ($LASTEXITCODE -ne 0 -or $policyText -notmatch 'AllowTourManagerSesEvents') { throw "Tour Manager SES event invoke permission failed." }
    }
    aws sns subscribe --region $Region --topic-arn $sesTopicArn --protocol lambda --notification-endpoint $lambdaArn --return-subscription-arn --output json | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Tour Manager SES event Lambda subscription failed." }
  } }
  $previousErrorPreference = $ErrorActionPreference
  $ErrorActionPreference = "SilentlyContinue"
  aws sesv2 get-configuration-set --region $Region --configuration-set-name DanzStakTourManager --output json 2>$null | Out-Null
  $configurationSetExit = $LASTEXITCODE
  $ErrorActionPreference = $previousErrorPreference
  if ($configurationSetExit -ne 0) { Invoke-Change "Create SES configuration set DanzStakTourManager" {
    aws sesv2 create-configuration-set --region $Region --configuration-set-name DanzStakTourManager --output json | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Tour Manager SES configuration set creation failed." }
  } }
  @{
    Enabled = $true
    MatchingEventTypes = @("DELIVERY", "BOUNCE", "COMPLAINT")
    SnsDestination = @{ TopicArn = [string]$sesTopicArn }
  } | ConvertTo-Json -Depth 5 -Compress | Set-Content -LiteralPath $SesEventDestination -Encoding ascii
  $previousErrorPreference = $ErrorActionPreference
  $ErrorActionPreference = "SilentlyContinue"
  $eventDestinationJson = $null
  $eventDestinationExit = 0
  if ($configurationSetExit -eq 0) {
    $eventDestinationJson = aws sesv2 get-configuration-set-event-destinations --region $Region --configuration-set-name DanzStakTourManager --query "EventDestinations[?Name=='BookingDeliveryEvents'] | [0]" --output json 2>$null
    $eventDestinationExit = $LASTEXITCODE
  }
  $ErrorActionPreference = $previousErrorPreference
  if ($eventDestinationExit -ne 0) { throw "Tour Manager SES event destination could not be inspected." }
  $liveDestination = if ($eventDestinationJson) { $eventDestinationJson | ConvertFrom-Json } else { $null }
  $destinationCurrent = $liveDestination -and $liveDestination.Enabled -and [string]$liveDestination.SnsDestination.TopicArn -eq [string]$sesTopicArn -and ((@($liveDestination.MatchingEventTypes) | Sort-Object) -join ",") -eq "BOUNCE,COMPLAINT,DELIVERY"
  if (-not $DryRun -or -not $destinationCurrent) { Invoke-Change "Send SES delivery, bounce and complaint events to $sesTopicName" {
    aws sesv2 update-configuration-set-event-destination --region $Region --configuration-set-name DanzStakTourManager --event-destination-name BookingDeliveryEvents --event-destination "file://$SesEventDestination" --output json 2>$null | Out-Null
    if ($LASTEXITCODE -ne 0) {
      aws sesv2 create-configuration-set-event-destination --region $Region --configuration-set-name DanzStakTourManager --event-destination-name BookingDeliveryEvents --event-destination "file://$SesEventDestination" --output json | Out-Null
      if ($LASTEXITCODE -ne 0) { throw "Tour Manager SES event destination configuration failed." }
    }
  } }

  $routes = aws apigatewayv2 get-routes --region $Region --api-id $ApiId --output json | ConvertFrom-Json
  if ($LASTEXITCODE -ne 0) { throw "Tour route API could not be inspected." }
  # The HTTP API holds at most 300 routes. "POST /{proxy+}" and "GET /{proxy+}"
  # send every POST and GET without its own route to the Auth API, which reads rawPath itself and
  # answers 404 for anything it doesn't know. Never a $default or ANY route:
  # those also catch the browser's CORS preflight (OPTIONS), which API Gateway
  # must answer itself, and every cross-site POST then fails (10 Dec).
  if ($routes.Items | Where-Object { $_.RouteKey -eq '$default' -or $_.RouteKey -like 'ANY *' }) { throw "A `$default or ANY route would catch CORS preflight requests. Remove it before deploying." }
  foreach ($greedyKey in @("POST /{proxy+}", "GET /{proxy+}")) {
    $greedy = $routes.Items | Where-Object { $_.RouteKey -eq $greedyKey } | Select-Object -First 1
    if ($null -eq $greedy) { Invoke-Change "Create API route $greedyKey" {
      aws apigatewayv2 create-route --region $Region --api-id $ApiId --route-key $greedyKey --target "integrations/$AuthIntegrationId" --output json | Out-Null
      if ($LASTEXITCODE -ne 0) { throw "$greedyKey route creation failed (the API may be at its 300-route limit: free one route first)." }
    } } elseif ([string]$greedy.Target -ne "integrations/$AuthIntegrationId") { throw "$greedyKey points somewhere other than the Auth API." }
  }
  $routeState = @{ Count = @($routes.Items).Count }
  $routeId = ($routes.Items | Where-Object { $_.RouteKey -eq "POST /tour/route" } | Select-Object -First 1).RouteId
  if ([string]::IsNullOrWhiteSpace([string]$routeId)) { Invoke-Change "Create API route POST /tour/route" {
    aws apigatewayv2 create-route --region $Region --api-id $ApiId --route-key "POST /tour/route" --target "integrations/$AuthIntegrationId" --output json | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Tour route API creation failed." }
  } }
  foreach ($routeKey in @("GET /club-directory/contacts", "POST /club-directory/contacts", "POST /tour-manager/stripe/webhook", "POST /sync-network-number/stripe/webhook", "POST /tour-manager/checkout", "GET /tour-manager/credits", "GET /tour-manager/refunds", "POST /tour-manager/refunds/quote", "POST /tour-manager/refunds/accept", "GET /tour-manager/outreach", "POST /tour-manager/outreach/preflight", "POST /tour-manager/opt-out", "POST /tour-manager/reply", "POST /tour-manager/outreach/reply", "POST /tour-manager/outreach/use-date", "POST /tour-manager/outreach/use-status", "POST /tour-manager/contact-unlock/checkout", "GET /tour-manager/contact-unlocks", "POST /phone-number/checkout", "GET /phone-number/entitlement", "POST /sync-network-number/checkout", "GET /sync-network-number/entitlement", "POST /tour-manager/emails/send", "POST /venues/search", "POST /tour/manual-venue", "POST /record-stores/search", "GET /record-store-workspace", "POST /record-store-workspace", "GET /set-lists", "POST /set-lists", "GET /me/numbers", "POST /me/numbers", "GET /booking-pipeline", "POST /booking-pipeline", "PATCH /booking-pipeline/identity", "GET /epk", "POST /epk", "DELETE /epk", "POST /epk/qr", "POST /epk/share", "POST /epk/outreach-share", "GET /epk/outreach-share", "POST /epk/outreach/{shareId}", "GET /epk/public/{publicId}", "GET /epk/search", "GET /mix/slots", "POST /epk/covers", "GET /epk/covers/picture", "PATCH /comments/{commentId}", "POST /epk/mixes", "GET /epk/mixes", "POST /epk/words", "GET /epk/words", "POST /epk/import", "GET /epk/import", "POST /epk/facebook", "GET /epk/facebook", "POST /epk/best-photo", "GET /epk/best-photo", "GET /epk/player", "GET /epk/preview", "POST /hometown-look", "GET /machine", "POST /machine", "POST /machine/beat", "POST /machine/pair", "POST /machine/setup", "GET /hometown-look", "GET /sigmund", "POST /sigmund/chat", "POST /sigmund/forget", "POST /sigmund/upload", "GET /ops/summary", "GET /ops/me", "GET /ops/members", "GET /ops/account", "POST /ops/credits", "POST /ops/action", "GET /ops/log", "GET /ops/reports", "POST /ops/report", "GET /ops/waitlist", "POST /ops/waitlist", "GET /ops/codes", "POST /ops/codes", "GET /ops/assets", "POST /ops/assets", "GET /ops/outlets", "POST /ops/outlets", "GET /signal-invite/{kind}/{token}", "POST /signal-invite/{kind}/{token}", "GET /gift/redeem", "POST /gift/redeem", "GET /card-credit", "POST /card-credit/claim", "GET /ops/ads", "POST /ops/ads", "GET /ops/sigmund", "POST /ops/sigmund", "GET /ops/press", "GET /ops/press/replies", "POST /ops/press/replies", "POST /ops/press/reply-tokens", "GET /ops/campaigns", "GET /me/dashboard", "POST /me/dashboard", "GET /me/campaigns", "GET /ads", "POST /ads/seen", "GET /ads/go/{adId}", "POST /fans/join", "GET /fans/me", "POST /fans/me", "GET /fans/count", "GET /fans/confirm/{token}", "POST /fans/confirm/{token}", "GET /fans/u/{token}", "POST /fans/u/{token}", "GET /fans/newsletter", "POST /fans/newsletter", "POST /fans/newsletter/test", "POST /fans/newsletter/ai", "POST /fans/newsletter/templates", "GET /fans/img/{artistId}/{newsId}/{index}", "GET /fans/view/{artistId}/{newsId}", "GET /fans/newsletter/history", "GET /fans/o/{artistId}/{newsId}", "GET /fans/go/{artistId}/{newsId}/{kind}/{index}", "GET /fans/senders", "POST /fans/senders", "GET /signal/stories", "POST /signal/stories", "DELETE /signal/stories/{storyId}", "POST /signal/stories/{storyId}", "GET /signal/story/{storyId}", "GET /signal/mine", "GET /signal/rss", "GET /signal/videos", "GET /share/signal/{storyId}", "GET /share/signal/{storyId}/{picture}", "POST /epk/shared/{publicId}", "POST /epk/share-card", "GET /share/epk/{publicId}", "GET /share/epk/{publicId}/card", "GET /share/post/{postId}", "GET /share/post/{postId}/card", "GET /share/post/{postId}/data", "GET /mail/u/{token}", "POST /mail/u/{token}", "GET /mail/yes/{token}", "POST /mail/yes/{token}", "GET /signup/status", "POST /waitlist", "GET /account/deletion", "POST /account/deletion", "POST /account/deletion/keep", "GET /epk/ai", "POST /epk/ai/identify", "POST /epk/ai/confirm", "POST /epk/ai/build", "POST /epk/ai/step", "POST /epk/ai/review", "POST /epk/ai/rewrite", "GET /epk/ai/picture/{index}", "GET /profile/ai", "POST /profile/ai/draft", "GET /shop/ai", "POST /shop/ai/setup", "POST /shop/ai/listing", "GET /epk/verify", "POST /epk/verify/code", "POST /epk/verify/check", "POST /epk/verify/review", "POST /epk/verify/report", "GET /epk/verify/reviews", "POST /epk/verify/reviews", "POST /tour-manager/ai-epk/checkout", "GET /follows", "POST /follows", "DELETE /follows/{memberId}", "GET /albums", "POST /albums", "GET /albums/{albumId}", "PATCH /albums/{albumId}", "DELETE /albums/{albumId}", "POST /albums/{albumId}/items", "DELETE /albums/{albumId}/items/{itemId}", "GET /review-targets", "GET /reviews", "POST /reviews", "PATCH /reviews/{reviewId}", "DELETE /reviews/{reviewId}", "GET /tours", "POST /tours", "DELETE /tours/{tourId}", "GET /marketplace/store", "GET /marketplace/bazaar", "GET /marketplace/bazaar/{productId}", "POST /marketplace/bazaar/{productId}/checkout", "GET /marketplace/purchases", "GET /marketplace/purchases/{orderId}", "POST /marketplace/purchases/{orderId}/received", "GET /marketplace/sales", "POST /marketplace/sales/{orderId}/ship", "PUT /marketplace/store", "GET /marketplace/shop", "PUT /marketplace/shop", "GET /marketplace/shop/{memberId}", "POST /marketplace/products", "POST /marketplace/products/import", "PATCH /marketplace/products/{productId}", "DELETE /marketplace/products/{productId}", "POST /marketplace/store/products", "PATCH /marketplace/store/products/{productId}", "DELETE /marketplace/store/products/{productId}", "GET /marketplace/events", "POST /marketplace/events", "GET /marketplace/events/{eventId}", "PATCH /marketplace/events/{eventId}", "POST /marketplace/events/{eventId}/tiers", "GET /auth/reset-password", "GET /auth/sessions", "DELETE /auth/sessions/{deviceId}", "POST /auth/sessions/revoke-others", "GET /auth/reauth", "POST /groups/{groupId}/everyone", "GET /call-translate", "POST /call-translate/stream", "POST /call-translate/minute", "POST /call-translate/text", "POST /call-translate/pass", "GET /signal/issue/{issue}", "GET /signal/issues", "POST /ops/signal-issue", "GET /share/signal/issue/{number}", "POST /ops/founding-backfill", "GET /founding", "POST /founding", "GET /referral", "POST /referral/check", "POST /referral/welcome", "POST /booked-news", "GET /booked-news/draft", "GET /sigmund/art", "POST /sigmund/art", "GET /sigmund/event-art", "POST /sigmund/event-art", "GET /sigmund/outreach", "POST /sigmund/outreach", "GET /outreach/unsubscribe/{token}", "POST /outreach/unsubscribe/{token}", "GET /mcp", "POST /mcp")) {
    $existing = ($routes.Items | Where-Object { $_.RouteKey -eq $routeKey } | Select-Object -First 1).RouteId
    if ([string]::IsNullOrWhiteSpace([string]$existing)) { Invoke-Change "Create API route $routeKey" {
      if ($routeState.Count -ge 300) {
        if ($routeKey -like 'POST *' -or $routeKey -like 'GET *') { Write-Host "Route limit reached: $routeKey is served by $($routeKey.Split(' ')[0]) /{proxy+}."; return }
        Write-Host "::warning::Route limit reached: $routeKey has no route and answers 404 until one is freed."; return
      }
      aws apigatewayv2 create-route --region $Region --api-id $ApiId --route-key $routeKey --target "integrations/$AuthIntegrationId" --output json | Out-Null
      if ($LASTEXITCODE -ne 0) { throw "Tour plans API route $routeKey creation failed." }
      $routeState.Count++
    } }
  }
  foreach ($obsoleteRouteKey in @("GET /auth/mobile-login", "POST /auth/mobile-session")) {
    $obsoleteRouteId = ($routes.Items | Where-Object { $_.RouteKey -eq $obsoleteRouteKey } | Select-Object -First 1).RouteId
    if (-not [string]::IsNullOrWhiteSpace([string]$obsoleteRouteId)) { Invoke-Change "Delete obsolete API route $obsoleteRouteKey" {
      aws apigatewayv2 delete-route --region $Region --api-id $ApiId --route-id $obsoleteRouteId
      if ($LASTEXITCODE -ne 0) { throw "Obsolete native authentication route $obsoleteRouteKey could not be removed." }
    } }
  }

  # Access logs for the Auth HTTP API (L1, owner 2026-11-19): one line per request with the status, the route TEMPLATE
  # (`GET /profiles/{id}`, never the real path, which can hold a username or id), the latency and API Gateway's random
  # request id. No IP address, user agent, query string, cookie, token or email is logged. Kept 30 days.
  # test-auth-api-access-logs.cjs pins the format. The stage is compared with one read the GitHub deploy role is allowed
  # (apigateway:GET), so a run where logging is already on never touches CloudWatch Logs; turning it on needs the logs
  # permissions AWS lists for HTTP API logging, which only CloudShell has (the deploy role's boundary has no logs:*).
  $accessLogGroup = "/aws/apigateway/DANZSTAK-Auth-HTTP-API"
  $accessLogDestination = "arn:aws:logs:${Region}:$($identity.Account):log-group:$accessLogGroup"
  $accessLogFormat = '{"requestId":"$context.requestId","time":"$context.requestTimeEpoch","route":"$context.routeKey","status":"$context.status","latencyMs":"$context.responseLatency","integrationMs":"$context.integrationLatency","integrationStatus":"$context.integrationStatus","bytes":"$context.responseLength","protocol":"$context.protocol","error":"$context.error.message"}'
  $authStage = aws apigatewayv2 get-stage --region $Region --api-id $ApiId --stage-name '$default' --output json | ConvertFrom-Json
  if ($LASTEXITCODE -ne 0) { throw "Auth API stage could not be inspected." }
  if ([string]$authStage.AccessLogSettings.DestinationArn -ne $accessLogDestination -or [string]$authStage.AccessLogSettings.Format -ne $accessLogFormat) {
    Invoke-Change "Turn on Auth API access logs ($accessLogGroup, 30 days: status, route template, latency, request id; no IP, user agent or path)" {
      $existingGroup = aws logs describe-log-groups --region $Region --log-group-name-prefix $accessLogGroup --query "logGroups[?logGroupName=='$accessLogGroup'].logGroupName | [0]" --output text
      if ($LASTEXITCODE -ne 0) { throw "Access log group could not be inspected." }
      if ($existingGroup -ne $accessLogGroup) {
        aws logs create-log-group --region $Region --log-group-name $accessLogGroup
        if ($LASTEXITCODE -ne 0) { throw "Access log group could not be created." }
      }
      aws logs put-retention-policy --region $Region --log-group-name $accessLogGroup --retention-in-days 30
      if ($LASTEXITCODE -ne 0) { throw "Access log retention could not be set." }
      @{ DestinationArn = $accessLogDestination; Format = $accessLogFormat } | ConvertTo-Json -Compress | Set-Content -LiteralPath $AccessLogSettingsFile -Encoding ascii
      aws apigatewayv2 update-stage --region $Region --api-id $ApiId --stage-name '$default' --access-log-settings "file://$AccessLogSettingsFile" --output json | Out-Null
      if ($LASTEXITCODE -ne 0) { throw "Auth API access logs could not be turned on." }
    }
  }
  $permission = aws lambda get-policy --region $Region --function-name $FunctionName --query Policy --output text
  if ($LASTEXITCODE -ne 0) { throw "Auth API invoke permissions could not be inspected." }
  if ($permission -match "AllowNativeAuthFromApiGateway") { Invoke-Change "Remove obsolete invoke permission AllowNativeAuthFromApiGateway" {
    aws lambda remove-permission --region $Region --function-name $FunctionName --statement-id AllowNativeAuthFromApiGateway
    if ($LASTEXITCODE -ne 0) { throw "Obsolete native authentication API permission could not be removed." }
  } }
  if ($permission -notmatch "AllowTourRouteFromApiGateway") { Invoke-Change "Allow API Gateway to invoke the Auth API (AllowTourRouteFromApiGateway)" {
    aws lambda add-permission --region $Region --function-name $FunctionName --statement-id AllowTourRouteFromApiGateway --action lambda:InvokeFunction --principal apigateway.amazonaws.com --source-arn "arn:aws:execute-api:${Region}:$($identity.Account):${ApiId}/*/POST/tour/route" --output json | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Tour route API invoke permission failed." }
  } }
  if ($permission -notmatch "AllowVenueSearchFromApiGateway") { Invoke-Change "Allow API Gateway to invoke the Auth API (AllowVenueSearchFromApiGateway)" {
    aws lambda add-permission --region $Region --function-name $FunctionName --statement-id AllowVenueSearchFromApiGateway --action lambda:InvokeFunction --principal apigateway.amazonaws.com --source-arn "arn:aws:execute-api:${Region}:$($identity.Account):${ApiId}/*/POST/venues/search" --output json | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Venue search API invoke permission failed." }
  } }
  if ($permission -notmatch "AllowManualVenueFromApiGateway") { Invoke-Change "Allow API Gateway to invoke the Auth API (AllowManualVenueFromApiGateway)" {
    aws lambda add-permission --region $Region --function-name $FunctionName --statement-id AllowManualVenueFromApiGateway --action lambda:InvokeFunction --principal apigateway.amazonaws.com --source-arn "arn:aws:execute-api:${Region}:$($identity.Account):${ApiId}/*/POST/tour/manual-venue" --output json | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Manual venue API invoke permission failed." }
  } }
  if ($permission -notmatch "api-club-directory-contacts") { Invoke-Change "Allow API Gateway to invoke the Auth API (api-club-directory-contacts)" {
    aws lambda add-permission --region $Region --function-name $FunctionName --statement-id api-club-directory-contacts --action lambda:InvokeFunction --principal apigateway.amazonaws.com --source-arn "arn:aws:execute-api:${Region}:$($identity.Account):${ApiId}/*/*/club-directory/contacts" --output json | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Trusted contacts API invoke permission failed." }
  } }
  if ($permission -notmatch "AllowRecordStoresFromApiGateway") { Invoke-Change "Allow API Gateway to invoke the Auth API (AllowRecordStoresFromApiGateway)" {
    aws lambda add-permission --region $Region --function-name $FunctionName --statement-id AllowRecordStoresFromApiGateway --action lambda:InvokeFunction --principal apigateway.amazonaws.com --source-arn "arn:aws:execute-api:${Region}:$($identity.Account):${ApiId}/*/POST/record-stores/search" --output json | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Record store API invoke permission failed." }
  } }
  if ($permission -notmatch "AllowRecordStoreWorkspaceFromApiGateway") { Invoke-Change "Allow API Gateway to invoke the Auth API (AllowRecordStoreWorkspaceFromApiGateway)" {
    aws lambda add-permission --region $Region --function-name $FunctionName --statement-id AllowRecordStoreWorkspaceFromApiGateway --action lambda:InvokeFunction --principal apigateway.amazonaws.com --source-arn "arn:aws:execute-api:${Region}:$($identity.Account):${ApiId}/*/*/record-store-workspace" --output json | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Record-store workspace API invoke permission failed." }
  } }
  if ($permission -notmatch "AllowAlbumsFromApiGateway") { Invoke-Change "Allow API Gateway to invoke the Auth API (AllowAlbumsFromApiGateway)" {
    aws lambda add-permission --region $Region --function-name $FunctionName --statement-id AllowAlbumsFromApiGateway --action lambda:InvokeFunction --principal apigateway.amazonaws.com --source-arn "arn:aws:execute-api:${Region}:$($identity.Account):${ApiId}/*/*/albums*" --output json | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Albums API invoke permission failed." }
  } }
  if ($permission -notmatch "AllowEpkFromApiGateway") { Invoke-Change "Allow API Gateway to invoke the Auth API (AllowEpkFromApiGateway)" {
    aws lambda add-permission --region $Region --function-name $FunctionName --statement-id AllowEpkFromApiGateway --action lambda:InvokeFunction --principal apigateway.amazonaws.com --source-arn "arn:aws:execute-api:${Region}:$($identity.Account):${ApiId}/*/*/epk*" --output json | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "EPK API invoke permission failed." }
  } }
  if ($permission -notmatch "AllowTourPlansFromApiGateway") { Invoke-Change "Allow API Gateway to invoke the Auth API (AllowTourPlansFromApiGateway)" {
    aws lambda add-permission --region $Region --function-name $FunctionName --statement-id AllowTourPlansFromApiGateway --action lambda:InvokeFunction --principal apigateway.amazonaws.com --source-arn "arn:aws:execute-api:${Region}:$($identity.Account):${ApiId}/*/*/tours*" --output json | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Tour plans API invoke permission failed." }
  } }
  if ($permission -notmatch "AllowBookingPipelineFromApiGateway") { Invoke-Change "Allow API Gateway to invoke the Auth API (AllowBookingPipelineFromApiGateway)" {
    aws lambda add-permission --region $Region --function-name $FunctionName --statement-id AllowBookingPipelineFromApiGateway --action lambda:InvokeFunction --principal apigateway.amazonaws.com --source-arn "arn:aws:execute-api:${Region}:$($identity.Account):${ApiId}/*/*/booking-pipeline" --output json | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Booking pipeline API invoke permission failed." }
  } }
  if ($permission -notmatch "AllowReviewsFromApiGateway") { Invoke-Change "Allow API Gateway to invoke the Auth API (AllowReviewsFromApiGateway)" {
    aws lambda add-permission --region $Region --function-name $FunctionName --statement-id AllowReviewsFromApiGateway --action lambda:InvokeFunction --principal apigateway.amazonaws.com --source-arn "arn:aws:execute-api:${Region}:$($identity.Account):${ApiId}/*/*/review*" --output json | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Reviews API invoke permission failed." }
  } }
  if ($permission -notmatch "AllowTourManagerBillingFromApiGateway") { Invoke-Change "Allow API Gateway to invoke the Auth API (AllowTourManagerBillingFromApiGateway)" {
    aws lambda add-permission --region $Region --function-name $FunctionName --statement-id AllowTourManagerBillingFromApiGateway --action lambda:InvokeFunction --principal apigateway.amazonaws.com --source-arn "arn:aws:execute-api:${Region}:$($identity.Account):${ApiId}/*/*/tour-manager/*" --output json | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Tour Manager billing API invoke permission failed." }
  } }
  # Owner 2026-11-26 (two phones: "Live translation isn't available right now"): the /call-translate routes were created,
  # but none of the per-path permissions above lets API Gateway invoke this function for them, so API Gateway answered
  # 500 before the code ran (the same gap on /profile/ai, /shop/ai and /share/epk). Every route of this API integrates
  # with this one function, so one permission for the whole API replaces the need to remember a new one per route
  # family. test-auth-api-route-permissions.cjs fails when a route in the list above has no permission.
  if ($permission -notmatch "AllowAuthApiRoutesFromApiGateway") { Invoke-Change "Allow API Gateway to invoke the Auth API for every route of its own API (AllowAuthApiRoutesFromApiGateway)" {
    aws lambda add-permission --region $Region --function-name $FunctionName --statement-id AllowAuthApiRoutesFromApiGateway --action lambda:InvokeFunction --principal apigateway.amazonaws.com --source-arn "arn:aws:execute-api:${Region}:$($identity.Account):${ApiId}/*" --output json | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Auth API invoke permission for its own routes failed." }
  } }
  if ($DryRun) {
    $summary = "DRY RUN: a real run would make $($script:PlannedChanges.Count) change(s), listed above as PLAN. Nothing was changed."
    Write-Host $summary
    if ($env:GITHUB_STEP_SUMMARY) {
      $lines = @("### Auth API dry run", "", $summary, "") + @($script:PlannedChanges | ForEach-Object { "- $_" }) + @("")
      Add-Content -LiteralPath $env:GITHUB_STEP_SUMMARY -Value $lines
    }
  } else {
    Write-Host "DanzStak Auth API authorization safeguards deployed successfully."
  }
} finally {
  Remove-Item -LiteralPath $Bundle -Force -ErrorAction SilentlyContinue
  Remove-Item -LiteralPath $Policy -Force -ErrorAction SilentlyContinue
  Remove-Item -LiteralPath $Environment -Force -ErrorAction SilentlyContinue
  Remove-Item -LiteralPath $SesEventDestination -Force -ErrorAction SilentlyContinue
  Remove-Item -LiteralPath $AccessLogSettingsFile -Force -ErrorAction SilentlyContinue
  $resolvedStage = [IO.Path]::GetFullPath($Stage)
  $resolvedTemp = [IO.Path]::GetFullPath($TempRoot).TrimEnd([IO.Path]::DirectorySeparatorChar) + [IO.Path]::DirectorySeparatorChar
  if ($resolvedStage.StartsWith($resolvedTemp, [StringComparison]::OrdinalIgnoreCase)) {
    Remove-Item -LiteralPath $resolvedStage -Recurse -Force -ErrorAction SilentlyContinue
  }
}
