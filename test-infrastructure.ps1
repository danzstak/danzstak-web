$ErrorActionPreference = 'Stop'

$authApiPath = Join-Path $PSScriptRoot 'infrastructure\auth-api\index.mjs'
if (-not (Test-Path -LiteralPath $authApiPath)) { throw 'Version-controlled Auth API source is missing.' }
$authApi = Get-Content -LiteralPath $authApiPath -Raw -Encoding utf8
$authDeploy = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'aws-deploy-auth-api.ps1') -Raw -Encoding utf8
if ($authDeploy -notmatch 'package-lock\.json' -or $authDeploy -notmatch 'npm ci --omit=dev --ignore-scripts') { throw 'Auth API deployments must use the committed dependency lockfile.' }
foreach ($authenticationGate in @('aws sts get-caller-identity', 'AWS authentication is missing or expired', 'No production resources were changed')) {
  if (-not $authDeploy.Contains($authenticationGate)) { throw "Auth API deployment can mutate production before validating AWS authentication: $authenticationGate" }
}
$productionDeploy = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'aws-deploy-production.ps1') -Raw -Encoding utf8
foreach ($releaseStep in @('DANZSTAK-Engagement', 'aws-deploy-auth-api.ps1', '$EngagementTemplate', 'test-live-security.ps1')) {
  if (-not $productionDeploy.Contains($releaseStep)) { throw "Production workflow omits required backend release step: $releaseStep" }
}
foreach ($reelPersistence in @('reel: item.reel?.BOOL === true', 'const reel = mediaType === "video" && (!facebookImport || data.reel === true)', 'reel: { BOOL: true }')) {
  if (-not $authApi.Contains($reelPersistence)) { throw "Auth API does not persist uploaded-video Reel selection: $reelPersistence" }
}
foreach ($groupPersistence in @('async function listGroups(event)', 'async function createGroup(event)', 'async function deleteGroup(event)', 'data.communityStandards !== true', 'Only the Tribe founder can delete it', 'groupId: { S: id }, joinedAt: { S: createdAt }')) {
  if (-not $authApi.Contains($groupPersistence)) { throw "Auth API durable group control is missing: $groupPersistence" }
}
foreach ($groupAuthorizationControl in @('const defaultGroupIds = new Set(', 'async function groupExists(groupId)', 'Key: { userEmail: { S: `GROUP#${groupId}` }, groupId: { S: "META" } }', 'for (const groupId of sharedGroups) if (await groupExists(groupId)) return true')) {
  if (-not $authApi.Contains($groupAuthorizationControl)) { throw "Auth API accepts unverified group authorization: $groupAuthorizationControl" }
}
foreach ($profileVideoControl in @('async function getProfileVideo(event)', 'async function setProfileVideo(event)', 'profileVideoKey', 'Invalid profile video', 'DeleteObjectCommand', 'canViewProfileMedia')) {
  if (-not $authApi.Contains($profileVideoControl)) { throw "Auth API durable profile-video control is missing: $profileVideoControl" }
}
foreach ($legalControl in @('async function acceptLegalTerms(event)', 'async function startSignup(event)', 'type: { S: "legal_pending" }', 'sha256("legal-account:" + user.sub)', 'path === "/auth/legal-acceptance"')) {
  if (-not $authApi.Contains($legalControl)) { throw "Server-enforced signup consent is missing: $legalControl" }
}
foreach ($supportControl in @('async function createSupportTicket(event)', 'const supportTicketsTable', 'new SendEmailCommand({', 'A support request was already submitted recently', 'path === "/support-tickets"')) {
  if (-not $authApi.Contains($supportControl)) { throw "Support system safeguard is missing: $supportControl" }
}
$supportSetup = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'aws-configure-support-email.ps1') -Raw -Encoding utf8
foreach ($supportInfrastructureControl in @('TlsPolicy = "Require"', 'ScanEnabled = $true', 'BlockPublicAcls=true', 'PointInTimeRecoveryEnabled=true', 'POST /support-tickets', 'p=quarantine')) {
  if (-not $supportSetup.Contains($supportInfrastructureControl)) { throw "Support email infrastructure control is missing: $supportInfrastructureControl" }
}
foreach ($notificationHistoryControl in @('read: { BOOL: false }', 'unread: item.read?.BOOL !== true', 'new UpdateItemCommand({ TableName: engagementNotificationsTable')) {
  if (-not $authApi.Contains($notificationHistoryControl)) { throw "Persistent notification history is missing: $notificationHistoryControl" }
}
foreach ($editHistoryControl in @('function postEditHistory(item)', 'editHistory: postEditHistory(item)', 'editHistory.push({ content: found.Item.content?.S || "", editedAt:', 'JSON.stringify(editHistory.slice(-20))', 'editHistory: values[":editHistory"]')) {
  if (-not $authApi.Contains($editHistoryControl)) { throw "Durable bounded post edit history is missing: $editHistoryControl" }
}
foreach ($notificationReliabilityControl in @('ProjectionExpression: "mutedPosts"', 'mutedPosts?.SS?.includes(post.postId.S)', 'const items = await queryAll({ TableName: engagementNotificationsTable', '.sort((a, b) => b.createdAt.localeCompare(a.createdAt))', '.slice(0, 100)')) {
  if (-not $authApi.Contains($notificationReliabilityControl)) { throw "Notification reliability control is missing: $notificationReliabilityControl" }
}
if ($authApi.Contains('TableName: engagementNotificationsTable, KeyConditionExpression: "userEmail = :u", ExpressionAttributeValues: { ":u": { S: userEmail } }, Limit: 50')) { throw 'Engagement notifications still stop at an arbitrary first page' }
$engagementTemplate = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'infrastructure\engagement\template.yaml') -Raw -Encoding utf8
foreach ($groupRoute in @('GET /groups', 'POST /groups', 'DELETE /groups/{groupId}', 'PATCH /secure-posts/{postId}', 'DANZSTAK-GroupMembers')) {
  if (-not $engagementTemplate.Contains($groupRoute)) { throw "Engagement stack durable group route or permission is missing: $groupRoute" }
}
foreach ($profileVideoRoute in @('GET /profile-video', 'POST /profile-video', 'ProfileVideoInvokePermission')) {
  if (-not $engagementTemplate.Contains($profileVideoRoute)) { throw "Engagement stack profile-video route is missing: $profileVideoRoute" }
}
foreach ($legalRoute in @('POST /auth/legal-acceptance', 'LegalAcceptanceInvokePermission')) {
  if (-not $engagementTemplate.Contains($legalRoute)) { throw "Signup consent route is missing: $legalRoute" }
}
foreach ($required in @('BatchGetItemCommand', 'item.audience?.S === "public"', 'friendEmails.has(item.userEmail?.S)', 'data.originalContentCertified !== true', 'sha256(userEmail).slice(0, 24)', 'sha256(accountEmail).slice(0, 24)', 'Post media ownership could not be verified', 'function signedMediaUrl(', 'mediaUrl: item.mediaKey?.S ? signedMediaUrl', 'mediaUrl: signedMediaUrl(mediaKey, 3600)', '"strict-transport-security"', '"x-content-type-options"', '"x-frame-options"', 'user: userId && email ? { email } : undefined', 'async function getEngagement(event)', 'async function setReaction(event)', 'async function addComment(event)', 'async function deleteComment(event)', 'async function updateSecurePost(event)', 'commentPolicy === "off"', 'commentPolicy === "friends"', 'async function getEngagementNotifications(event)', 'async function clearEngagementNotifications(event)', 'reactions.map', 'comments.map', 'notificationCleanupTasks', 'rememberNotification(parentEmail, `reply#${comment.commentId.S}`)', 'rememberNotification(taggedEmail, `tag#${recordId}#${taggedId}`)', 'const storiesTable = "DANZSTAK-Stories"', 'linkedStories.map')) {
  if (-not $authApi.Contains($required)) { throw "Auth API post authorization safeguard is missing: $required" }
}
$callTemplate = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'infrastructure\call-signaling\template.yaml') -Raw -Encoding utf8
foreach ($storyCleanupControl in @('Id: ExpireDedicatedStoryMedia', 'Prefix: stories/', 'NoncurrentVersionExpiration:', 'const purpose=body.purpose||''story''', 'storyUpload=new RegExp(`^stories/${prefix}/', 'body.dedicatedMedia!==true')) {
  if (-not $callTemplate.Contains($storyCleanupControl)) { throw "Stories: dedicated expired media cleanup is missing: $storyCleanupControl" }
}
foreach ($persistentReelControl in @("kind:{S:'reel'},content:{S:url.href},createdAt:{S:createdAt}}", "x.kind?.S==='reel'", "Math.floor(created/1000)+86400")) {
  if (-not $callTemplate.Contains($persistentReelControl)) { throw "Reels: saved external videos do not persist until owner deletion: $persistentReelControl" }
}
if ($callTemplate.Contains("kind:{S:'reel'},content:{S:url.href},createdAt:{S:createdAt},expiresAt:")) { throw 'Reels: external videos still receive an automatic expiration timestamp' }
foreach ($feedPaginationControl in @('async function scanAll(request, maximumItems = 5000)', 'page.LastEvaluatedKey', 'await scanAll({ TableName: postsTable', 'async function batchGetFriendships(viewerEmail, friendEmails)', 'offset += 100', 'result.UnprocessedKeys?.[friendsTable]?.Keys')) {
  if (-not $authApi.Contains($feedPaginationControl)) { throw "Feed pagination or complete friendship authorization is missing: $feedPaginationControl" }
}
foreach ($completeCleanupControl in @('async function queryAll(request, maximumItems = 5000)', 'members = await scanAll({ TableName: groupsTable', 'const memberships = await scanAll({', 'queryAll({ TableName: reactionsTable', 'queryAll({ TableName: commentsTable', 'linkedStories = await scanAll({', 'const items = await queryAll({ TableName: engagementNotificationsTable')) {
  if (-not $authApi.Contains($completeCleanupControl)) { throw "Engagement, profile authorization, or deletion cleanup stops at one DynamoDB page: $completeCleanupControl" }
}
foreach ($diyBookingControl in @('genre ? `${genre} music club` : "DIY punk metal rock music club"', 'function isBookableClub(place, genre = "")', 'function hasBookingContact(place)', 'const wrongScale =', 'const wrongFormat =', 'const eventNotRoom =', 'MaxResults: 50', 'slice(0, 24)', 'Filter: { BoundingBox:')) {
  if (-not $authApi.Contains($diyBookingControl)) { throw "Booking Agent DIY venue filter is missing: $diyBookingControl" }
}
$directionalMarketSearch = [regex]::Match($authApi, 'async function suggestDirectionalMarkets[\s\S]*?async function geocodeTourPlace').Value
foreach ($directionalControl in @('Filter: { Circle: { Center: bias, Radius: 60000 } }', '"live music club"', '"live music venue"', 'isBookableClub(place, genre)', 'left.distanceMiles ?? Number.MAX_SAFE_INTEGER')) {
  if (-not $directionalMarketSearch.Contains($directionalControl)) { throw "Booking Agent direction-constrained market search is missing: $directionalControl" }
}
if ($directionalMarketSearch.Contains('BiasPosition: bias')) {
  throw 'Booking Agent directional markets use a soft location bias and can jump hundreds of miles off course.'
}
foreach ($nonVenueFilter in @('table\s*dance', 'adult entertainment', 'studio', 'event consultant', 'walking tour', 'gospel\w*')) {
  if (-not $authApi.Contains($nonVenueFilter)) { throw "Booking Agent can still recommend a non-bookable venue type: $nonVenueFilter" }
}
foreach ($venueQualityControl in @('function venueDiscoveryAssessment(place, genre = "", venueType = "any")', 'hasBookingContact(place)', 'bookingSuitability: assessment.suitability', 'function deduplicateVenues(places)', 'const venuePool = deduplicateVenues(')) {
  if (-not $authApi.Contains($venueQualityControl)) { throw "Booking Agent venue quality safeguard is missing: $venueQualityControl" }
}
$directionalRouteCalculation = [regex]::Match($authApi, 'let points = directional[\s\S]*?const summary = route\?\.Routes').Value
foreach ($routeFallbackControl in @('while (points.length >= 3)', 'if (!directional) throw error', 'points.length === 3', 'points = [...points.slice(0, -2), points.at(-1)]')) {
  if (-not $directionalRouteCalculation.Contains($routeFallbackControl)) { throw "Booking Agent cannot shorten an impossible generated driving loop safely: $routeFallbackControl" }
}
if (-not $authApi.Contains('const items = await scanAll({ TableName: groupsTable, FilterExpression: "groupId = :meta"')) {
  throw 'The Groups directory still stops at the first DynamoDB scan page.'
}
foreach ($authoritativeDeleteControl in @('async function runCleanup(tasks, attempts = 3)', 'await Promise.allSettled(batch.map(task => task()))', 'const notificationCleanupPending = await runCleanup(notificationCleanupTasks)', 'const cleanupPending = await runCleanup(cleanupTasks)', 'const shareCleanupPending = await runCleanup(shareDeleteTasks)', 'const sourceCleanupPending = sourceDeleteTask ? await runCleanup([sourceDeleteTask]) : 0', 'deletedEverywhere: mode === "delete_everywhere"', 'removedShares: mode === "delete_everywhere"')) {
  if (-not $authApi.Contains($authoritativeDeleteControl)) { throw "Post deletion can reappear or abandon cleanup without retries: $authoritativeDeleteControl" }
}
$postDeletion = [regex]::Match($authApi, 'async function deleteSecurePost[\s\S]*?async function updateSecurePost').Value
foreach ($postDeleteControl in @('FilterExpression: "sharedPostId = :source"', '}, Number.MAX_SAFE_INTEGER);', 'placementRemoved = :yes', 'TableName: postsTable, Key: { postId: { S: recordId } }', 'ProjectionExpression: "postId, viewerKey"', 'const cleanupPending = await runCleanup(cleanupTasks)')) {
  if (-not $postDeletion.Contains($postDeleteControl)) { throw "Post deletion must preserve remove-here sources and remove every share through retryable cleanup: $postDeleteControl" }
}
foreach ($retiredCleanupLimit in @('TableName: groupsTable, FilterExpression: "groupId = :id", ExpressionAttributeValues: { ":id": { S: id } }, ProjectionExpression: "userEmail, groupId", Limit: 500', 'TableName: reactionsTable, KeyConditionExpression: "postId = :p", ExpressionAttributeValues: { ":p": { S: postId } }, Limit: 100')) {
  if ($authApi.Contains($retiredCleanupLimit)) { throw "A deletion or engagement path still uses a partial DynamoDB page: $retiredCleanupLimit" }
}
if ($authApi.Contains('new ScanCommand({ TableName: postsTable, Limit: 100')) {
  throw 'Feed still reads an arbitrary first 100 posts instead of paginating DynamoDB'
}
$authDeploy = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'aws-deploy-auth-api.ps1') -Raw -Encoding utf8
foreach ($mediaDeploymentControl in @('"s3:GetObject"', '$variables.MEDIA_BUCKET', 'describe-stack-resource', 'DeletePostStoryReferences')) {
  if (-not $authDeploy.Contains($mediaDeploymentControl)) { throw "Auth API protected-media deployment control is missing: $mediaDeploymentControl" }
}
# The Auth API's permissions are one managed policy (2026-11-20 deploy: the inline one hit the role's shared 10,240
# quota). Build it exactly as the deploy script does and keep it under the managed-policy limit of 6,144 characters
# (whitespace not counted), with room for a few more statements.
$policyStart = $authDeploy.IndexOf("  @{`n    Version = `"2012-10-17`"".Replace("`n", [Environment]::NewLine))
if ($policyStart -lt 0) { $policyStart = $authDeploy.IndexOf("  @{`r`n    Version = `"2012-10-17`"") }
$policyEnd = $authDeploy.IndexOf('| ConvertTo-Json -Depth 10 | Set-Content -LiteralPath $Policy', $policyStart)
if ($policyStart -lt 0 -or $policyEnd -lt 0) { throw 'Auth API access policy could not be found in the deploy script' }
$policyBuilder = [scriptblock]::Create('$identity = @{ Account = "000000000000" }; $SessionDevicesTable = "DANZSTAK-SessionDevices"; $MarketplaceTable = "DANZSTAK-Marketplace"; $PhoneVerificationTable = "DANZSTAK-PhoneVerifications"; $PhoneVerificationSecret = "danzstak/phone-verification-secret"; $PhoneNotifyConfigurationId = "notify-0"; ' + $authDeploy.Substring($policyStart, $policyEnd - $policyStart) + ' | ConvertTo-Json -Depth 10 -Compress')
$policyChars = ((& $policyBuilder) -replace '\s', '').Length
if ($policyChars -gt 5800) { throw "Auth API access policy is $policyChars characters; a managed policy allows 6,144. Split it before it fails in deploy." }
$nodeAuthCheck = & node --check $authApiPath 2>&1
if ($LASTEXITCODE -ne 0) { throw "Auth API JavaScript syntax failed: $nodeAuthCheck" }

$engagementTemplatePath = Join-Path $PSScriptRoot 'infrastructure\engagement\template.yaml'
if (-not (Test-Path -LiteralPath $engagementTemplatePath)) { throw 'Engagement infrastructure template is missing.' }
$engagementTemplate = Get-Content -LiteralPath $engagementTemplatePath -Raw -Encoding utf8
foreach ($required in @('DANZSTAK-Reactions', 'DANZSTAK-Comments', 'DANZSTAK-EngagementNotifications', 'GET /engagement', 'POST /reactions', 'POST /comments', 'DELETE /comments/{commentId}', 'GET /engagement-notifications', 'POST /engagement-notifications/read', 'DeletionPolicy: Retain', 'dynamodb:UpdateItem')) {
  if (-not $engagementTemplate.Contains($required)) { throw "Engagement infrastructure is missing: $required" }
}
if ($engagementTemplate -notmatch 'Action: \[dynamodb:GetItem, dynamodb:PutItem, dynamodb:DeleteItem, dynamodb:Query\]\s+Resource: !GetAtt PostViewsTable\.Arn') {
  throw 'Post-view storage lacks the Get/Put permissions for counting or the Query/Delete permissions required for creator post deletion.'
}

$publisherPath = Join-Path $PSScriptRoot 'aws-publish-site.ps1'
if (-not (Test-Path -LiteralPath $publisherPath)) { throw 'Static site publisher is missing.' }
$publisher = Get-Content -LiteralPath $publisherPath -Raw -Encoding utf8
foreach ($required in @('aws cloudfront list-distributions', 'aws s3api head-bucket', 'aws s3 sync', '--delete', 'aws cloudfront create-invalidation', 'aws cloudfront wait invalidation-completed', 'live service worker does not match')) {
  if (-not $publisher.Contains($required)) { throw "Static publisher is missing: $required" }
}

$templatePath = Join-Path $PSScriptRoot 'infrastructure\call-signaling\template.yaml'
$template = Get-Content -LiteralPath $templatePath -Raw -Encoding utf8
foreach ($messageReactionControl in @('DanzStak-MessageReactions', 'MESSAGE_REACTIONS_TABLE', 'async function reactMessage(body,user)', "body.action==='reaction'", 'reactionCounts:byMessage')) {
  if (-not $template.Contains($messageReactionControl)) { throw "Persistent message reactions are missing: $messageReactionControl" }
}
$stableLogicalIds = @('SignalRoute:', 'InboxRoute:', 'AckRoute:', 'PresenceRoute:', 'DirectoryRoute:', 'GetPresenceSettingRoute:', 'SetPresenceSettingRoute:', 'GetPostSettingsRoute:', 'SetPostSettingsRoute:', 'FriendRequestRoute:', 'FriendRespondRoute:', 'GetFriendsRoute:', 'GetProfileRoute:', 'UpdateProfileRoute:', 'NotificationsRoute:', 'SendMessageRoute:', 'GetMessagesRoute:', 'DeleteMessagesRoute:', 'GetConversationsRoute:', 'GroupMembershipRoute:', 'CreateStoryRoute:', 'GetStoriesRoute:', 'DeleteStoryRoute:', 'GetNewsRoute:', 'SettingsInvokePermission:', 'FriendInvokePermission:', 'GetFriendsInvokePermission:', 'DeleteStoryInvokePermission:')
foreach ($logicalId in $stableLogicalIds) {
  if (-not $template.Contains("  $logicalId")) { throw "Deployed CloudFormation logical ID changed and would replace a live route: $logicalId" }
}
if (-not $template.Contains("/*/DELETE/stories/*'")) {
  throw 'Story deletion route is missing its path-specific Lambda invoke permission.'
}

if (-not $template.Contains('expiresAt:{N:String(now()+120)}')) {
  throw 'Online presence must expire shortly after its 30-second browser heartbeat stops'
}
if ($template.Contains('expiresAt:{N:String(now()+7200)}')) {
  throw 'Online presence is incorrectly coupled to the two-hour signed-in activity window'
}
foreach ($scheduledStoryCleanup in @('DANZSTAK-Expired-Story-Cleanup', 'Type: AWS::Events::Rule', 'ScheduleExpression: rate(15 minutes)', 'Principal: events.amazonaws.com', "item.kind?.S==='reel'", "mediaKey.startsWith('stories/')", "if(!mediaRemoved)return false", "return {expired:expired.length,cleaned,pending:expired.length-cleaned}", 'Resource: !Sub ''${MediaBucket.Arn}/stories/*''')) {
  if (-not $template.Contains($scheduledStoryCleanup)) { throw "Stories: scheduled database/media cleanup is incomplete: $scheduledStoryCleanup" }
}
foreach ($paginationControl in @('async function scanAll(input,maximumItems=5000)', 'async function queryAll(input,maximumItems=5000)', 'page.LastEvaluatedKey', 'scanAll({TableName:process.env.PRESENCE_TABLE', 'queryAll({TableName:process.env.FRIENDS_TABLE', 'scanAll({TableName:process.env.STORIES_TABLE', 'async function groupIds(email){const items=await queryAll')) {
  if (-not $template.Contains($paginationControl)) { throw "Stories, presence, or contact pagination is incomplete: $paginationControl" }
}
if (-not $template.Contains("scanAll({TableName:process.env.PRESENCE_TABLE,FilterExpression:'expiresAt > :n',ExpressionAttributeValues:{':n':{N:String(now())}},ConsistentRead:true})")) {
  throw 'Online directory presence reads can report a fresh heartbeat as offline.'
}
foreach ($socialListPagination in @('async function getFriends(user){const items=await queryAll', 'async function notifications(user){const [links,chats,plans]=await Promise.all([queryAll', 'async function getConversations(user){const items=await queryAll', 'async function mapLimit(items,limit,work)', 'const friends=await mapLimit(items,10', 'const conversations=await mapLimit(items.filter')) {
  if (-not $template.Contains($socialListPagination)) { throw "Friends, Notifications, or saved conversations can stop at one DynamoDB page: $socialListPagination" }
}
foreach ($savedChatControl in @('if(!allowed&&!state.Item?.preview?.S)return json(403', 'return json(200,{messages,nextCursor,canContact:allowed,typing:', 'canContact:allowed')) {
  if (-not $template.Contains($savedChatControl)) { throw "Saved chat history or current contact authorization is incomplete: $savedChatControl" }
}
if (-not $template.Contains("hiddenBefore = :deleted, unread = :zero") -or -not $template.Contains("':zero':{N:'0'}")) {
  throw 'Deleting a conversation does not clear its unread notification state'
}
foreach ($retiredLimit in @('TableName:process.env.PRESENCE_TABLE,FilterExpression:''expiresAt > :n'',ExpressionAttributeValues:{'':n'':{N:String(now())}},Limit:100', 'TableName:process.env.STORIES_TABLE,FilterExpression:''expiresAt > :n'',ExpressionAttributeValues:{'':n'':{N:String(now())}},Limit:100', 'TableName:process.env.GROUPS_TABLE,Limit:250')) {
  if ($template.Contains($retiredLimit)) { throw "A growing social directory still uses a single DynamoDB page: $retiredLimit" }
}
foreach ($logoutPresenceBehavior in @('const presenceTable = "DANZSTAK-Presence"', 'const userId = await getAuthenticatedUser(event);', 'TableName: presenceTable', 'Presence cleanup failed during logout')) {
  if (-not $authApi.Contains($logoutPresenceBehavior)) { throw "Logout does not authoritatively clear presence: $logoutPresenceBehavior" }
}
if (-not $engagementTemplate.Contains('Resource: !Sub ''arn:aws:dynamodb:us-west-1:${AWS::AccountId}:table/DANZSTAK-Presence''')) { throw 'Auth API lacks permission to clear presence during logout' }
if (-not $engagementTemplate.Contains('Resource: !Sub ''arn:aws:dynamodb:us-west-1:${AWS::AccountId}:table/DanzStak-UserSettings''')) { throw 'Auth API lacks permission to enforce muted post notifications' }
foreach ($sessionDeviceControl in @('SessionDevicesTable:', 'TableName: DANZSTAK-SessionDevices', 'PointInTimeRecoveryEnabled: true', 'TimeToLiveSpecification: {AttributeName: expiresAt, Enabled: true}', "RouteKey: 'GET /auth/sessions'", "RouteKey: 'DELETE /auth/sessions/{deviceId}'", "RouteKey: 'POST /auth/sessions/revoke-others'", "RouteKey: 'GET /auth/reauth'")) {
  if (-not $engagementTemplate.Contains($sessionDeviceControl)) { throw "Account session-device infrastructure is missing: $sessionDeviceControl" }
}
foreach ($sessionDeployControl in @('SESSION_DEVICES_TABLE', 'AccountSessionDevices', 'GET /auth/sessions', 'DELETE /auth/sessions/{deviceId}', 'POST /auth/sessions/revoke-others', 'GET /auth/reauth')) {
  if (-not $authDeploy.Contains($sessionDeployControl)) { throw "Auth API session-device deployment is missing: $sessionDeployControl" }
}
if (-not $template.Contains("body.action==='view'&&mediaKey.startsWith")) {
  throw 'Raw media URL access is not restricted to the authenticated owner.'
}
foreach ($storyAudienceControl in @("audience=['public','friends','private'].includes(body.audience)", "x.audience?.S==='friends'&&friends.has(x.userEmail.S)")) {
  if (-not $template.Contains($storyAudienceControl)) { throw "Story audience enforcement is missing: $storyAudienceControl" }
}
$storyListing = [regex]::Match($template, 'async function getStories[\s\S]*?async function deleteStory').Value
if ($storyListing.IndexOf("DeleteObjectCommand({Bucket:process.env.MEDIA_BUCKET,Key:key}") -lt 0 -or
    $storyListing.IndexOf('DeleteItemCommand({TableName:process.env.STORIES_TABLE') -lt $storyListing.IndexOf("DeleteObjectCommand({Bucket:process.env.MEDIA_BUCKET,Key:key}") -or
    -not $storyListing.Contains('if(!removed)return')) {
  throw 'Expired Story cleanup must preserve its retry record until dedicated media is removed.'
}
$storyDeletion = [regex]::Match($template, 'async function deleteStory[\s\S]*?async function refreshSession').Value
if ($storyDeletion.IndexOf('new DeleteObjectCommand({Bucket:process.env.MEDIA_BUCKET,Key:mediaKey}') -lt 0 -or
    $storyDeletion.IndexOf('new DeleteItemCommand({TableName:process.env.STORIES_TABLE') -lt $storyDeletion.IndexOf('new DeleteObjectCommand({Bucket:process.env.MEDIA_BUCKET,Key:mediaKey}') -or
    -not $storyDeletion.Contains("if(!removed)return json(503,{error:'Story media could not be removed yet. Try again.',deleted:false})") -or
    -not $storyDeletion.Contains("ConditionExpression:'userEmail = :owner'")) {
  throw 'Story deletion must preserve its creator-owned retry record until dedicated media is removed.'
}
foreach ($accountPreferenceControl in @('darkMode = :d', 'reduceMotion = :r', 'dataSaver = :s', '.includes(body.language)')) {
  if (-not $template.Contains($accountPreferenceControl)) { throw "Account settings persistence is missing: $accountPreferenceControl" }
}
foreach ($activityPushControl in @(
  'DANZSTAK-ActivityPushOutbox',
  'StreamViewType: NEW_AND_OLD_IMAGES',
  'FunctionResponseTypes: [ReportBatchItemFailures]',
  'item?.status?.S!==''pending''',
  'userSettings.activityAlerts?.BOOL===false',
  'userSettings.mutedPosts?.SS?.includes(postId)',
  'noticeMatches=notice?.postId?.S===postId&&notice?.actorEmail?.S===actorEmail',
  'activityPostVisible(post.Item,recipientEmail)',
  'groupExists(post.groupId.S)',
  'blocked=relations.some(result=>blockedStatus(result.Item?.status?.S))',
  'deliveredEndpointHashes',
  'tag:`activity-${eventId}`',
  'title:''New DanzStak activity''',
  'body:''Open DanzStak to see activity on your post.''',
  'if(Array.isArray(event.Records)&&event.Records.some(record=>record.eventSource===''aws:dynamodb''))return activityPushBatch(event)'
)) {
  if (-not $template.Contains($activityPushControl)) { throw "Durable privacy-safe activity push control is missing: $activityPushControl" }
}
# Owner 23 Dec 2026 ("notifications should push to users"): on for every phone whose owner allowed notifications, until switched off.
if (-not $template.Contains("activityAlerts:item.activityAlerts?.BOOL!==false")) {
  throw 'Phone alerts are on unless the member switched them off, and the setting must say so.'
}
foreach ($outboxWriteControl in @(
  'const activityPushOutboxTable = process.env.ACTIVITY_PUSH_OUTBOX_TABLE || ""',
  'new TransactWriteItemsCommand({ TransactItems:',
  'TableName: activityPushOutboxTable',
  'status: { S: "pending" }',
  'if (!savedNotification.Item) throw error',
  'if (!savedOutbox.Item)'
)) {
  if (-not $authApi.Contains($outboxWriteControl)) { throw "Activity notification and push outbox are not persisted atomically or repaired safely: $outboxWriteControl" }
}
foreach ($removedActivityControl in @('commentsById.get(comment.parentCommentId?.S)', 'rememberNotification(parentEmail, `reply#${commentId}`)', 'eventId: { S: notificationId }')) {
  if (-not $authApi.Contains($removedActivityControl)) { throw "Removed activity can leave a stale notification eligible for push: $removedActivityControl" }
}
$feedEnhancements = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'assets\feed-enhancements.js') -Raw -Encoding utf8
foreach ($activityPreferenceControl in @('activityAlertsCheckbox.checked = true', 'data.activityAlerts !== false', 'activityAlerts: activityAlertsCheckbox.checked', 'Posts, orders, tickets and gifts')) {
  if (-not $feedEnhancements.Contains($activityPreferenceControl)) { throw "Activity phone-alert consent control is missing: $activityPreferenceControl" }
}
foreach ($copyrightControl in @('body.rightsCertified!==true', 'body.originalContentCertified!==true')) {
  if (-not $template.Contains($copyrightControl)) { throw "Story/Reel copyright attestation enforcement is missing: $copyrightControl" }
}
$templateBytes = [Text.Encoding]::UTF8.GetByteCount($template)
if ($templateBytes -gt 1048576) {
  throw "CloudFormation template is $templateBytes bytes; S3-backed CloudFormation templates accept at most 1 MB."
}
$productionDeploy = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'aws-deploy-production.ps1') -Raw -Encoding utf8
foreach ($s3TemplateControl in @('describe-stack-resource', 'aws s3 cp $Template', 'aws s3 presign', '--template-url $templateUrl', '--s3-bucket $artifactBucket')) {
  if (-not $productionDeploy.Contains($s3TemplateControl)) { throw "Large-template deployment support is missing: $s3TemplateControl" }
}

