$ErrorActionPreference = 'Stop'

$root = $PSScriptRoot
$failures = [System.Collections.Generic.List[string]]::new()

function Add-Failure([string]$Message) {
  $failures.Add($Message)
}

$htmlFiles = Get-ChildItem -LiteralPath $root -Filter '*.html' -File
foreach ($file in $htmlFiles) {
  $html = Get-Content -LiteralPath $file.FullName -Raw -Encoding utf8

  foreach ($pagePolicy in @('Content-Security-Policy', '<meta name="referrer"', "base-uri 'none'", 'upgrade-insecure-requests')) {
    if (-not $html.Contains($pagePolicy)) { Add-Failure "$($file.Name): required browser security policy is missing: $pagePolicy" }
  }
  $requiredFrameAncestors = if ($file.Name -eq 'messages.html') { "frame-ancestors 'self'" } else { "frame-ancestors 'none'" }
  if (-not $html.Contains($requiredFrameAncestors)) { Add-Failure "$($file.Name): required framing policy is missing: $requiredFrameAncestors" }

  $ids = [regex]::Matches($html, '\bid\s*=\s*["'']([^"'']+)["'']', 'IgnoreCase') |
    ForEach-Object { $_.Groups[1].Value }
  $ids | Group-Object | Where-Object Count -gt 1 | ForEach-Object {
    Add-Failure "$($file.Name): duplicate id '$($_.Name)'"
  }

  $references = [regex]::Matches($html, '\b(?:href|src)\s*=\s*["'']([^"''#?]+)', 'IgnoreCase')
  foreach ($match in $references) {
    $reference = $match.Groups[1].Value
    if ($reference -match '^(?:https?:|data:|blob:|mailto:|tel:|javascript:|/)') { continue }
    $target = Join-Path $file.DirectoryName $reference
    if (-not (Test-Path -LiteralPath $target)) {
      Add-Failure "$($file.Name): missing local reference '$reference'"
    }
  }
}

$homeMarkup = Get-Content -LiteralPath (Join-Path $root 'index.html') -Raw -Encoding utf8
if (-not $homeMarkup.Contains('.hero-logo{display:block;width:min(520px,100%)')) {
  Add-Failure 'Homepage: hero logo can overflow its padded mobile container'
}
foreach ($appInstallControl in @('data-app-platform="android"', 'data-app-platform="apple"', 'Install for</small><strong>Android', 'Install DanzStak on iPhone or iPad', 'assets/app-downloads.js?v=')) {
  if (-not $homeMarkup.Contains($appInstallControl)) { Add-Failure "Homepage: branded app-install choice is missing: $appInstallControl" }
}
if (-not $homeMarkup.Contains('.app-downloads{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))')) {
  Add-Failure 'Homepage: Android and Apple install choices are not locked side by side'
}
$appDownloads = Get-Content -LiteralPath (Join-Path $root 'assets\app-downloads.js') -Raw -Encoding utf8
foreach ($appInstallBehavior in @('window.danzstakRequestInstall?.()', 'Add to Home Screen', 'updates automatically', 'installHelp.showModal()')) {
  if (-not $appDownloads.Contains($appInstallBehavior)) { Add-Failure "Homepage: app-install behavior is incomplete: $appInstallBehavior" }
}

$supportMarkup = Get-Content -LiteralPath (Join-Path $root 'support.html') -Raw -Encoding utf8
$supportClient = Get-Content -LiteralPath (Join-Path $root 'assets\support.js') -Raw -Encoding utf8
foreach ($supportControl in @('support@danzstak.com', 'Do not include passwords', 'id="supportForm"', 'maxlength="5000"')) {
  if (-not $supportMarkup.Contains($supportControl)) { Add-Failure "Support: secure member form is missing: $supportControl" }
}
foreach ($supportClientControl in @('credentials:"include"', 'https://api.danzstak.com/support-tickets', 'response.status===401')) {
  if (-not $supportClient.Contains($supportClientControl)) { Add-Failure "Support: authenticated request handling is missing: $supportClientControl" }
}

$bookingMarkup = Get-Content -LiteralPath (Join-Path $root 'booking.html') -Raw -Encoding utf8
$bookingClient = Get-Content -LiteralPath (Join-Path $root 'assets\booking-agent.js') -Raw -Encoding utf8
$bookingClientCompact = $bookingClient -replace '\s+', ''
foreach ($bookingControl in @('The Stage · Get on stage', 'Where do you want to play?', 'id="venueSearchMap"', 'Search where you want to play', 'id="searchVisibleVenueArea"', 'Search this area', 'Punk Couch Tour', 'Holiday Inn Tour', 'id="driverName"', 'No driver, no departure', 'public contacts for clubs', 'Find a show near home', 'id="performerType"', '<option value="dj">DJ</option>', 'id="musicGenre"', '<option>DJ / Electronic</option>')) {
  if (-not $bookingMarkup.Contains($bookingControl)) { Add-Failure "Booking Agent: required planning control is missing: $bookingControl" }
}
if ($bookingMarkup -notmatch 'assets/session-activity\.js\?v=\d+') {
  Add-Failure 'Booking Agent: signed-in users do not publish site-wide online presence'
}
foreach ($bookingClientControl in @('Send me out and bring me home', 'First show / leave home', 'Back home', 'route-map', 'My upcoming and past gigs', 'Upcoming gigs', 'Past gigs')) {
  if (-not $bookingClient.Contains($bookingClientControl)) { Add-Failure "Booking Agent: required home-loop control is missing: $bookingClientControl" }
}
foreach ($bookingAccessibilityControl in @('tourNameLabel.append(document.createTextNode("Tour name"),tourName)', 'savedPanel.setAttribute("aria-labelledby","savedToursTitle")', 'routeStatus.setAttribute("role","status")', 'saveStatus.setAttribute("role","status")')) {
  if (-not $bookingClientCompact.Contains(($bookingAccessibilityControl -replace '\s+', ''))) { Add-Failure "Booking Agent: accessible route or saved-tour feedback is missing: $bookingAccessibilityControl" }
}
foreach ($bookingInteraction in @('$("startCity").placeholder="City, region, country"', '$("endCity").disabled=local', '$("tourStops").disabled=local', '$("endCity").addEventListener("focus",useDestinationMode)', '$("tourStops").addEventListener("focus",useDestinationMode)', 'routeAction.textContent=local?"Find clubs near home":"Start route"')) {
  if (-not $bookingClientCompact.Contains(($bookingInteraction -replace '\s+', ''))) { Add-Failure "Booking Agent: interactive route control is missing: $bookingInteraction" }
}
if ($bookingClientCompact.Contains('$("startCity").value=""')) { Add-Failure 'Booking Agent: startup must not erase the saved Home city' }
if (-not $bookingClientCompact.Contains('routeOptions.append(modeLabel,routePicker,directionLabel,departLabel,returnLabel,)') -or -not $bookingClientCompact.Contains('routeFieldset.querySelector(".two").after(routeOptions)')) {
  Add-Failure 'Booking Agent: route controls do not follow the performer and genre choices'
}
if (-not $bookingMarkup.Contains('<option>DIY Punk</option>') -or -not $bookingClientCompact.Contains('actType=performerType.value')) {
  Add-Failure 'Booking Agent: performer type and music-style choices are not sent with route searches'
}
if (-not $bookingClientCompact.Contains('dj:"DJ/Electronic"') -or -not $bookingClientCompact.Contains('performerType.addEventListener("change"')) {
  Add-Failure 'Booking Agent: choosing DJ does not automatically select DJ / Electronic venue matching'
}
if (-not $bookingClientCompact.Contains('actType:performerType.value,genre:genreInput.value') -or -not $bookingClientCompact.Contains('performerType.value=tour.plan.actType') -or -not $bookingClientCompact.Contains('genreInput.value=tour.plan.genre')) {
  Add-Failure 'Booking Agent: saved tours do not preserve and restore performer type and genre'
}
if ($bookingClient.Contains('Enter the band, home city, and date.') -or -not $bookingClient.Contains('Enter the act, home city, and date.')) {
  Add-Failure 'Booking Agent: route guidance is not inclusive of DJs and other performer types'
}
if ($bookingClientCompact.Contains('$("endCity").disabled=local||directional') -or $bookingClientCompact.Contains('$("tourStops").disabled=local||directional')) {
  Add-Failure 'Booking Agent: turnaround city or tour stops are disabled in the default route mode'
}
if (-not (Get-Content -LiteralPath (Join-Path $root 'assets\booking-agent-driver.css') -Raw -Encoding utf8).Contains('@media(max-width:520px){.booking-lead{padding:16px 18px}')) {
  Add-Failure 'Booking Agent: narrow-phone hero and navigation sizing is missing'
}
$bookingDriverCss = Get-Content -LiteralPath (Join-Path $root 'assets\booking-agent-driver.css') -Raw -Encoding utf8
if (-not $bookingDriverCss.Contains('@media(max-width:680px){.primary-route{position:static}')) {
  Add-Failure 'Booking Agent: mobile route action can overlap form fields'
}
foreach ($tourEstimateControl in @('number("fuelPrice")', 'number("rentalRate")', 'Daily mileage is aggressive', 'navigator.geolocation.getCurrentPosition', 'window.print()')) {
  if (-not $bookingClient.Contains($tourEstimateControl)) { Add-Failure "Tour Manager: estimate or driver safeguard is missing: $tourEstimateControl" }
}

