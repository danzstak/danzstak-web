"use strict";
(() => {
  let dialog;
  async function shareFetch(path, options = {}, timeoutMs = 10000) {
    const controller = new AbortController(), timer = setTimeout(() => controller.abort(), timeoutMs);
    try { return await fetch('https://api.danzstak.com' + path, { ...options, signal: controller.signal }); }
    catch (error) { if (error?.name === 'AbortError') throw new Error('Sharing took too long. Check your connection and try again.'); throw new Error('DanzStak cannot share this post right now. Check your connection and try again.'); }
    finally { clearTimeout(timer); }
  }
  const defaultTribes = ["Visual Artist", "DJs & Producers", "Fans", "Venues", "Events", "Scenes", "Bands", "Industry", "Politics", "Religion"]
    .map((name, index) => ({ id: `default-${index}`, name }));
  async function joinedTribes() {
    const [groupsResponse, membershipResponse] = await Promise.all([
      shareFetch('/groups', { credentials: 'include', cache: 'no-store' }),
      shareFetch('/groups/membership', { method: 'POST', credentials: 'include', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'list' }) })
    ]);
    const groupsData = await groupsResponse.json().catch(() => ({}));
    const membershipData = await membershipResponse.json().catch(() => ({}));
    if (!groupsResponse.ok || !membershipResponse.ok) return [];
    const memberships = new Set(Array.isArray(membershipData.groupIds) ? membershipData.groupIds : []);
    const groups = [...defaultTribes, ...(Array.isArray(groupsData.groups) ? groupsData.groups : [])];
    return groups.filter(group => memberships.has(group.id)).sort((a, b) => String(a.name).localeCompare(String(b.name)));
  }
  async function refreshSharedPostMedia(source) {
    if (!source?.postId) return '';
    const response = await shareFetch('/secure-posts', { credentials: 'include', cache: 'no-store' }).catch(() => null);
    if (!response?.ok) return '';
    const data = await response.json().catch(() => ({}));
    const original = (data.posts || []).find(post => post.postId === source.postId);
    if (!original?.mediaUrl || !['image','video'].includes(original.mediaType)) return '';
    source.mediaUrl = original.mediaUrl;
    source.mediaType = original.mediaType;
    return source.mediaUrl;
  }
  function installSharedPostMedia(card, source) {
    const recovery = document.createElement('div'); recovery.className = 'shared-post-recovery';
    const copy = document.createElement('span'); copy.textContent = window.danzstakTranslate?.('Media is temporarily unavailable.') || 'Media is temporarily unavailable.';
    const retry = document.createElement('button'); retry.type = 'button'; retry.textContent = window.danzstakTranslate?.('Retry media') || 'Retry media';
    recovery.append(copy,retry);
    const insert = node => { const original = card.querySelector('a[href*="#post-"]'); if (original) original.before(node); else card.appendChild(node); };
    const showRecovery = () => { card.querySelector('.shared-post-media')?.remove(); if (!recovery.parentNode) insert(recovery); };
    const install = async () => {
      retry.disabled = true;
      const mediaUrl = source.mediaUrl || await refreshSharedPostMedia(source);
      retry.disabled = false;
      if (!mediaUrl) { showRecovery(); return; }
      recovery.remove();
      const media = document.createElement(source.mediaType === 'image' ? 'img' : 'video'); media.className = 'shared-post-media';
      media.addEventListener('error', () => { source.mediaUrl = ''; showRecovery(); }, { once:true });
      if (source.mediaType === 'image') { media.alt = 'Photo by ' + source.authorName; media.loading = 'lazy'; }
      else { media.controls = true; media.playsInline = true; media.preload = 'metadata'; media.setAttribute('aria-label', 'Video by ' + source.authorName); }
      media.src = mediaUrl; insert(media);
    };
    retry.addEventListener('click', () => { source.mediaUrl = ''; void install(); });
    void install();
  }
  // 5a8 (owner 2026-11-30, a screenshot of the old box: "this needs to look more pro"): one kit sheet. A row of round
  // network buttons, the short link with a copy button, then sharing inside DanzStak with pills instead of selects.
  // Icons where a word isn't needed; every word goes through the translation layer.
  const t = (text, values = {}) => String(window.danzstakTranslate?.(text) || text).replace(/\{(\w+)\}/g, (all, key) => key in values ? String(values[key]) : all);
  const el = (tag, className = '', text = '') => { const node = document.createElement(tag); if (className) node.className = className; if (text) node.textContent = text; return node; };
  const icon = (name, size) => window.danzstakIcon ? window.danzstakIcon(name, size ? { size } : undefined) : document.createElement('span');
  // No brand artwork: a letter on each network's own colour (the name sits under it).
  const NETWORKS = [
    ['Facebook', 'f', '#1877f2', (u, t, ut) => 'https://www.facebook.com/sharer/sharer.php?u=' + u],
    ['WhatsApp', 'W', '#128c7e', (u, t, ut) => 'https://wa.me/?text=' + ut],
    ['X', 'X', '#0b0b0c', (u, t, ut) => 'https://x.com/intent/post?text=' + t + '&url=' + u],
    ['Threads', '@', '#0b0b0c', (u, t, ut) => 'https://www.threads.net/intent/post?text=' + ut],
    ['Bluesky', 'B', '#0a66d8', (u, t, ut) => 'https://bsky.app/intent/compose?text=' + ut],
    ['Telegram', 'T', '#1c7fb8', (u, t, ut) => 'https://t.me/share/url?url=' + u + '&text=' + t],
    ['Reddit', 'R', '#d93a00', (u, t, ut) => 'https://www.reddit.com/submit?url=' + u + '&title=' + t],
    ['Mastodon', 'M', '#563acc', (u, t, ut) => 'https://mastodonshare.com/?url=' + u + '&text=' + t]
  ];
  // SFScoop (owner 2026-11-30: "add SFScoop to the shares with the rest of them. use the sfs token logo", "make it dope").
  // First in the row, with the SFS token logo. SFScoop has no "share this link" address we know of, so the button copies
  // the post's link and opens SFScoop, where the member pastes it. A plain outbound link: no SFScoop login, API or token
  // is used (DanzStak stays independent of SFScoop).
  const SFSCOOP_URL = 'https://app.sfscoop.com/';
  // Owner 13 Dec 2026: "I have shared this a couple of times and the share count doesn't go up". Each share outside
  // DanzStak is counted on the server (once per member, post, place and day) and the post's number shows the new count.
  // The network's page opens in a new tab, so this page stays open while the count is sent (no keepalive: a cross-site
  // JSON request with keepalive needs a preflight that not every browser allows).
  function recordShare(postId, place) {
    if (!postId) return;
    shareFetch('/post-views', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ postId, share: place }) })
      .then(response => response.ok ? response.json() : null)
      .then(data => { const count = Number(data?.shareCount); if (!Number.isFinite(count)) return; for (const node of document.querySelectorAll('.post[data-post-id],.profile-post-card[data-post-id]')) if (node.dataset.postId === postId) node.dataset.shareCount = String(Math.max(0, count)); })
      .catch(() => {});
  }
  // The row of apps outside DanzStak: plain share links, no SDKs or platform APIs. The post sheet and the profile's Share sheet
  // (assets/profile-sharing.js) use this one row. `link` is asked again by refresh(), for a sheet whose link can change; `more`
  // is off where the sheet has its own button for the phone's share menu.
  function appsRow({ link, text, record = () => {}, more = true }) {
    const row = el('div', 'post-share__apps'), links = []; row.setAttribute('role', 'group'); row.setAttribute('aria-label', t('Share to other networks'));
    const tile = (tag, name, badge) => { const node = el(tag, 'post-share__app'); node.setAttribute('aria-label', t('Share to {name}', { name })); node.append(badge, el('span', 'post-share__app-name', name)); return node; };
    const plain = name => { const badge = el('span', 'post-share__badge post-share__badge--plain'); badge.append(icon(name)); badge.setAttribute('aria-hidden', 'true'); return badge; };
    {
      const badge = el('span', 'post-share__badge post-share__badge--sfs'); badge.setAttribute('aria-hidden', 'true');
      const logo = el('img', 'post-share__sfs-logo'); logo.src = 'assets/sfs-token.png'; logo.alt = ''; logo.width = 52; logo.height = 52; logo.decoding = 'async';
      badge.append(logo);
      const sfs = tile('a', 'SFScoop', badge); sfs.classList.add('post-share-social', 'post-share__app--sfs'); sfs.href = SFSCOOP_URL; sfs.target = '_blank'; sfs.rel = 'noopener noreferrer';
      sfs.addEventListener('click', () => {
        record('link'); // the button copies the link before it opens the other app
        // The link is on the clipboard before SFScoop opens; the tab opens either way.
        navigator.clipboard?.writeText(link()).then(() => window.danzstakShowFeedback?.(t('Link copied. Paste it on SFScoop.'))).catch(() => {});
      });
      row.append(sfs);
    }
    for (const [name, letter, colour, address] of NETWORKS) {
      const badge = el('span', 'post-share__badge', letter); badge.style.background = colour; badge.setAttribute('aria-hidden', 'true');
      const a = tile('a', name, badge); a.classList.add('post-share-social'); a.target = '_blank'; a.rel = 'noopener noreferrer'; links.push([a, address]);
      a.addEventListener('click', () => record(name.toLowerCase()));
      row.append(a);
    }
    const mail = tile('a', t('Email'), plain('mail')); mail.classList.add('post-share-social'); links.push([mail, (u, tx, ut) => 'mailto:?subject=' + encodeURIComponent('On DanzStak') + '&body=' + ut]);
    mail.addEventListener('click', () => record('email'));
    row.append(mail);
    if (more && navigator.share) {
      const node = tile('button', t('More'), plain('ellipsis')); node.type = 'button'; node.setAttribute('aria-label', t('More apps'));
      node.addEventListener('click', () => { navigator.share({ title: 'DanzStak', text, url: link() }).then(() => record('more')).catch(() => {}); });
      row.append(node);
    }
    row.refresh = () => { const url = link(), u = encodeURIComponent(url), tx = encodeURIComponent(text), ut = encodeURIComponent(text + ' ' + url); for (const [node, address] of links) node.href = address(u, tx, ut); };
    row.refresh(); return row;
  }
  globalThis.danzstakShareApps = appsRow;
  async function openShareDialog(post) {
    if (post.dataset.audience !== 'public') return;
    const opener = post.querySelector('.shareBtn,.profile-post-share');
    // danzstak.com/p/<id>: the short link whose page carries the post's preview (a crawler never sees feed.html#post-…).
    const url = new URL('/p/' + encodeURIComponent(post.dataset.postId), location.origin);
    const text = (post.querySelector('.post-content, .profile-post-content')?.textContent.trim() || 'On DanzStak').slice(0, 200);
    const box = el('div', 'post-share');

    // ---- outside DanzStak.
    const outside = appsRow({ link: () => url.href, text, record: place => recordShare(post.dataset.postId, place) });

    // ---- the link.
    const linkRow = el('div', 'post-share__link');
    const link = el('input', 'post-share__url'); link.type = 'text'; link.readOnly = true; link.value = url.href.replace(/^https?:\/\//, ''); link.dataset.href = url.href; link.setAttribute('aria-label', t('Post link')); link.addEventListener('click', () => link.select());
    const copy = el('button', 'ds-icon-btn post-share__copy'); copy.type = 'button'; copy.setAttribute('aria-label', t('Copy link')); copy.append(icon('link'));
    copy.addEventListener('click', async () => {
      let timer; copy.disabled = true;
      try {
        await Promise.race([navigator.clipboard.writeText(url.href), new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Clipboard unavailable')), 3000); })]);
        copy.replaceChildren(icon('check')); copy.classList.add('is-done'); copy.setAttribute('aria-label', t('Link copied'));
        recordShare(post.dataset.postId, 'link');
        setTimeout(() => { if (copy.isConnected) { copy.replaceChildren(icon('link')); copy.classList.remove('is-done'); copy.setAttribute('aria-label', t('Copy link')); } }, 2500);
      } catch { link.focus(); link.select(); }
      finally { clearTimeout(timer); copy.disabled = false; }
    });
    linkRow.append(link, copy);

    // ---- inside DanzStak.
    const inside = el('div', 'post-share__inside');
    const comment = el('textarea', 'post-share__comment'); comment.maxLength = 5000; comment.rows = 2; comment.placeholder = t('Say something (optional)'); comment.setAttribute('aria-label', t('Your comment on the shared post'));
    const pills = (label, options, onPick) => {
      const row = el('div', 'ds-pills post-share__pills'); row.setAttribute('role', 'radiogroup'); row.setAttribute('aria-label', label);
      const add = ({ value, text, iconName, picked = false }) => {
        const pill = el('button', 'ds-pill'); pill.type = 'button'; pill.setAttribute('role', 'radio'); pill.setAttribute('aria-checked', String(picked)); pill.setAttribute('aria-selected', String(picked)); pill.dataset.value = value;
        if (iconName) pill.append(icon(iconName, 'sm')); pill.append(document.createTextNode(text));
        pill.addEventListener('click', () => { for (const other of row.children) { const on = other === pill; other.setAttribute('aria-checked', String(on)); other.setAttribute('aria-selected', String(on)); } onPick(value, text); });
        row.append(pill); return pill;
      };
      options.forEach(add); return { row, add };
    };
    let destinationId = '', destinationName = '', audienceValue = 'friends';
    const publish = el('button', 'ds-btn ds-btn--go ds-btn--block post-share__go'); publish.type = 'button';
    const audience = pills(t('Who can see this in Your Mix'), [
      { value: 'friends', text: t('Friends'), iconName: 'users', picked: true }, { value: 'public', text: t('Public'), iconName: 'globe' }, { value: 'private', text: t('Just me'), iconName: 'lock' }
    ], value => { audienceValue = value; });
    const label = () => { publish.replaceChildren(icon('repeat-2', 'sm'), document.createTextNode(destinationId ? t('Share to {name}', { name: destinationName }) : t('Share to Your Mix'))); audience.row.hidden = Boolean(destinationId); };
    const destination = pills(t('Share destination'), [{ value: '', text: t('Your Mix'), iconName: 'house', picked: true }], (value, name) => { destinationId = value; destinationName = value ? name : ''; label(); });
    label();
    const feedback = el('p', 'ds-note post-share__status'); feedback.setAttribute('role', 'status'); feedback.setAttribute('aria-live', 'polite');
    publish.addEventListener('click', async () => {
      publish.disabled = true; comment.disabled = true; feedback.textContent = t('Sharing…');
      try {
        const response = await shareFetch('/secure-posts', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ content: comment.value.trim(), sharedPostId: post.dataset.postId, ...(destinationId ? { groupId: destinationId } : { audience: audienceValue }) }) });
        const data = await response.json().catch(() => ({})); if (!response.ok) throw new Error(data.error || 'The post could not be shared.');
        feedback.textContent = destinationId ? t('Shared to {name}.', { name: destinationName }) : t('Shared to Your Mix.');
        publish.replaceChildren(icon('check', 'sm'), document.createTextNode(t('Shared')));
        post.dataset.shareCount = String(Math.max(0, Number(post.dataset.shareCount) || 0) + 1); // the server added one to the original
        if (typeof window.loadPosts === 'function') await window.loadPosts();
      } catch (error) { feedback.textContent = window.danzstakFriendlyError?.(error, t('That didn\'t go through. Try again in a moment.')) || t(error.message); publish.disabled = false; comment.disabled = false; }
    });
    inside.append(comment, destination.row, audience.row, publish, feedback, el('p', 'ds-note post-share__credit', t('The author stays credited. It disappears if the original is removed.')));
    box.append(outside, linkRow, inside);

    if (window.danzstakSheet) window.danzstakSheet.open({ title: t('Share'), content: box, opener, className: 'post-share-sheet' });
    else { // a page without the kit sheet: the same content in a plain dialog
      if (!dialog) { dialog = document.createElement('dialog'); dialog.className = 'post-share-dialog ds ds--day'; document.body.appendChild(dialog); }
      const close = el('button', 'ds-icon-btn post-share__close'); close.type = 'button'; close.setAttribute('aria-label', t('Close')); close.append(icon('x')); close.addEventListener('click', () => dialog.close());
      dialog.replaceChildren(close, box); dialog.onclose = () => opener?.focus(); dialog.showModal();
    }
    // Your Tribes join the destination pills when they arrive; Your Mix works at once.
    try { for (const tribe of await joinedTribes()) destination.add({ value: tribe.id, text: tribe.name, iconName: 'users' }); } catch { /* Your Mix is enough */ }
  }
  window.danzstakSharePost = post => { void openShareDialog(post); };
  window.danzstakRecordShare = recordShare; // the full-screen rail's own share (media-actions.js) counts too
  window.danzstakRenderSharedPost = (article, post) => {
    if (!post.sharedPostId || article.querySelector(".shared-post-card")) return;
    article.dataset.sharedPostId = post.sharedPostId;
    const card = document.createElement('div'); card.className = 'shared-post-card';
    if (!post.sharedPost) { article.remove(); return; }
    else {
      const source = post.sharedPost, memberId = String(source.authorMemberId || ''), validMemberId = /^[a-f0-9-]{36}$/.test(memberId), name = document.createElement(validMemberId ? 'a' : 'strong'); name.textContent = source.authorName;
      if (validMemberId) { name.href = 'profile.html?member=' + encodeURIComponent(memberId); name.className = 'shared-post-author'; }
      const body = document.createElement('p'); window.danzstakRenderUserText?.(body, source.content) || (body.textContent = source.content); card.append(name,body);
      if (['image','video'].includes(source.mediaType)) installSharedPostMedia(card, source);
      const original = document.createElement('a'); original.href = 'feed.html#post-' + encodeURIComponent(source.postId); original.textContent = 'View original post'; card.appendChild(original);
    }
    const actions = article.querySelector('.post-actions'); if (actions) actions.before(card); else article.appendChild(card);
  };
})();