$lines = Get-Content -LiteralPath $templatePath -Encoding utf8
$zipLine = $lines | Select-String '^        ZipFile: \|$' | Select-Object -First 1
if (-not $zipLine) { throw 'Embedded Lambda ZipFile block was not found.' }

$codeLines = [System.Collections.Generic.List[string]]::new()
for ($index = $zipLine.LineNumber; $index -lt $lines.Count; $index++) {
  $line = $lines[$index]
  if ($line -notmatch '^          ') { break }
  $codeLines.Add($line.Substring(10))
}
if ($codeLines.Count -eq 0) { throw 'Embedded Lambda ZipFile block is empty.' }

$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) { throw 'Node.js is required for the embedded Lambda syntax check.' }
$codeLines -join "`n" | & $node.Source --check -
if ($LASTEXITCODE -ne 0) { throw 'Embedded Lambda JavaScript syntax check failed.' }

$requiredMessagingProtections = @(
  "hiddenBefore = :deleted",
  "hiddenMessages=new Set(state.Item?.hiddenMessages?.SS||[])",
  ".filter(x=>x.createdAt.S>hiddenBefore&&!hiddenMessages.has(x.messageId.S))",
  ".filter(x=>x.preview?.S)",
  "unreadPending:{BOOL:true}",
  "SET unreadCounted = :counted REMOVE unreadPending",
  "ConditionExpression:'unreadPending = :pending AND attribute_not_exists(unreadCounted)'"
)
foreach ($protection in $requiredMessagingProtections) {
  if (-not $template.Contains($protection)) {
    throw "Messaging privacy protection is missing: $protection"
  }
}