$feedPath = Join-Path $root 'feed.html'
$feed = Get-Content -LiteralPath $feedPath -Raw -Encoding utf8
if (-not $feed.Contains("frame-src 'self' https://www.youtube-nocookie.com")) {
  Add-Failure 'Messages: the feed CSP blocks the same-origin embedded chat drawer'
}
foreach ($uploadCleanupControl in @('async function discardUploadedMedia(mediaKey)', 'await discardUploadedMedia(uploadedStoryKey)', 'await discardUploadedMedia(uploadedPostKey)')) {
  if (-not $feed.Contains($uploadCleanupControl)) { Add-Failure "Media: failed publication leaves an orphaned upload: $uploadCleanupControl" }
}
foreach ($storyAccessibilityControl in @('open.className = "story-open"', 'open.setAttribute("aria-label", "Open Daily from "', 'open.addEventListener("click", () => openStoryViewer(story, { sequence: visibleStories }))')) {
  if (-not $feed.Contains($storyAccessibilityControl)) { Add-Failure "Stories: open and delete controls are not separately accessible: $storyAccessibilityControl" }
}
$feedEnhancementCss = Get-Content -LiteralPath (Join-Path $root 'assets\feed-enhancements.css') -Raw -Encoding utf8
foreach ($storyPreviewControl in @('storyCopy.className = "story-card-copy"', 'item.classList.add("story-video")', 'caption.textContent = storyDisplayCaption(story)')) {
  if (-not $feed.Contains($storyPreviewControl)) { Add-Failure "Stories: photo and video cards lack an identifiable preview: $storyPreviewControl" }
}
# Directive F15a (owner 2026-11-19): no play icon on Dailies tiles ("just click on the video and it plays"); a video with no
# poster frame shows the DanzStak gradient instead of a black box.
if ($feedEnhancementCss.Contains('.story.story-video::after{content:') -or -not $feedEnhancementCss.Contains('.story.story-video video{background:linear-gradient(')) {
  Add-Failure 'Stories: video tiles must show no play icon and keep the branded gradient when no poster frame is available'
}
if (-not $feed.Contains('JSON.stringify({ content, audience, mediaKey: storyTicket.mediaKey')) { Add-Failure 'Stories do not inherit the selected post audience' }
foreach ($copyrightSubmission in @('originalContentCertified: true')) {
  if (-not $feed.Contains($copyrightSubmission)) { Add-Failure "Posting flow omits copyright attestation: $copyrightSubmission" }
}
foreach ($preUploadCertification in @('if (!certification?.checked)', 'certification?.focus()')) {
  if (-not $feed.Contains($preUploadCertification)) { Add-Failure "Copyright: upload can begin before explicit certification: $preUploadCertification" }
}
foreach ($drawerAccessibility in @('aria-controls="messageDrawer"', 'aria-expanded="false"', 'drawer.setAttribute("role", "dialog")', 'event.key === "Escape"', 'launcher.setAttribute("aria-expanded", "true")')) {
  if (-not $feed.Contains($drawerAccessibility)) { Add-Failure "Messages: accessible drawer behavior is missing: $drawerAccessibility" }
}
$mediaOrigin = 'https://danzstak-call-signaling-mediabucket-abx9qfpinhje.s3.us-west-1.amazonaws.com'
foreach ($page in @('feed.html', 'profile.html', 'messages.html')) {
  $markup = Get-Content -LiteralPath (Join-Path $root $page) -Raw -Encoding utf8
  if (-not $markup.Contains($mediaOrigin)) { Add-Failure "${page}: signed AWS media origin is blocked by CSP" }
}
if ($feed -notmatch "connect-src[^;]+$([regex]::Escape($mediaOrigin))") { Add-Failure 'feed.html: signed S3 uploads are blocked by connect-src' }
# Audit A2 (owner 2026-11-19): Dailies come from posts. The own tile opens your Dailies (swipe through them, #605) or
# the post box, never a file picker.
foreach ($dailiesTileControl in @('aria-label="Post a photo or video to your Dailies"', 'if (ownDailies.length) { void openStoryViewer(ownDailies[0], { sequence: ownDailies }); return; }', 'ownDailies = allStories.filter(story => story.isOwner === true);')) {
  if (-not $feed.Contains($dailiesTileControl)) { Add-Failure "Dailies tile: viewer/composer behaviour is incomplete: $dailiesTileControl" }
}
if ($feed.Contains('createStoryInput')) { Add-Failure 'Dailies tile: still opens a separate photo picker' }
$feedEnhancements = Get-Content -LiteralPath (Join-Path $root 'assets\feed-enhancements.js') -Raw -Encoding utf8
$mediaVisibility = Get-Content -LiteralPath (Join-Path $root 'assets\media-visibility.js') -Raw -Encoding utf8
if ($feedEnhancements.Contains('Reel saved on this device until cloud sync is available.') -or
    -not $feedEnhancements.Contains('if (!response.ok || !result.reel) throw new Error')) {
  Add-Failure 'Reels: failed cloud publication is still presented as a saved Reel'
}
if (-not $feedEnhancements.Contains('rightsCertified: true')) { Add-Failure 'External Reel submissions omit rights attestation' }
$pushClient = Get-Content -LiteralPath (Join-Path $root 'assets\push-notifications.js') -Raw -Encoding utf8
foreach ($pushRenewalBehavior in @('async function renewExistingSubscription(', 'Notification.permission !== "granted"', 'registration.pushManager.getSubscription()', 'const SYNC_KEY = "danzstak_push_synced"', 'sessionStorage.getItem(SYNC_KEY)', 'await api("/push/subscribe"', 'setTimeout(renewExistingSubscription, 2000)', 'addEventListener("danzstak:call-device-ready"')) {
  if (-not $pushClient.Contains($pushRenewalBehavior)) { Add-Failure "Push alerts: an approved browser subscription can expire server-side without renewal: $pushRenewalBehavior" }
}
foreach ($notificationRecoveryBehavior in @('const notificationController = new AbortController()', 'setTimeout(() => notificationController.abort(), 10000)', 'signal: notificationController.signal', 'error.textContent = feedTranslate("Notifications could not be loaded.")', 'retry.addEventListener("click", () => renderWorkspace("Notifications"))', 'clearTimeout(notificationTimeout)')) {
  if (-not $feedEnhancements.Contains($notificationRecoveryBehavior)) { Add-Failure "Notifications workspace can remain stuck without recovery: $notificationRecoveryBehavior" }
}
$logoutJs = Get-Content -LiteralPath (Join-Path $root 'assets\logout.js') -Raw -Encoding utf8
$homeJs = Get-Content -LiteralPath (Join-Path $root 'assets\home.js') -Raw -Encoding utf8
foreach ($pushClientControl in @('registration.pushManager.subscribe', 'applicationServerKey', '"/push/key"', '"/push/subscribe"', 'window.danzstakEnablePush')) {
  if (-not $pushClient.Contains($pushClientControl)) { Add-Failure "Messages: background call subscription is missing: $pushClientControl" }
}
$sessionCleanupForPush = Get-Content -LiteralPath (Join-Path $root 'assets\session-cleanup.js') -Raw -Encoding utf8
foreach ($pushLogoutControl in @('window.danzstakDisablePush = async () =>', 'method: "DELETE"', 'await subscription.unsubscribe()', 'await window.danzstakDisablePush?.()', 'controller.abort()', 'Promise.race([', 'sessionStorage.removeItem("danzstak_push_synced")', 'sessionStorage.removeItem("danzstak_push_prompt_dismissed")')) {
  if (-not ($sessionCleanupForPush + $logoutJs + $homeJs).Contains($pushLogoutControl)) { Add-Failure "Logout: this device can remain subscribed to the previous account: $pushLogoutControl" }
}
foreach ($pushCleanupPage in @('index.html', 'feed.html', 'profile.html', 'messages.html')) {
  $pushCleanupMarkup = Get-Content -LiteralPath (Join-Path $root $pushCleanupPage) -Raw -Encoding utf8
  if (-not $pushCleanupMarkup.Contains('assets/session-cleanup.js?v=')) { Add-Failure "${pushCleanupPage}: account device cleanup is not loaded" }
}
$chatScript = Get-Content -LiteralPath (Join-Path $root 'assets\chat.js') -Raw -Encoding utf8
if (-not $chatScript.Contains('await window.danzstakEnablePush()')) { Add-Failure 'Messages: Enable ringing is disconnected from durable Web Push setup' }
$deviceSettings = Get-Content -LiteralPath (Join-Path $root 'assets\device-settings.js') -Raw -Encoding utf8
if (-not $deviceSettings.Contains('await window.danzstakEnablePush()')) { Add-Failure 'Settings: Call and message alerts is disconnected from durable Web Push setup' }
if ($feedEnhancements.Contains('settingRow("moon", "Dark mode"') -or $feedEnhancements.Contains('aria-label", "Use dark mode"')) { Add-Failure 'Settings: light-only DanzStak still exposes a dark-mode control' }
foreach ($safeSettingsLoad in @('button.textContent = "Loading Settings', 'button.dataset.mode = "retry"', 'Retry before changing privacy preferences.', 'if (!response.ok) throw new Error("Account settings could not be loaded.")')) {
  if (-not $feedEnhancements.Contains($safeSettingsLoad)) { Add-Failure "Settings: a failed preference load can overwrite account privacy: $safeSettingsLoad" }
}
$feedEnhancementCss = Get-Content -LiteralPath (Join-Path $root 'assets\feed-enhancements.css') -Raw -Encoding utf8
foreach ($displayPage in @('feed.html', 'profile.html', 'messages.html')) {
  $displayMarkup = Get-Content -LiteralPath (Join-Path $root $displayPage) -Raw -Encoding utf8
  if (-not $displayMarkup.Contains('assets/display-preferences.js?v=')) { Add-Failure "${displayPage}: saved display preferences are not restored before rendering" }
}
$displayPreferences = Get-Content -LiteralPath (Join-Path $root 'assets\display-preferences.js') -Raw -Encoding utf8
foreach ($preference in @('danzstak_reduce_motion', 'danzstak_language')) {
  if (-not $displayPreferences.Contains($preference)) { Add-Failure "Display preferences: shared bootstrap omits $preference" }
}
$profileStyles = Get-Content -LiteralPath (Join-Path $root 'assets\profile-editor.css') -Raw -Encoding utf8
$chatStylesForPreferences = Get-Content -LiteralPath (Join-Path $root 'assets\chat.css') -Raw -Encoding utf8
foreach ($styleSet in @($feedEnhancementCss, $profileStyles, $chatStylesForPreferences)) {
  if (-not $styleSet.Contains('.reduce-motion')) { Add-Failure 'Display preferences: a core page lacks reduced-motion coverage' }
}
if ($feedEnhancementCss -match '\.story-share-control input\{position:absolute') { Add-Failure 'Composer: checkbox placement still relies on an absolute offset' }
# Task 14-D: Events publishing moved to assets/events-page.js (flyer-first creator); the Mix post is still durable.
$eventsPage = Get-Content -LiteralPath (Join-Path $root 'assets\events-page.js') -Raw -Encoding utf8
if (-not $feedEnhancements.Contains('window.danzstakEvents.render(workspace')) { Add-Failure 'Events: the Events workspace no longer renders the events page' }
foreach ($eventBehavior in @('Who can see it', 'Publishing your night', '/secure-posts', 'Your night is live.', 'window.loadPosts')) {
  if (-not $eventsPage.Contains($eventBehavior)) { Add-Failure "Events: durable feed publishing is missing: $eventBehavior" }
}
if (-not $eventsPage.Contains('Your nights')) { Add-Failure 'Events: the promoter no longer sees their own nights' }
foreach ($eventListingBehavior in @('published-event-card', 'View in Your Mix', 'scrollIntoView')) {
  if (-not $feedEnhancements.Contains($eventListingBehavior)) { Add-Failure "Events: published-event listing is missing: $eventListingBehavior" }
}
foreach ($groupRolloutBehavior in @('Checking Tribe service', 'Create Tribe (updating)', 'createButton.disabled = false')) {
  if (-not $feedEnhancements.Contains($groupRolloutBehavior)) { Add-Failure "Groups: staged backend rollout behavior is missing: $groupRolloutBehavior" }
}
if ($feedEnhancements.Contains('Event saved locally:') -or $feedEnhancements.Contains('Draft saved privately in this browser')) {
  Add-Failure 'Navigation still exposes browser-only Messages or Events behavior'
}
foreach ($required in @('/engagement?postId=', '/reactions', '/comments', 'loadEngagement(post)', 'saveComment(post, event.target)', '/engagement-notifications/read')) {
  if (-not $feedEnhancements.Contains($required)) { Add-Failure "Durable feed engagement is missing: $required" }
}
# T0-A1 (owner 2026-11-18): every posted video goes into The Roll automatically; no opt-in checkbox.
foreach ($reelRequirement in @('reel: mediaType === "video", originalContentCertified: true', 'danzstak:posts-loaded')) {
  if (-not $feed.Contains($reelRequirement)) { Add-Failure "Uploaded-video Reels workflow is missing: $reelRequirement" }
}
foreach ($retiredOptIn in @('id="shareToReels"', 'id="shareToStory"')) {
  if ($feed.Contains($retiredOptIn)) { Add-Failure "Mix composer still asks to opt in to Dailies / The Roll: $retiredOptIn" }
}
foreach ($reelRequirement in @('post.reel === true', 'loadInternalReels', 'reel.internal')) {
  if (-not $feedEnhancements.Contains($reelRequirement)) { Add-Failure "Internal Reels rendering is missing: $reelRequirement" }
}
$chatScript = Get-Content -LiteralPath (Join-Path $root 'assets\chat.js') -Raw -Encoding utf8
$chatStyles = Get-Content -LiteralPath (Join-Path $root 'assets\chat.css') -Raw -Encoding utf8
$incomingCalls = Get-Content -LiteralPath (Join-Path $root 'assets\incoming-calls.js') -Raw -Encoding utf8
foreach ($incomingCallDeadline in @('const controller = new AbortController()', 'setTimeout(() => controller.abort(), 10000)', 'signal: controller.signal', 'finally { clearTimeout(timeout); }')) {
  if (-not $incomingCalls.Contains($incomingCallDeadline)) { Add-Failure "Calls: one stalled inbox request can freeze incoming-call polling: $incomingCallDeadline" }
}
if (-not $chatScript.Contains('if(await handleEvent(event))handled.push(event.eventId)') -or $chatScript.Contains('filter(event=>event.signalType!=="offer")')) {
  Add-Failure 'Calls: chat may acknowledge signals it did not handle'
}
if ($incomingCalls.Contains('const disposable =') -or -not $chatScript.Contains('embeddedMode=messageParams.get("embedded")==="1"')) {
  Add-Failure 'Calls: embedded chat and background watcher do not have distinct signal ownership'
}
foreach ($backgroundCallControl in @('window.openMessageDrawer(event.senderEmail, true, event.callId, await answerToken(event.callId))', 'answerCall = false', 'target.searchParams.set("answer", "1")', 'if(!embeddedMode||autoAnswer)poll()')) {
  if (-not ($incomingCalls + $feed + $chatScript).Contains($backgroundCallControl)) { Add-Failure "Calls: hidden message drawer can suppress or misroute incoming calls: $backgroundCallControl" }
}
foreach ($callBehavior in @('setCallMode(kind)', 'showCallConversation()', 'setCallMode("")')) {
  if (-not $chatScript.Contains($callBehavior)) { Add-Failure "Calls: missing call layout state behavior: $callBehavior" }
}
# F15k: the camera button stays in the call panel (disabled on voice calls), so the panel keeps its 2x3 grid; checked by
# browser-checks/sync-call-screen-ui.cjs.
foreach ($callLayout in @('body[data-call-mode="phone"] .video-grid', 'body[data-call-mode="video"] .video-grid', '.receiver-hangup[hidden]')) {
  if (-not $chatStyles.Contains($callLayout)) { Add-Failure "Calls: missing phone/video layout rule: $callLayout" }
}
foreach ($relationshipStatus in @('relationship=document.createElement("span")', 'relationship.className="connection-status"', 'relationship.setAttribute("role","status")')) {
  if (-not $chatScript.Contains($relationshipStatus)) { Add-Failure "Messages: friend and request states are not rendered as status text: $relationshipStatus" }
}
if ($chatScript.Contains('friend.textContent="Friends";friend.disabled=true') -or $chatScript.Contains('friend.textContent="Requested";friend.disabled=true')) {
  Add-Failure 'Messages: non-action relationship states are still exposed as disabled buttons'
}
foreach ($presenceAnnouncement in @('dot.setAttribute("aria-hidden","true")', 'availability.className="sr-only"', 'availability.textContent=t(user.online?"Online":"Offline")')) {
  if (-not $chatScript.Contains($presenceAnnouncement)) { Add-Failure "Messages: contact presence is not explicitly announced: $presenceAnnouncement" }
}
if (-not $feed.Contains('event.data?.type === "danzstak-call-mode"') -or -not $feed.Contains('.message-drawer.is-video-call')) {
  Add-Failure 'Calls: the message drawer does not expand exclusively for video calls'
}
if (-not $incomingCalls.Contains('answer.focus({ focusVisible: false })') -or -not $incomingCalls.Contains('event.key === "Escape"') -or -not $incomingCalls.Contains('previousFocus?.focus()')) {
  Add-Failure 'Calls: global incoming-call dialog does not manage keyboard focus'
}
$inlineScripts = [regex]::Matches(
  $feed,
  '<script(?![^>]+src=)[^>]*>([\s\S]*?)</script>',
  [System.Text.RegularExpressions.RegexOptions]::IgnoreCase
)
if ($inlineScripts.Count -ne 1) {
  Add-Failure "feed.html: expected one inline application script, found $($inlineScripts.Count)"
} else {
  $sha = [Security.Cryptography.SHA256]::Create()
  try {
    $canonicalInlineScript = $inlineScripts[0].Groups[1].Value -replace "`r`n?", "`n"
    $hash = [Convert]::ToBase64String(
      $sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($canonicalInlineScript))
    )
  } finally {
    $sha.Dispose()
  }
  if ($feed -notmatch [regex]::Escape("'sha256-$hash'")) {
    Add-Failure 'feed.html: CSP does not authorize the current inline application script hash'
  }
  if ($feed -match "script-src[^;]*'unsafe-inline'") {
    Add-Failure "feed.html: script-src still permits 'unsafe-inline'"
  }
}

$requiredStoryUploadSteps = @(
  'const storyTicketResponse = await fetchWithDeadline("https://api.danzstak.com/stories"',
  'const storyUploadResponse = await fetchWithDeadline(storyTicket.uploadUrl',
  'dedicatedMedia: true',
  'window.danzstakShowFeedback?.("Your post was saved, but the Daily could not be published.", { urgent: true })'
)
foreach ($step in $requiredStoryUploadSteps) {
  if (-not $feed.Contains($step)) {
    Add-Failure "feed.html: dedicated Story media upload step is missing: $step"
  }
}
foreach ($storyViewerBehavior in @('aria-labelledby", "storyViewerCaption"', 'media.muted = true', 'storyViewerPreviousFocus?.focus({ preventScroll: true })', 'viewer.querySelector(".story-viewer-close").focus()')) {
  if (-not $feed.Contains($storyViewerBehavior)) { Add-Failure "Stories: accessible autoplay viewer behavior is missing: $storyViewerBehavior" }
}
if ($feed -notmatch 'async\s+function\s+openStoryViewer\s*\(\s*story\s*(?:,|\))' -or
    -not $feed.Contains('setInterval(loadStories, 45 * 60 * 1000)') -or
    -not $feed.Contains('video.autoplay = false;') -or
    -not $feed.Contains('viewer.showModal();')) {
  Add-Failure 'Stories: media viewer, no-autoplay policy, or signed-URL refresh is incomplete'
}