$requiredUnreadMessaging = @(
  "UpdateExpression:'ADD unread :one'",
  "await markUnreadOnce()",
  "conversationUpdate(user.email,recipient)",
  "conversationUpdate(recipient,user.email)",
  "event.queryStringParameters?.read==='1'",
  "unread:Number(x.unread?.N||0)",
  "type:'message'"
)
foreach ($protection in $requiredUnreadMessaging) {
  if (-not $template.Contains($protection)) {
    throw "Unread-message behavior is missing: $protection"
  }
}

foreach ($messageHistoryControl in @(
  "event.queryStringParameters?.before",
  "Valid message cursor required",
  "ExclusiveStartKey:{conversationId:{S:id},messageId:{S:before}}",
  "nextCursor=page.LastEvaluatedKey",
  "return json(200,{messages,nextCursor,canContact:allowed,typing:"
)) {
  if (-not $template.Contains($messageHistoryControl)) {
    throw "Saved message history pagination is missing: $messageHistoryControl"
  }
}

$requiredReelProtections = @(
  "body.action==='reel'",
  "url.protocol!=='https:'",
  "x.kind?.S==='reel'",
  "isOwner:x.userEmail.S===user.email"
)
foreach ($protection in $requiredReelProtections) {
  if (-not $template.Contains($protection)) {
    throw "Reel persistence protection is missing: $protection"
  }
}