$serviceWorker = Get-Content -LiteralPath (Join-Path $root 'service-worker.js') -Raw -Encoding utf8
if (-not $serviceWorker.Contains('/assets/display-preferences.js')) { Add-Failure 'PWA: shared display preferences are unavailable offline' }
if ($serviceWorker -notmatch 'const CACHE = "danzstak-shell-v\d+";' -or
    $serviceWorker -notmatch 'skipWaiting\(\)' -or
    $serviceWorker -notmatch 'clients\.claim\(\)') {
  Add-Failure 'service-worker.js: installed-app cache update activation is incomplete'
}
$installHandler = [regex]::Match($serviceWorker, 'self\.addEventListener\("install",[\s\S]*?\n\}\);').Value
if ($installHandler -match 'skipWaiting\(') { Add-Failure 'PWA: a background update can interrupt an active post or call without consent' }
foreach ($updateBehavior in @('cache.put(url.pathname, copy)', 'caches.match(url.pathname)', 'event.data?.type === "SKIP_WAITING"')) {
  if (-not $serviceWorker.Contains($updateBehavior)) { Add-Failure "PWA: safe update behavior is missing: $updateBehavior" }
}

$pwaJs = Get-Content -LiteralPath (Join-Path $root 'assets\pwa.js') -Raw -Encoding utf8
foreach ($offlineInstallAsset in @('/assets/app-downloads.js', '/assets/danzstak-share-apps-v3.png')) {
  if (-not $serviceWorker.Contains($offlineInstallAsset)) { Add-Failure "Offline app shell omits current install/share asset: $offlineInstallAsset" }
}
if ($serviceWorker.Contains('/assets/danzstak-share-fb-v2.jpg')) { Add-Failure 'Offline app shell still pins the retired social-share artwork' }
$serviceWorkerJs = Get-Content -LiteralPath (Join-Path $root 'service-worker.js') -Raw -Encoding utf8
foreach ($callNotificationBehavior in @('payload.type === "call"', 'action: "answer"', 'action: "decline"', 'event.action === "decline"', 'event.action === "dismiss"', 'event.action === "answer" && event.notification.data?.type === "call"', 'destinationUrl.searchParams.set("answer", "1")')) {
  if (-not $serviceWorkerJs.Contains($callNotificationBehavior)) { Add-Failure "PWA: call notification behavior is missing: $callNotificationBehavior" }
}
if (-not $serviceWorkerJs.Contains('candidate.pathname + candidate.search + candidate.hash')) { Add-Failure 'PWA: same-origin notification destinations lose their workspace route' }
if (-not $pwaJs.Contains('const installStateKey = "danzstak_app_installed"') -or
    -not $pwaJs.Contains('localStorage.setItem(installStateKey, "1")') -or
    -not $pwaJs.Contains('localStorage.removeItem(installStateKey)')) {
  Add-Failure 'PWA: completed installation is not remembered or cannot recover after uninstall'
}
foreach ($updatePromptBehavior in @('registration.waiting', 'registration.addEventListener("updatefound"', 'activateWaitingWorker(waitingWorker)')) {
  if (-not $pwaJs.Contains($updatePromptBehavior)) { Add-Failure "PWA: visible update lifecycle is missing: $updatePromptBehavior" }
}
foreach ($safeUpdateBehavior in @('function hasPendingUserWork()', 'window.danzstakSelectedMedia', 'document.body.dataset.callMode', '(?:feed|messages)\.html$', 'scheduleSafeUpdate(worker)', 'document.visibilityState !== "hidden"', 'quietUpdateArmed')) {
  if (-not $pwaJs.Contains($safeUpdateBehavior)) { Add-Failure "PWA: idle feed/message clients do not update safely: $safeUpdateBehavior" }
}
foreach ($updateDismissBehavior in @('let updateDismissTimer = null', 'updateButton.classList.add("app-update-button--leaving")', 'updateButton.hidden = true', '}, 15000)')) {
  if (-not $pwaJs.Contains($updateDismissBehavior)) { Add-Failure "PWA: update prompt can permanently cover page actions: $updateDismissBehavior" }
}

$sessionCleanupJs = Get-Content -LiteralPath (Join-Path $root 'assets\session-cleanup.js') -Raw -Encoding utf8
$directMessagesJs = Get-Content -LiteralPath (Join-Path $root 'assets\direct-messages.js') -Raw -Encoding utf8
if (-not $directMessagesJs.Contains('currentEmail = String(profile.email || profile.username || "").toLowerCase()')) {
  Add-Failure 'Messages: current account identity is not used to distinguish sent and received messages'
}
foreach ($messagePollingBehavior in @('distanceFromBottom', 'followNewest', 'document.hidden && !reset', 'visibilitychange')) {
  if (-not $directMessagesJs.Contains($messagePollingBehavior)) { Add-Failure "Messages: respectful live polling behavior is missing: $messagePollingBehavior" }
}
foreach ($messageHistoryBehavior in @('let nextMessageCursor = ""', 'function renderEarlierMessagesButton()', 'async function loadEarlierMessages()', '"&before=" + encodeURIComponent(cursor)', 'messageList.prepend(fragment)', 'messageTranslate("Load earlier messages")')) {
  if (-not $directMessagesJs.Contains($messageHistoryBehavior)) { Add-Failure "Messages: saved history cannot load beyond the newest page: $messageHistoryBehavior" }
}
foreach ($messageIdentityBehavior in @('let activeContactName = messageTranslate("Contact")', 'activeContactName = conversation.name || messageTranslate("Contact")', 'const actor = mine ? messageTranslate("You") : activeContactName;')) {
  if (-not $directMessagesJs.Contains($messageIdentityBehavior)) { Add-Failure "Messages: visible message metadata can expose contact email instead of the profile name: $messageIdentityBehavior" }
}
foreach ($chatPresenceBehavior in @('conversation-avatar-wrap', 'conversation.online === true', 'conversation-online-dot', 'aria-label", messageTranslate("Online")')) {
  if (-not ($directMessagesJs + $chatStyles).Contains($chatPresenceBehavior)) { Add-Failure "Messages: online friends lack a visible accessible presence marker: $chatPresenceBehavior" }
}
$messagesMarkupForPresence = Get-Content -LiteralPath (Join-Path $root 'messages.html') -Raw -Encoding utf8
foreach ($activeChatPresenceControl in @('id="conversationPresence"', 'function updateConversationPresence(conversation)', 'conversationPresence.hidden = !translatedPresence', 'conversationPresence.textContent = translatedPresence', 'updateConversationPresence(activeConversation)', 'conversationPresence.hidden = true', '.conversation-presence[hidden]{display:none}', '.conversation-presence.is-offline')) {
  if (-not ($messagesMarkupForPresence + $directMessagesJs + $chatStyles).Contains($activeChatPresenceControl)) { Add-Failure "Messages: active conversation does not accurately expose online presence: $activeChatPresenceControl" }
}
foreach ($activeChatActionLabel in @('function labelConversationHeaderActions(name = "")', '`${translated}: ${name}`', 'labelConversationHeaderActions(conversationName.textContent)', 'labelConversationHeaderActions()')) {
  if (-not $directMessagesJs.Contains($activeChatActionLabel)) { Add-Failure "Messages: active conversation controls do not identify or reset the selected contact: $activeChatActionLabel" }
}
foreach ($contactFailureBehavior in @('async function directFetch(', 'controller.abort()', 'function renderConversationLoadError()', 'messageTranslate("Contacts are temporarily unavailable")', 'retry.textContent = messageTranslate("Try loading messages again")')) {
  if (-not $directMessagesJs.Contains($contactFailureBehavior)) { Add-Failure "Messages: bounded contact loading behavior is missing: $contactFailureBehavior" }
}
foreach ($messageDeadlineBehavior in @('directFetch("/messages",', 'directFetch("/messages/delete?contact="', 'directFetch("/auth/session"', 'setTimeout(loadCurrentSession, 5000)', 'DanzStak is taking too long to respond. Try again.')) {
  if (-not $directMessagesJs.Contains($messageDeadlineBehavior)) { Add-Failure "Messages: a user action or session request can stall without recovery: $messageDeadlineBehavior" }
}
if ([regex]::Matches($directMessagesJs, 'fetch\(').Count -ne 1) { Add-Failure 'Messages: API requests must use the single deadline-protected directFetch wrapper' }
foreach ($onlineContactNavigation in @('name.href = "profile.html?member=" + encodeURIComponent(memberId)', 'action.addEventListener("click", () => openMessageDrawer(user.email))', 'user.friendStatus === "friends" || user.sharedGroup')) {
  if (-not $feed.Contains($onlineContactNavigation)) { Add-Failure "Online contacts: profile or embedded-message navigation is incomplete: $onlineContactNavigation" }
}
foreach ($messageDrawerFocusControl in @('let messageDrawerPreviousFocus = null', 'messageDrawerPreviousFocus = activeElement', '(messageDrawerPreviousFocus || launcher).focus()', 'messageDrawerPreviousFocus = null')) {
  if (-not $feed.Contains($messageDrawerFocusControl)) { Add-Failure "Messages: embedded drawer does not return focus to its opener: $messageDrawerFocusControl" }
}
if (-not ($feedEnhancements.Contains('presence.setAttribute("aria-hidden", "true")') -or $feedEnhancements.Contains('presenceDot.setAttribute("aria-hidden", "true")'))) {
  Add-Failure 'Friends: decorative presence dot duplicates the visible online status for assistive technology'
}
foreach ($friendsWorkspaceControl in @('list.setAttribute("aria-label", feedTranslate(tabDefinitions.find(([value]) => value === activeTab)?.[1] || "Friends"))', 'list.setAttribute("aria-busy", "true")', 'message.setAttribute("aria-label", `${feedTranslate("Message")}: ${displayName}`)', 'message.addEventListener("click", () => openMessageDrawer(person.email))')) {
  if (-not $feedEnhancements.Contains($friendsWorkspaceControl)) { Add-Failure "Friends: workspace loading or quick-message behavior is missing: $friendsWorkspaceControl" }
}
foreach ($friendsWorkspaceRecovery in @('const friendsController = new AbortController()', 'setTimeout(() => friendsController.abort(), 10000)', 'signal: friendsController.signal', 'Friends took too long to load.', 'retry.addEventListener("click", () => renderWorkspace("Friends"))', 'clearTimeout(friendsTimeout)')) {
  if (-not $feedEnhancements.Contains($friendsWorkspaceRecovery)) { Add-Failure "Friends: workspace can remain stuck in its loading state: $friendsWorkspaceRecovery" }
}
foreach ($workspaceStateControl in @('homeControl?.setAttribute("aria-pressed", "false")', 'control.matches("button")) control.setAttribute("aria-pressed", String(active))', 'home?.setAttribute("aria-pressed", "true")')) {
  if (-not $feedEnhancements.Contains($workspaceStateControl)) { Add-Failure "Navigation: top workspace control does not expose its selected state: $workspaceStateControl" }
}
if (-not $feed.Contains('filter(user => user.online === true)') -or -not $feed.Contains('No other connected users are active right now.')) {
  Add-Failure 'Online Users: the right panel can show offline contacts as online-directory results'
}
foreach ($onlineUsersAnnouncement in @('name.setAttribute("aria-label", displayName + ", online")', '"Message " + displayName', '"Accept friend request from " + displayName', '"Send friend request to " + displayName')) {
  if (-not $feed.Contains($onlineUsersAnnouncement)) { Add-Failure "Online Users: presence or relationship action lacks a contact-specific accessible name: $onlineUsersAnnouncement" }
}
if ($feed.Contains('state.setAttribute("aria-label", state.title)') -or -not $feed.Contains('state.setAttribute("aria-hidden", "true")')) {
  Add-Failure 'Friends: compact presence indicator duplicates the visible Online or Offline screen-reader announcement'
}
$sessionActivityJs = Get-Content -LiteralPath (Join-Path $root 'assets\session-activity.js') -Raw -Encoding utf8
$profileEditorJs = Get-Content -LiteralPath (Join-Path $root 'assets\profile-editor.js') -Raw -Encoding utf8
if ($feedEnhancements.Contains('presence.setAttribute("aria-label", status.textContent)') -or $feedEnhancements.Contains('presenceDot.setAttribute("aria-label", detail.textContent)') -or -not ($feedEnhancements.Contains('presence.setAttribute("aria-hidden", "true")') -or $feedEnhancements.Contains('presenceDot.setAttribute("aria-hidden", "true")'))) {
  Add-Failure 'Friends: workspace presence indicator duplicates the visible Online or Offline screen-reader announcement'
}
# UIKIT 4b: the profile draws no friends list of its own (the Friends screen does), so no presence dot to announce twice.
if ($profileEditorJs.Contains('status.setAttribute("aria-label", status.title)') -or $profileEditorJs.Contains('profile-friend-presence')) {
  Add-Failure 'Profiles: friend presence indicator duplicates the visible Online or Offline screen-reader announcement'
}
if (-not $profileEditorJs.Contains('purpose: "profile"') -or $profileEditorJs.Contains('await discardCloudMedia(')) {
  Add-Failure 'Profile media must use permanent uploads and retain files after ambiguous save failures'
}
$pushNotificationsJs = Get-Content -LiteralPath (Join-Path $root 'assets\push-notifications.js') -Raw -Encoding utf8
foreach ($pushPromptControl in @('Get all DanzStak alerts', 'setTimeout(showPermissionPrompt, 12000)', 'danzstak_push_prompt_dismissed', 'new URLSearchParams(location.search).get("embedded")')) {
  if (-not $pushNotificationsJs.Contains($pushPromptControl)) { Add-Failure "Push alerts: permission prompt behavior is missing: $pushPromptControl" }
}
foreach ($pushPromptPage in @('feed.html', 'profile.html', 'messages.html')) {
  $pushMarkup = Get-Content -LiteralPath (Join-Path $root $pushPromptPage) -Raw -Encoding utf8
  if (-not $pushMarkup.Contains('assets/push-notifications.js?v=')) { Add-Failure "${pushPromptPage}: background alert setup is not loaded" }
  if (-not $pushMarkup.Contains('assets/incoming-calls.css?v=')) { Add-Failure "${pushPromptPage}: background alert prompt styling is not loaded" }
}
$profileMarkup = Get-Content -LiteralPath (Join-Path $root 'profile.html') -Raw -Encoding utf8
foreach ($profileShell in @('background-color:var(--ds-canvas,#f6f6f4)', 'class="header-actions"', 'href="messages.html">Messages</a>', 'aria-label="Account navigation"')) {
  if (-not $profileMarkup.Contains($profileShell)) { Add-Failure "Profiles: familiar responsive navigation shell is missing: $profileShell" }
}
foreach ($notificationHistoryUi in @('notice.unread !== false', 'kit.place(list, rows)', 'notificationSourceCounts.engagement = 0')) {
  if (-not $feedEnhancements.Contains($notificationHistoryUi)) { Add-Failure "Notifications: read history behavior is missing: $notificationHistoryUi" }
}
foreach ($notificationAccessibility in @('list.setAttribute("aria-label", feedTranslate("Notifications"))', 'list.setAttribute("aria-live", "polite")', 'list.setAttribute("aria-busy", "true")', 'skeleton(list, feedTranslate("Loading notifications…"))', 'list.setAttribute("aria-busy", "false")')) {
  if (-not $feedEnhancements.Contains($notificationAccessibility)) { Add-Failure "Notifications: dynamic loading state is not accessible: $notificationAccessibility" }
}
foreach ($protectedProfileMedia in @('if (stored.mediaUrl)', 'stored.mediaKey && !viewingOtherProfile')) {
  if (-not $profileEditorJs.Contains($protectedProfileMedia)) { Add-Failure "Profiles: media authorization safeguard is missing: $protectedProfileMedia" }
}
foreach ($settingsBehavior in @('danzstak_reduce_motion', 'danzstak_data_saver', 'Sessions expire 30 days after sign-in', '"Account", logout', 'Settings saved to your DanzStak account.', 'darkMode: false', 'language: language.value')) {
  if (-not $feedEnhancements.Contains($settingsBehavior)) { Add-Failure "Settings: persistent control is missing: $settingsBehavior" }
}
foreach ($legalSettingsBehavior in @('"Legal and privacy"', 'privacyLink.href = "privacy.html"', 'termsLink.href = "terms.html"', 'legalLinks.append(privacyLink, termsLink, ownership)')) {
  if (-not $feedEnhancements.Contains($legalSettingsBehavior)) { Add-Failure "Settings: legal navigation is incomplete: $legalSettingsBehavior" }
}
foreach ($dataSaverBehavior in @('function applyDataSaver(enabled)', 'video.autoplay = false', 'load.textContent = "Load " + reel.platform + " video"', 'load.replaceWith(createFrame())')) {
  if (-not $feedEnhancements.Contains($dataSaverBehavior)) { Add-Failure "Settings: Data saver does not control active Story or Reel media: $dataSaverBehavior" }
}
$logoutJs = Get-Content -LiteralPath (Join-Path $root 'assets\logout.js') -Raw -Encoding utf8
if (-not $logoutJs.Contains('event.target.closest("[data-logout]")')) { Add-Failure 'Logout: dynamically rendered account controls are not handled' }
foreach ($profileVideoBehavior in @('/profile-video', 'uploadCloudMedia(file)', 'Remove Profile Video', 'action: "view"', 'revealProfileVideoControls()')) {
  if (-not $profileEditorJs.Contains($profileVideoBehavior)) { Add-Failure "Profiles: durable profile video behavior is missing: $profileVideoBehavior" }
}
$logoutJs = Get-Content -LiteralPath (Join-Path $root 'assets\logout.js') -Raw -Encoding utf8
$homeJs = Get-Content -LiteralPath (Join-Path $root 'assets\home.js') -Raw -Encoding utf8
foreach ($privateKey in @('danzstak_dev_sections', 'danzstak-post-preferences', 'danzstak-hidden-posts', 'danzstak_chat_read', 'danzstak_profile_draft', 'danzstak_profile_media', 'danzstak_last_activity')) {
  if (-not $sessionCleanupJs.Contains($privateKey)) { Add-Failure "Logout cleanup omits account-local data: $privateKey" }
}
if ($sessionActivityJs.Contains('logoutIfIdle') -or $sessionActivityJs.Contains('/auth/logout')) { Add-Failure 'Sessions: inactivity still signs users out' }
if (-not $sessionActivityJs.Contains('/auth/refresh')) { Add-Failure 'Sessions: persistent session refresh is missing' }
foreach ($profileFeature in @('loadProfilePosts(false)', 'loadProfilePosts(true)', 'showProfileFriendsLink()', 'profile-post-card')) {
  if (-not $profileEditorJs.Contains($profileFeature)) { Add-Failure "Profile tabs are not functional: $profileFeature" }
}
foreach ($accessibilityFeature in @('tabs.setAttribute("role", "tablist")', 'button.setAttribute("aria-selected"', 'ArrowLeft', 'ArrowRight')) {
  if (-not $profileEditorJs.Contains($accessibilityFeature)) { Add-Failure "Profile tab keyboard accessibility is missing: $accessibilityFeature" }
}
# UIKIT 4b: the friends list (with who is online) lives on the one Friends screen, which the profile's Friends tab opens.
$friendsScreenJs = Get-Content -LiteralPath (Join-Path $root 'assets\friends-screen.js') -Raw -Encoding utf8
foreach ($profilePresenceFeature in @(
  'api("/calls/directory").catch(() => null)',
  'if (live?.online) return t("Online now");',
  'subClass: presence.get(person.memberId)?.online ? "is-online" : ""'
)) {
  if (-not $friendsScreenJs.Contains($profilePresenceFeature)) {
    Add-Failure "Friends screen lacks resilient online status: $profilePresenceFeature"
  }
}