$requiredStoryDeletionProtections = @(
  "dedicated:{BOOL:true}",
  "const mediaKey=found.Item.mediaKey?.S",
  "mediaKey&&found.Item.dedicated?.BOOL",
  'new RegExp(`^(?:stories|users)/${prefix}/`).test(mediaKey)',
  "new DeleteObjectCommand({Bucket:process.env.MEDIA_BUCKET,Key:mediaKey})"
)
foreach ($protection in $requiredStoryDeletionProtections) {
  if (-not $template.Contains($protection)) {
    throw "Story media deletion protection is missing: $protection"
  }
}

$profileUpdate = [regex]::Match($template, 'async function updateProfileUnique[\s\S]*?async function sendMessage').Value
if (-not $profileUpdate.Contains('oldMedia.push(old)') -or
    -not $profileUpdate.Contains('profileMediaCleanup = :profileCleanup') -or
    -not $profileUpdate.Contains('profileMediaCleanupClaim') -or
    -not $profileUpdate.Contains('new HeadObjectCommand') -or
    -not $profileUpdate.Contains('await cleanupProfileMedia(user,pendingProfileMedia)') -or
    $profileUpdate.IndexOf('await cleanupProfileMedia(user,pendingProfileMedia)') -lt $profileUpdate.IndexOf('new TransactWriteItemsCommand')) {
  throw 'Profile media replacement must persist retryable cleanup work before deleting old S3 objects.'
}
$profileCleanup = [regex]::Match($template, 'async function cleanupProfileMedia[\s\S]*?async function updateProfileUnique').Value
foreach ($profileCleanupControl in @('for(let attempt=0;attempt<3;attempt++)', "Key.startsWith(prefix)", 'DELETE profileMediaCleanup :resolved', 'profileAvatarKey = :candidate OR profileCoverKey = :candidate OR profileVideoKey = :candidate')) {
  if (-not $profileCleanup.Contains($profileCleanupControl)) { throw "Profile media cleanup safeguard is missing: $profileCleanupControl" }
}