$profileJs = Get-Content -LiteralPath (Join-Path $root 'assets\profile.js') -Raw -Encoding utf8
if ($profileJs.Contains('profileEmail') -or
    -not $profileJs.Contains('avatar.classList.remove("has-photo")') -or
    -not $profileJs.Contains('cover.classList.remove("has-photo")') -or
    -not $profileEditorJs.Contains('if (!viewingOtherProfile) {') -or
    -not $profileEditorJs.Contains('target.closest(".detail").hidden = viewingOtherProfile && !text')) {
  Add-Failure 'Profiles: another member can inherit local profile media or expose their email'
}
if (-not $profileJs.Contains('feed.html?messageMember=') -or $profileJs.Contains('feed.html?message=')) {
  Add-Failure 'Profiles: Message navigation exposes a member email address in the browser URL'
}
foreach ($opaqueMessageHandoff in @('get("messageMember")', 'profiles?member=', 'openMessageDrawer(data.profile.email)')) {
  if (-not $feed.Contains($opaqueMessageHandoff)) { Add-Failure "Messages: opaque profile handoff is missing: $opaqueMessageHandoff" }
}
if (-not $feed.Contains('const authorProfileUrl = isOwner === true ? "profile.html" : validAuthorMember ? "profile.html?member=" + encodeURIComponent(authorMemberId) : "";') -or -not $feed.Contains('authorLabel.href = authorProfileUrl;')) {
  Add-Failure 'Profiles: an owner post routes the author back to a non-editable other-user profile'
}
foreach ($privateProfileLinkSource in @($feed, $feedEnhancements, $profileEditorJs, (Get-Content -LiteralPath (Join-Path $root 'assets\people-search.js') -Raw -Encoding utf8))) {
  if ($privateProfileLinkSource.Contains('profile.html?user=')) { Add-Failure 'Profiles: a public profile link exposes a member email address' }
}
if (-not $logoutJs.Contains('window.danzstakClearAccountData?.()') -or
    -not $homeJs.Contains('window.danzstakClearAccountData?.()')) {
  Add-Failure 'Logout does not clear account-local browser data on every page'
}

$chatCss = Get-Content -LiteralPath (Join-Path $root 'assets\chat.css') -Raw -Encoding utf8
$softUiCss = Get-Content -LiteralPath (Join-Path $root 'assets\soft-ui.css') -Raw -Encoding utf8
if (-not $chatCss.Contains('.embedded-messages .conversation-choices{display:none!important}')) {
  Add-Failure 'chat.css: embedded message drawer exposes the oversized conversation chooser'
}
if ($softUiCss -notmatch 'a:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible' -or
    $softUiCss -notmatch '@media\(prefers-reduced-motion:reduce\).*\*::before' ) {
  Add-Failure 'soft-ui.css: keyboard focus or reduced-motion accessibility support is incomplete'
}

$termsText = Get-Content -LiteralPath (Join-Path $root 'terms.html') -Raw -Encoding utf8
$privacyText = Get-Content -LiteralPath (Join-Path $root 'privacy.html') -Raw -Encoding utf8
if ($termsText -match 'invite codes|call codes' -or $privacyText -match 'invite codes|call codes') {
  Add-Failure 'Legal pages still describe the retired call-code workflow'
}
$homeJs = Get-Content -LiteralPath (Join-Path $root 'assets\home.js') -Raw -Encoding utf8
foreach ($legalSignupControl in @('/auth/legal-acceptance', 'termsAccepted: true', 'privacyAcknowledged: true', 'credentials: "include"')) {
  if (-not $homeJs.Contains($legalSignupControl)) { Add-Failure "Signup: legal acceptance is not saved server-side before Cognito signup: $legalSignupControl" }
}
if (-not $chatCss.Contains('.conversation-header[hidden]{display:none!important}')) {
  Add-Failure 'chat.css: hidden conversation header exposes call controls before selecting a contact'
}