$requiredDataPermissions = @(
  'Action: [dynamodb:GetItem, dynamodb:PutItem, dynamodb:Query, dynamodb:Scan, dynamodb:DeleteItem]',
  'Action: [dynamodb:GetItem, dynamodb:PutItem, dynamodb:UpdateItem, dynamodb:Query, dynamodb:DeleteItem]',
  'Action: [dynamodb:GetItem, dynamodb:BatchGetItem, dynamodb:PutItem, dynamodb:Scan, dynamodb:UpdateItem]'
)
foreach ($permission in $requiredDataPermissions) {
  if (-not $template.Contains($permission)) {
    throw "Required DynamoDB permission is missing: $permission"
  }
}
foreach ($readTable in @('MessagesTable', 'ConversationsTable')) {
  if ($template -notmatch "Action: \[[^\r\n]*dynamodb:GetItem[^\r\n]*\]\s+Resource: !GetAtt $readTable\.Arn") {
    throw "Individual message or saved-history reads lack GetItem permission on $readTable"
  }
}

foreach ($pushCapability in @(
  'DANZSTAK-PushSubscriptions',
  'KeySpec: ECC_NIST_P256',
  'KeyUsage: SIGN_VERIFY',
  'kms:GetPublicKey, kms:Sign',
  'PUSH_SUBSCRIPTIONS_TABLE',
  "key==='GET /push/key'",
  "key==='POST /push/subscribe'",
  "key==='DELETE /push/subscribe'",
  "Content-Encoding':'aes128gcm",
  "signalType==='offer'&&['phone','video'].includes(mode)",
  "notifyCall(recipientEmail,user.email,user.userId,mode,callId).catch(error=>{console.error('Call push failed',error);return null;})",
  "notifyMessage(recipient,user.email,user.userId).catch(error=>console.error('Message push failed',error))",
  'const pushTranslations=',
  "localizedPush(preferences.language,'message',profile.name)"
)) {
  if (-not $template.Contains($pushCapability)) { throw "Background push capability is missing: $pushCapability" }
}
foreach ($pushFanout in @(
  "async function callPushTargets(recipientEmail,excludedDeviceId=''){const [items,devices]=await Promise.all([queryAll({TableName:process.env.PUSH_SUBSCRIPTIONS_TABLE",
  "async function notifyCall(recipientEmail,senderEmail,senderMemberId,mode,callId){const preferences=await pushPreferences(recipientEmail,'callAlerts');if(!preferences.enabled)return 0;const [targets,profile]=await Promise.all([callPushTargets(recipientEmail),publicProfile(senderEmail)]",
  "async function notifyCallResolved(recipientEmail,callId,answeredByDeviceId){const targets=await callPushTargets(recipientEmail,answeredByDeviceId)",
  "async function notifyMessage(recipientEmail,senderEmail,senderMemberId){const preferences=await pushPreferences(recipientEmail,'messageAlerts');if(!preferences.enabled)return;",
  "if(chat?.muted?.BOOL===true)return;const [items,profile]=await Promise.all([queryAll({TableName:process.env.PUSH_SUBSCRIPTIONS_TABLE",
  'async function notifyFriendRequest(recipientEmail,senderEmail){const preferences=await pushPreferences(recipientEmail),[items,profile]=await Promise.all([queryAll({TableName:process.env.PUSH_SUBSCRIPTIONS_TABLE'
)) {
  if (-not $template.Contains($pushFanout)) { throw "Push notifications do not reach every registered device: $pushFanout" }
}
if (-not $template.Contains("localizedPush(preferences.language,'message',profile.name)") -or $template.Contains('body:`${senderEmail}')) {
  throw 'Push notifications expose a contact email instead of the DanzStak profile name.'
}
if ($template.Contains("PUSH_SUBSCRIPTIONS_TABLE,KeyConditionExpression:'userEmail = :u',ExpressionAttributeValues:{':u':{S:recipientEmail}},Limit:10")) {
  throw 'Push notification delivery still stops after the first 10 registered devices.'
}
if ($template.Contains('url:`/messages.html?contact=${encodeURIComponent(senderEmail)}&answer=1`')) {
  throw 'Tapping the body of an incoming-call notification must not answer the call automatically.'
}
if (-not $template.Contains("FilterExpression:'expiresAt > :n'") -or -not $template.Contains("':n':{N:String(now())}")) {
  throw 'Call inbox can return expired signaling records before DynamoDB TTL cleanup.'
}
foreach ($callInboxControl in @('async function inbox(event,user){if(!(await authenticatedCallingDevice(event,user)))', 'ScanIndexForward:true,ConsistentRead:true},20)', 'return json(200,{events:items.filter')) {
  if (-not $template.Contains($callInboxControl)) { throw "Call inbox can lose live events behind expired TTL records: $callInboxControl" }
}
if ($template.Contains("FilterExpression:'expiresAt > :n',ExpressionAttributeValues:{':r':{S:user.email},':n':{N:String(now())}},Limit:20")) {
  throw 'Call inbox still applies DynamoDB Limit before filtering expired events.'
}
foreach ($orphanMediaControl in @("body.action==='discard'", 'postUpload=new RegExp', 'messageUpload=new RegExp', 'epkUpload=new RegExp', 'if(!storyUpload&&!postUpload&&!messageUpload&&!epkUpload)return json(403', "return json(200,{discarded:true})")) {
  if (-not $template.Contains($orphanMediaControl)) { throw "Failed uploads cannot be securely discarded: $orphanMediaControl" }
}