$messagesHtml = Get-Content -LiteralPath (Join-Path $root 'messages.html') -Raw -Encoding utf8
$chatJs = Get-Content -LiteralPath (Join-Path $root 'assets\chat.js') -Raw -Encoding utf8
$incomingCallsJs = Get-Content -LiteralPath (Join-Path $root 'assets\incoming-calls.js') -Raw -Encoding utf8
if ($messagesHtml -notmatch 'class="message-send"[^>]+aria-label="Send message"' -or
    $messagesHtml -match '<button type="submit" hidden') {
  Add-Failure 'Messages: the conversation composer must expose a visible Send button'
}
if (-not $chatCss.Contains('.message-form>.message-send{')) {
  Add-Failure 'Messages: the visible Send button is missing its compact composer styling'
}
if (-not $chatCss.Contains('.message-form{grid-template-columns:minmax(0,1fr) auto!important;align-items:center}')) {
  Add-Failure 'Messages: the input and Send button are not locked to one compact row'
}
foreach ($callLifecycleControl in @('callTimer=setTimeout', 'No answer from ', 'clearTimeout(callTimer)')) {
  if (-not $chatJs.Contains($callLifecycleControl)) { Add-Failure "Calls: unanswered-call timeout is missing: $callLifecycleControl" }
}
foreach ($globalCallControl in @('event.signalType === "hangup" && event.callId === current.callId', 'await acknowledge(current.eventId)', 'await acknowledge(ended.eventId)')) {
  if (-not $incomingCallsJs.Contains($globalCallControl)) { Add-Failure "Calls: canceled global incoming call is not cleared: $globalCallControl" }
}
if ($incomingCallsJs.Contains('if (drawer && !drawer.hidden) return;') -or
    -not $chatJs.Contains('embeddedMode=messageParams.get("embedded")==="1"') -or
    -not $chatJs.Contains('if(!embeddedMode||autoAnswer)poll()') -or
    -not $chatJs.Contains('if(!embeddedMode||autoAnswer||peer||pending)poll()')) {
  Add-Failure 'Calls: an open embedded conversation can hide incoming calls or compete with the parent call watcher'
}
# The Dailies "Publishing…" label went with the separate Daily upload (audit A2); keep guarding against mojibake.
$corruptedEllipsis = [string][char]0x00E2 + [char]0x20AC + [char]0x00A6
if ($feed.Contains($corruptedEllipsis)) {
  Add-Failure 'Stories: feed text contains corrupted text encoding'
}
$directMessagesJs = Get-Content -LiteralPath (Join-Path $root 'assets\direct-messages.js') -Raw -Encoding utf8
$feedEnhancementsJs = Get-Content -LiteralPath (Join-Path $root 'assets\feed-enhancements.js') -Raw -Encoding utf8
if ([regex]::Matches($feedEnhancementsJs, '(?m)^function isLocalHost\(\)').Count -ne 1) {
  Add-Failure 'feed-enhancements.js must expose one top-level isLocalHost helper'
}
if ($messagesHtml -notmatch 'id="receiverHangUp"[^>]+hidden' -or
    -not $chatJs.Contains('els.receiverHangup.hidden=!receiving') -or
    -not $chatJs.Contains('makePeer(offer.mode,{receiving:true})') -or
    -not $chatJs.Contains('els.receiverHangup.hidden=true')) {
  Add-Failure 'Call controls: receiver Hang Up visibility is not tied to the receiving call role and active call state'
}
foreach ($deletedChatControl in @('function closeConversation(', 'shownMessages.clear()', 'danzstak-chat-view", open: false', 'closeConversation({ focusList: true })')) {
  if (-not $directMessagesJs.Contains($deletedChatControl)) { Add-Failure "Messaging: deleting or closing a chat leaves stale conversation state: $deletedChatControl" }
}
foreach ($deleteChatState in @('if (deleteChat) deleteChat.disabled = false;', 'if (deleteChat) deleteChat.disabled = true;', 'deleteChat && version === conversationVersion && contactInput.value.trim()')) {
  if (-not $directMessagesJs.Contains($deleteChatState)) { Add-Failure "Messaging: Delete Chat does not follow the active conversation state: $deleteChatState" }
}
if ($messagesHtml -notmatch '<button\s+id="deleteChat"[^>]*\bdisabled(?:\s|>|=)') {
  Add-Failure 'Messaging: Delete Chat is enabled before a conversation is selected'
}
foreach ($idleConversationControl in @('id="startText" type="button" class="primary" disabled', 'id="startPhone" type="button" class="primary" disabled', 'id="startVideo" type="button" class="primary" disabled')) {
  if (-not $messagesHtml.Contains($idleConversationControl)) { Add-Failure "Messaging: conversation action is enabled before contact selection: $idleConversationControl" }
}
foreach ($conversationActionState in @('function setConversationActionsEnabled(enabled)', 'setConversationActionsEnabled(activeCanContact)', 'setConversationActionsEnabled(false)')) {
  if (-not $directMessagesJs.Contains($conversationActionState)) { Add-Failure "Messaging: Text, Phone, and Video do not follow contact authorization: $conversationActionState" }
}
if (-not $chatJs.Contains('if(await handleEvent(event))handled.push(event.eventId)') -or
    -not $chatJs.Contains('eventIds:[offer.eventId]') -or
    -not $chatJs.Contains('if(pending?.eventId===event.eventId)return false;')) {
  Add-Failure 'Calls: incoming offers are acknowledged before receiver action or ring repeatedly'
}
if (-not $messagesHtml.Contains('role="dialog" aria-modal="true" aria-labelledby="incomingLabel"') -or -not $chatJs.Contains('els.accept.focus()') -or -not $chatJs.Contains('event.key==="Escape"')) {
  Add-Failure 'Calls: message-page incoming-call dialog is not keyboard accessible'
}
if (-not $feedEnhancementsJs.Contains('body: JSON.stringify({ content: post.querySelector(".post-content")?.textContent.trim() || "Shared media", audience: audiences[next] })') -or
    -not $feedEnhancementsJs.Contains('["Edit post", "Who can comment?", "Edit privacy"].includes')) {
  Add-Failure 'Post menu: privacy persistence or non-owner control filtering is incomplete'
}
if (-not $feedEnhancementsJs.Contains('postActionFetch("/settings/posts"') -or
    -not $feedEnhancementsJs.Contains('option("Move to archive", "Hide this post from your account."')) {
  Add-Failure 'Post menu: archived and hidden posts are not persisted to the account'
}
foreach ($postMenuAccessibility in @('menu.setAttribute("role", "menu")', 'button.setAttribute("role", "menuitem")', 'toggle.setAttribute("aria-controls", menu.id)', 'toggle.setAttribute("aria-haspopup", "menu")', 'event.key === "Escape"', '"ArrowDown", "ArrowUp", "Home", "End"', 'if (event.target.closest(".post-menu-toggle, .post-options-menu")) return;', 'history.state?.danzstakPostMenu !== true')) {
  if (-not $feedEnhancementsJs.Contains($postMenuAccessibility)) { Add-Failure "Post menu: keyboard or assistive-technology behavior is missing: $postMenuAccessibility" }
}
if (-not $feedEnhancementsJs.Contains('const remoteNames = { pinned: "pinned", saved: "saved", notificationsOff: "muted" }') -or
    -not $feedEnhancementsJs.Contains('preference: remoteNames[name], enabled') -or
    -not $feedEnhancementsJs.Contains('if (title === "Delete post") button.classList.add("post-option-danger")')) {
  Add-Failure 'Post menu: pin, save, mute, or destructive-action persistence is incomplete'
}
if (-not $feedEnhancementsJs.Contains('body: JSON.stringify({ commentPolicy: policies[next] })') -or
    -not $feed.Contains('post.commentPolicy') -or
    -not $feed.Contains('commentPolicy = "everyone"')) {
  Add-Failure 'Post menu: server-backed comment policy is not restored or saved'
}
if (-not $feedEnhancementsJs.Contains('readSections().Settings?.notifications === false') -or
    -not $feedEnhancementsJs.Contains('Show activity notification badges on this device')) {
  Add-Failure 'Settings: the activity notification preference is misleading or not enforced'
}
if (-not $feedEnhancementsJs.Contains('const people = new Map();') -or
    -not $feedEnhancementsJs.Contains('fetch("https://api.danzstak.com/friends"') -or
    -not $feedEnhancementsJs.Contains('avatar: { picture: person?.picture, initial: displayName, person, profileHref') -or
    -not $feedEnhancementsJs.Contains('if ((featurePanel.dataset?.workspaceName || featureHeading.textContent) === "Notifications") renderWorkspace("Notifications")')) {
  Add-Failure 'Notifications: member identity or post-read refresh is incomplete'
}
if (-not $feedEnhancementsJs.Contains('function postPermalink(post)') -or
    -not $feedEnhancementsJs.Contains('navigator.clipboard.writeText(postPermalink(post))') -or
    -not $feed.Contains('document.getElementById("post-" + linkedPostId)') -or
    -not $feed.Contains('linkedPost.focus({ preventScroll: true })')) {
  Add-Failure 'Post sharing: stable post-specific links or delayed anchor focus are missing'
}
if (-not $feed.Contains('article.dataset.audience = ["public", "friends", "private"].includes(audience) ? audience : "public";') -or
    -not $feedEnhancementsJs.Contains('Only Public posts can be shared outside DanzStak.') -or
    -not $feedEnhancementsJs.Contains('post.dataset.audience = audiences[next];')) {
  Add-Failure 'Post sharing: non-public content can leak through external sharing or stale privacy state'
}
if (-not $feedEnhancementsJs.Contains('document.documentElement.classList.remove("dark-mode")') -or
    -not $feedEnhancementsJs.Contains('document.documentElement.lang = readDevicePreference("danzstak_language") || navigator.language || "en"')) {
  Add-Failure 'Settings: light-only rendering or saved language restoration is missing after navigation'
}
$reactionStart = $feedEnhancementsJs.IndexOf('function addReactionButton(post)')
$ownerFilter = $feedEnhancementsJs.IndexOf('if (!owner)')
if ($ownerFilter -lt 0 -or $reactionStart -lt 0 -or $ownerFilter -gt $reactionStart) {
  Add-Failure 'Post controls: the non-owner filter is missing or executes inside reaction setup'
}
if (-not $directMessagesJs.Contains('if (!document.body.classList.contains("is-conversation-open")) return;') -or
    -not $directMessagesJs.Contains('/messages?read=1&contact=')) {
  Add-Failure 'Messaging: background or minimized chats can incorrectly clear unread state'
}
if (-not $directMessagesJs.Contains('messageFormat(message.myReaction === emoji ? "Remove {emoji}" : "React with {emoji}", { emoji })') -or
    -not $directMessagesJs.Contains('call.setAttribute("aria-label", call.title)') -or
    -not (Get-Content (Join-Path $root 'assets/text-emojis.js') -Raw).Contains("button.setAttribute('aria-label','Insert '+emoji)")) {
  Add-Failure 'Messaging: dynamic emoji or call controls lack accessible names'
}
foreach ($reactionBehavior in @('async function saveMessageReaction(', 'action: "reaction"', 'updateMessageReactionBadge(existing, message)', 'message.reactionCounts')) {
  if (-not $directMessagesJs.Contains($reactionBehavior)) { Add-Failure "Messaging: durable message reaction behavior is missing: $reactionBehavior" }
}
if (-not $directMessagesJs.Contains('event.source === window.parent') -or
    -not $feed.Contains('event.source !== drawer.querySelector("iframe")?.contentWindow')) {
  Add-Failure 'Messaging: cross-window events are not bound to the expected parent and iframe'
}
if (-not $directMessagesJs.Contains('type: "danzstak-chat-read"') -or -not $feed.Contains('event.data?.type === "danzstak-chat-read"')) {
  Add-Failure 'Notifications: reading an embedded chat does not refresh the unread count'
}
foreach ($partialNotificationBehavior in @('notificationSourceCounts', 'if (succeeded) updateNotificationCount', 'if (!socialSource.available && !engagementSource.available)', 'Some notifications are temporarily unavailable.', 'Retry notifications')) {
  if (-not $feedEnhancementsJs.Contains($partialNotificationBehavior)) { Add-Failure "Notifications: partial API failure handling is missing: $partialNotificationBehavior" }
}
if (-not $directMessagesJs.Contains('Promise.allSettled([') -or
    -not $directMessagesJs.Contains('if (!email || (!existing && !member.sharedGroup)) continue;') -or
    -not $directMessagesJs.Contains('online: member.online === true')) {
  Add-Failure 'Messaging: partial API failures or friend presence can empty or stale the chat list'
}
foreach ($savedChatBehavior in @('let activeCanContact = false', 'conversation.canContact !== false', 'data.canContact !== false', 'Saved chat. Become friends or join the same Tribe', 'call.disabled = conversation.canContact === false')) {
  if (-not $directMessagesJs.Contains($savedChatBehavior)) { Add-Failure "Messages: saved history or disabled contact actions are incomplete: $savedChatBehavior" }
}
if (-not $feed.Contains('const [directoryResult, friendsResult] = await Promise.allSettled([') -or
    -not $feed.Contains('if (!directoryResponse?.ok && !friendsResponse?.ok) throw new Error("User directory unavailable");') -or
    -not $feed.Contains('const { friendsData, directoryData, presenceAvailable } = await loadPeopleSnapshot();') -or
    -not $feed.Contains('presenceAvailable: directoryResponse?.ok === true')) {
  Add-Failure 'Feed friends: a presence failure can still hide accepted friends'
}
if (-not $directMessagesJs.Contains('const chatFilters =') -or -not $directMessagesJs.Contains('item.setAttribute("aria-selected"') -or -not $directMessagesJs.Contains('ArrowRight')) {
  Add-Failure 'Chat filter tabs do not support accessible selection and arrow-key navigation'
}
if (-not $feedEnhancements.Contains('notificationAnnouncer.setAttribute("aria-live", "polite")') -or -not $feedEnhancements.Contains('lastNotificationCount')) {
  Add-Failure 'Notification count changes are not announced accessibly'
}
foreach ($groupFeature in @('groupFetch("/groups"', 'communityStandards: true', 'method: "DELETE"', 'const migration = await migrateLocalGroups(customGroups, cloud)', 'saved.CustomGroups = migration.pending')) {
  if (-not $feedEnhancements.Contains($groupFeature)) { Add-Failure "Groups are not durable across devices: $groupFeature" }
}
foreach ($workspaceRouting in @('const workspaceRoutes = new Map(', 'history.pushState({ workspace: canonicalName }', 'addEventListener("popstate", restoreWorkspaceRoute)', 'restoreWorkspaceRoute();')) {
  if (-not $feedEnhancements.Contains($workspaceRouting)) { Add-Failure "Feed workspaces do not support refresh and Back/Forward navigation: $workspaceRouting" }
}
foreach ($workspaceAccessibility in @('control.setAttribute("aria-current", "page")', 'featureHeading.tabIndex = -1', 'featureHeading.focus({ preventScroll: true })')) {
  if (-not $feedEnhancements.Contains($workspaceAccessibility)) { Add-Failure "Feed workspaces do not announce navigation accessibly: $workspaceAccessibility" }
}
# Owner 2026-11-18: Photos and Videos live on the profile tabs, not in the main menu.
if ($feed.Contains('data-feature="Photos"') -or $feed.Contains('data-feature="Videos"')) { Add-Failure "Photos and Videos must not be in the main menu" }
# Queue 5a3 (owner 2026-11-18): Menu -> Friends opens the one Friends screen (friends.html), not the old Mix workspace.
if (-not $feed.Contains('<a href="friends.html"><span class="menu-icon" data-menu-icon="users"')) { Add-Failure "Menu Friends does not open the one Friends screen (friends.html)" }
foreach ($workspaceDestination in @('href="#events"', 'href="#settings"')) {
  if (-not $feed.Contains($workspaceDestination)) { Add-Failure "Feed workspace has no durable navigation destination: $workspaceDestination" }
}
# Owner 2026-11-18: one Menu → Install DanzStak item (app-bar.js); no separate Android/Apple menu links.
if ($feed.Contains('data-app-platform="android"') -or $feed.Contains('data-app-platform="apple"')) {
  Add-Failure 'Feed navigation: separate Android/Apple install links are back in the menu'
}
if ($feed.Contains('This DanzStak section is being prepared.') -or $feed.Contains('const featureCopy =')) {
  Add-Failure 'Feed workspaces still run the retired placeholder click handler before the functional router'
}
foreach ($reelPlaybackBehavior in @('const thresholdFor=()=>0.5;', 'const observer=new IntersectionObserver', "document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseAll();})", 'startSession,endSession,reconcile:reconcilePlayback')) {
  if (-not $mediaVisibility.Contains($reelPlaybackBehavior)) { Add-Failure "The shared Roll playback coordinator does not pause off-screen or hidden media: $reelPlaybackBehavior" }
}
if ($feed.Contains('window.location.assign("./")') -or
    -not $feed.Contains('history.replaceState(null, "", location.pathname);')) {
  Add-Failure 'Feed navigation: Home still round-trips through the public landing page'
}
if (-not $feed.Contains('async function fetchWithDeadline') -or
    -not $feed.Contains('fetchWithDeadline("https://api.danzstak.com/calls/directory"') -or
    -not $chatJs.Contains('timer=setTimeout(()=>controller.abort(),10000)')) {
  Add-Failure 'Presence: feed or chat can remain stuck indefinitely on a stalled API request'
}