if (-not $template.Contains("if(body.action==='list'){")) {
  throw 'Cross-device group membership loading is missing.'
}
foreach ($groupAuthorizationControl in @(
  "const defaultGroupIds=new Set(",
  'async function groupExists(groupId)',
  "found.Item&&found.Item.deletionState?.S!=='pending'",
  'async function sharesValidGroup(a,b)',
  "ConditionExpression:'attribute_exists(userEmail) AND attribute_not_exists(deletionState)'",
  'sharedGroup=await sharesValidGroup(activeGroups,theirs)',
  "(states[email]==='friends'||sharedGroup?{email}:{})",
  '- !GetAtt GroupMembersTable.Arn',
  'Action: [dynamodb:GetItem, dynamodb:PutItem, dynamodb:Query, dynamodb:Scan, dynamodb:DeleteItem]'
)) {
  if (-not $template.Contains($groupAuthorizationControl)) { throw "Messaging/calling accepts unverified group authorization: $groupAuthorizationControl" }
}
if (-not $template.Contains("hiddenPosts?.SS||[]") -or -not $template.Contains("key.endsWith(' /settings/posts')")) {
  throw 'Cross-device archived/hidden post settings are missing.'
}
if (-not $template.Contains("pinned:'pinnedPosts',saved:'savedPosts',muted:'mutedPosts'") -or
    -not $template.Contains("ExpressionAttributeNames:{'#field':field}") -or
    -not $template.Contains("pinned:item.pinnedPosts?.SS||[]") -or
    -not $template.Contains("saved:item.savedPosts?.SS||[]") -or
    -not $template.Contains("muted:item.mutedPosts?.SS||[]")) {
  throw 'Cross-device pin, save, and notification post settings are missing.'
}

foreach ($friendSecurityControl in @(
  "Pending friend request not found",
  "mine.Item?.status?.S!=='incoming'",
  "theirs.Item?.status?.S!=='outgoing'",
  "alreadyFriends:true",
  "Respond to the incoming request",
  "notifyFriendRequest(target,user.email)",
  "url:'/feed.html#notifications'",
  "...links.map(x=>x.friendEmail.S)"
)) {
  if (-not $template.Contains($friendSecurityControl)) { throw "Friend requests lack secure durable notification behavior: $friendSecurityControl" }
}

foreach ($scriptName in @('aws-deploy-production.ps1', 'aws-configure-production.ps1', 'aws-harden-cloudfront.ps1')) {
  $scriptText = Get-Content -LiteralPath (Join-Path $PSScriptRoot $scriptName) -Raw -Encoding utf8
  if (-not $scriptText.Contains('$LASTEXITCODE -ne 0')) {
    throw "$scriptName does not stop after a failed AWS CLI command."
  }
}

$cloudFrontScript = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'aws-harden-cloudfront.ps1') -Raw -Encoding utf8
foreach ($requiredCacheControl in @(
  '$CachePolicyName = "DanzStak-Frequent-Revalidation"',
  'MaxTTL = 300',
  'MinTTL = 0',
  'create-invalidation --region $Region --distribution-id $distributionId --paths "/*"'
)) {
  if (-not $cloudFrontScript.Contains($requiredCacheControl)) {
    throw "CloudFront deployment is missing bounded cache control: $requiredCacheControl"
  }
}