$sourceExtensions = @('.html', '.css', '.js', '.mjs', '.json', '.webmanifest', '.yml', '.yaml')
$deprecatedCandidates = [System.Collections.Generic.List[System.IO.FileInfo]]::new()
foreach ($file in (Get-ChildItem -LiteralPath $root -File)) {
  if ($sourceExtensions -contains $file.Extension.ToLowerInvariant()) { $deprecatedCandidates.Add($file) }
}
foreach ($sourceDirectory in @('assets', 'infrastructure', 'native')) {
  $sourcePath = Join-Path $root $sourceDirectory
  if (-not (Test-Path -LiteralPath $sourcePath -PathType Container)) { continue }
  foreach ($file in (Get-ChildItem -LiteralPath $sourcePath -Recurse -File)) {
    if ($sourceExtensions -contains $file.Extension.ToLowerInvariant()) { $deprecatedCandidates.Add($file) }
  }
}
$deprecated = $deprecatedCandidates |
  Select-String -SimpleMatch 'feed-secure-test' -List
foreach ($editHistoryBehavior in @('article.dataset.editHistory = JSON.stringify', 'post.editHistory', 'post.dataset.editHistory || "[]"', 'data.editHistory', 'new Date(item.editedAt).toLocaleString()')) {
  if (-not ($feed + $feedEnhancementsJs).Contains($editHistoryBehavior)) { Add-Failure "Post edit history is not durable across refreshes: $editHistoryBehavior" }
}
if ($deprecated) {
  $deprecated | ForEach-Object { Add-Failure "$($_.Path): deprecated test-feed reference remains" }
}

$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) {
  Add-Failure 'Node.js is required for JavaScript syntax checks'
} else {
  foreach ($script in Get-ChildItem -LiteralPath (Join-Path $root 'assets') -Filter '*.js' -File) {
    & $node.Source --check $script.FullName
    if ($LASTEXITCODE -ne 0) { Add-Failure "$($script.Name): JavaScript syntax check failed" }
  }
  if ($inlineScripts.Count -eq 1) {
    $inlineScripts[0].Groups[1].Value | & $node.Source --check -
    if ($LASTEXITCODE -ne 0) { Add-Failure 'feed.html: inline JavaScript syntax check failed' }
  }
}

if ($failures.Count -gt 0) {
  $failures | ForEach-Object { Write-Error $_ }
  exit 1
}

Write-Host "Site smoke tests passed ($($htmlFiles.Count) pages checked)."