$amplifyHeaders = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'customHttp.yml') -Raw -Encoding utf8
foreach ($requiredHeader in @(
  'Strict-Transport-Security',
  'X-Content-Type-Options',
  'X-Frame-Options',
  'Referrer-Policy',
  'Permissions-Policy'
)) {
  if (-not $amplifyHeaders.Contains($requiredHeader)) {
    throw "Amplify Hosting security header is missing: $requiredHeader"
  }
}
foreach ($framingPolicy in @("pattern: '/messages.html'", "value: 'SAMEORIGIN'", "pattern: '/feed.html'", "value: 'DENY'")) {
  if (-not $amplifyHeaders.Contains($framingPolicy)) { throw "Amplify route-specific framing policy is missing: $framingPolicy" }
}

$publishScript = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'aws-publish-site.ps1') -Raw -Encoding utf8
foreach ($requiredAmplifyCheck in @(
  'aws amplify list-apps',
  'aws amplify list-domain-associations',
  'aws amplify list-jobs',
  '$latest.commitId -eq $localCommit',
  '$latest.status -eq "SUCCEED"'
)) {
  if (-not $publishScript.Contains($requiredAmplifyCheck)) {
    throw "Amplify release verification is missing: $requiredAmplifyCheck"
  }
}
$amplifyRules = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'infrastructure\amplify-custom-rules.json') -Raw -Encoding utf8 | ConvertFrom-Json
$canonicalRule = $amplifyRules | Where-Object { $_.source -eq 'https://www.danzstak.com' }
if (-not $canonicalRule -or $canonicalRule.status -ne '301' -or $canonicalRule.target -ne 'https://danzstak.com') {
  throw 'Amplify Hosting is missing the permanent www-to-apex redirect rule'
}
$productionConfig = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'aws-configure-production.ps1') -Raw -Encoding utf8
if (-not $productionConfig.Contains('infrastructure\amplify-custom-rules.json') -or -not $productionConfig.Contains('aws amplify update-app')) {
  throw 'Production configuration does not apply the version-controlled Amplify redirect rules'
}
if (-not $publishScript.Contains('aws cloudfront list-distributions --region $Region')) {
  throw 'Static deployment depends on an ambient AWS default region'
}
if (-not $cloudFrontScript.Contains('aws cloudfront list-distributions --region $Region')) {
  throw 'CloudFront hardening depends on an ambient AWS default region'
}

Write-Host "Infrastructure checks passed ($templateBytes-byte template; embedded Lambda syntax valid; Auth API access policy $policyChars of 6,144 characters)."
