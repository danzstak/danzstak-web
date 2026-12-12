"use strict";
(() => {
 const tracked=new Set(),visible=new WeakMap(),ratios=new WeakMap(),manualPlayback=new WeakSet();
 // Owner 2026-11-17: the member's last mute/unmute choice carries to the next video (feed and The Roll).
 // Kept in memory only: a reload or new visit starts muted again.
 // T0-A3 (owner 2026-11-19): ONE choice for the feed, The Roll strip and the full-screen Roll, so it carries over
 // inline -> full screen -> back. Only a tap on a speaker (or a player's own mute control) changes it; a full-screen
 // session may only narrow it (sessionAllowsSound: data saver, or a player opened without sound).
 let soundChoice=false;
 let activeMedia=null,audibleMedia=null,sessionRoot=null,sessionAllowsSound=true,sessionDirection=1,sessionScrollTop=0,sessionFrame=0;
 const soundEnabled=()=>Boolean(audibleMedia);
 // Owner 2026-11-16: muted autoplay is ON by default (a member can set danzstak_muted_autoplay=off; data saver also stops it).
 const mutedAutoplayEnabled=()=>{try{return localStorage.getItem('danzstak_muted_autoplay')!=='off';}catch{return true;}};
 let applyingSound=false;
 const isYouTubeFrame=element=>element?.tagName==='IFRAME'&&element.src?.includes('youtube-nocookie.com/embed/');
 const inSession=element=>Boolean(sessionRoot&&element&&sessionRoot.contains(element));
 const wantsSound=element=>soundChoice&&(!inSession(element)||sessionAllowsSound);
 const thresholdFor=()=>0.5; // plays at 50% visible; stops once more than 50% has scrolled out of frame
 function controlYouTube(frame,command){
  if(!isYouTubeFrame(frame)||!frame.contentWindow)return;
  try{frame.contentWindow.postMessage(JSON.stringify({event:'command',func:command,args:[]}), 'https://www.youtube-nocookie.com');}catch{}
 }
 function audioButton(element){return element?.closest?.('.danzstak-media-shell')?.querySelector?.('.danzstak-audio-toggle');}
 function syncAudioButton(element){
  const button=audioButton(element);if(!button)return;
  const enabled=element===audibleMedia;
  const label=enabled?'Mute video':'Unmute video';
  const icon=enabled?'volume-2':'volume-x',replaceIcon=button.dataset.icon!==icon||!button.firstElementChild?.classList?.contains('ds-action-icon');
  button.setAttribute('aria-label',label);button.setAttribute('title',label);button.setAttribute('aria-pressed',String(enabled));button.dataset.icon=icon;
  if(replaceIcon&&globalThis.danzstakIcons?.create)button.replaceChildren(globalThis.danzstakIcons.create(icon));
 }
 function updateYouTubeSound(){
  document.querySelectorAll?.('iframe.reel-player[src*="youtube-nocookie.com/embed/"]').forEach(frame=>{
   controlYouTube(frame,frame===audibleMedia?'unMute':'mute');syncAudioButton(frame);
  });
 }
 function applySoundPreference(){
  applyingSound=true;
  document.querySelectorAll?.('video').forEach(video=>{if(eligible(video)){video.muted=video!==audibleMedia;syncAudioButton(video);}});
  applyingSound=false;
  updateYouTubeSound();
  if(typeof window!=='undefined'&&typeof CustomEvent!=='undefined'){window.dispatchEvent(new CustomEvent('danzstak-video-sound-change',{detail:{enabled:soundEnabled()}}));
   // Owner 11 Dec ("Both videos can play at the same time"): a member's video with sound, or one a member pressed play on, stops any outside player.
   if(audibleMedia&&!audibleMedia.paused&&!audibleMedia.muted)window.dispatchEvent(new CustomEvent('danzstak:feed-sound'));}
 }
 function saveSoundPreference(enabled,source){
  if(source)soundChoice=Boolean(enabled);
  if(enabled&&eligible(source)){claimPlayback(source,true);audibleMedia=source;}
  else if(!source||source===audibleMedia)audibleMedia=null;
  applySoundPreference();
 }
 globalThis.danzstakMediaSound={enabled:soundEnabled,choice:()=>soundChoice,apply:applySoundPreference};
 document.addEventListener('volumechange',event=>{
  const video=event.target;if(applyingSound||video?.tagName!=='VIDEO')return;
  // volumechange fires after our own muting; only a real change by the member differs from the applied state.
  if(video.muted===(video!==audibleMedia))return;
  saveSoundPreference(!video.muted,video);
 },true);
 const eligible=element=>element?.matches?.('video,iframe.reel-player')&&!element.closest('.video-grid,.call-setup-dialog,.profile-video-grid');
 const supportsAudioButton=element=>!element?.closest?.('#storiesRail')&&(element?.tagName==='VIDEO'||isYouTubeFrame(element)); // F15a: no icons on Dailies strip tiles
 function ensureAudioControl(element){
  if(!supportsAudioButton(element)||element.closest?.('.danzstak-media-shell'))return;
  const parent=element.parentNode;if(!parent)return;
  const shell=document.createElement('div');shell.className='danzstak-media-shell';
  if(element.tagName==='VIDEO')shell.classList.add('danzstak-native-video-shell');
  if(element.dataset?.videoLayout)shell.dataset.videoLayout=element.dataset.videoLayout;
  const elementAspect=element.style?.getPropertyValue?.('--ds-media-aspect')||element.style?.getPropertyValue?.('--video-aspect');
  if(elementAspect)shell.style.setProperty('--ds-media-aspect',elementAspect);
  if(element.classList?.contains?.('reel-player')){
   shell.classList.add('danzstak-reel-shell');
   const mediaAspect=element.style?.getPropertyValue?.('--ds-media-aspect');
   if(mediaAspect)shell.style.setProperty('--ds-media-aspect',mediaAspect);
  }
  parent.insertBefore(shell,element);shell.append(element);
  const button=document.createElement('button');button.type='button';button.className='danzstak-audio-toggle';button.dataset.icon='volume-x';
  button.addEventListener('click',event=>{
   event.preventDefault();event.stopPropagation();
   const enabling=audibleMedia!==element;
   if(enabling&&(ratios.get(element)||0)<thresholdFor(element))return;
   saveSoundPreference(enabling,element);
   if(enabling){if(element.tagName==='VIDEO')element.play().catch(()=>{});else controlYouTube(element,'playVideo');}
  });
  shell.append(button);globalThis.danzstakIcons?.upgrade?.(button);syncAudioButton(element);
 }
 function listenToYouTube(frame){
  if(!isYouTubeFrame(frame)||frame.dataset?.soundSync==='1')return;
  if(frame.dataset)frame.dataset.soundSync='1';
  const connect=()=>{
   try{frame.contentWindow?.postMessage(JSON.stringify({event:'listening',id:'danzstak-sound'}),'https://www.youtube-nocookie.com');}catch{}
   controlYouTube(frame,frame===audibleMedia?'unMute':'mute');
  };
  frame.addEventListener?.('load',connect);
  connect();
 }
 const dataSaverEnabled=()=>document.documentElement?.classList?.contains('data-saver')||(()=>{try{return localStorage.getItem('danzstak_data_saver')==='1';}catch{return false;}})();
 const isFeedVideo=video=>video?.matches?.('video.post-media,video.profile-post-media,video.ds-media-viewer-video'); // 5a1: the full-screen viewer plays like Mix // fix-it 18: profiles autoplay like Mix
 function prepareVideoPreview(video){
  video.playsInline=true;
  const setLayout=()=>{
   if(!video.videoWidth||!video.videoHeight)return;
   const layout=video.videoHeight>video.videoWidth?'portrait':'landscape';
   video.dataset.videoLayout=layout;
   video.style.setProperty('--video-aspect',layout==='portrait'?'9 / 16':'16 / 9');
   const shell=video.closest?.('.danzstak-media-shell');
   if(shell){shell.dataset.videoLayout=layout;shell.style.setProperty('--ds-media-aspect',layout==='portrait'?'9 / 16':'16 / 9');}
  };
  video.addEventListener('loadedmetadata',setLayout);
  if(video.readyState>=1)setLayout();
  if(isFeedVideo(video)){
   // Every newly discovered player starts silent. The playback owner is the
   // only code path allowed to restore the saved sound preference. This avoids
   // an audible frame when another autoplay observer calls play() before the
   // play event reaches the ownership guard on mobile browsers.
   video.preload='none';video.muted=true;video.autoplay=false;video.loop=true;
   let pointerStartedPaused=false;
   video.addEventListener('pointerdown',()=>{pointerStartedPaused=video.paused;if(pointerStartedPaused)manualPlayback.add(video);else manualPlayback.delete(video);},{passive:true});
   // Some mobile/WebView builds expose native controls but fail to complete the
   // first play gesture while an IntersectionObserver is also changing preload.
   // Preserve native pause behaviour, but finish an attempted play when the
   // browser leaves the video paused after the click.
   video.addEventListener('click',()=>{if(!pointerStartedPaused)return;requestAnimationFrame(()=>{if(video.paused)video.play().catch(()=>{});});});
  }else if(!video.autoplay)video.preload='none';
  else if(!video.getAttribute?.('preload'))video.preload='metadata';
  if(video.autoplay)return;
  let previewTime=0,restored=false;
  const showFrame=()=>{
   if(!Number.isFinite(video.duration)||video.duration<=.12||video.currentTime>.02)return;
   previewTime=Math.min(.75,Math.max(.08,video.duration*.01),Math.max(.08,video.duration-.05));
   try{video.currentTime=previewTime;}catch{}
  };
  video.addEventListener('loadedmetadata',showFrame,{once:true});
  video.addEventListener('play',()=>{
   if(restored||!previewTime||Math.abs(video.currentTime-previewTime)>.08)return;
   restored=true;
   try{video.currentTime=0;}catch{}
  });
  if(video.readyState>=1)showFrame();
 }
 function pause(element){
  if(element.tagName==='VIDEO'){element.pause();return;}
  if(isYouTubeFrame(element)){controlYouTube(element,'pauseVideo');return;}
  if(!element.isConnected||element.src==='about:blank')return;
  const original=element.src,button=document.createElement('button');button.type='button';button.className='reel-player reel-load-button';button.textContent='Play video';button.setAttribute('aria-label','Play video');
  element.src='about:blank';element.replaceWith(button);
  button.addEventListener('click',()=>{element.src=original;button.replaceWith(element);});
 }
 function clearActive(element){if(activeMedia!==element&&audibleMedia!==element)return;if(activeMedia===element)activeMedia=null;if(audibleMedia===element)audibleMedia=null;applySoundPreference();}
 function claimPlayback(element,manual=false){
  if(!eligible(element))return true;
  const currentRatio=ratios.get(activeMedia)||0;
  if(!manual&&activeMedia&&activeMedia!==element&&visible.get(activeMedia)!==false&&currentRatio>=0.5)return false;
  for(const media of tracked){if(media===element)continue;if(media.tagName==='VIDEO')media.pause();else if(isYouTubeFrame(media))controlYouTube(media,'pauseVideo');}
  if(audibleMedia&&audibleMedia!==element)audibleMedia=null;
  activeMedia=element;
  applySoundPreference();
  return true;
 }
 function bestAutomaticCandidate(){
  const minimum=sessionRoot?0.5:0.6,all=[...tracked].filter(media=>(!sessionRoot||inSession(media))&&(ratios.get(media)||0)>=minimum&&(isFeedVideo(media)||media?.classList?.contains?.('reel-player')||isYouTubeFrame(media)));
  if(!all.length)return null;
  const activeRatio=ratios.get(activeMedia)||0,candidates=sessionRoot&&activeMedia&&activeRatio<=0.5&&all.length>1?all.filter(media=>media!==activeMedia):all;
  const highest=Math.max(...candidates.map(media=>ratios.get(media)||0)),ties=candidates.filter(media=>Math.abs((ratios.get(media)||0)-highest)<0.001);
  if(ties.length===1||!sessionRoot||!activeMedia)return ties[0]||null;
  const order=[...sessionRoot.querySelectorAll('video,iframe.reel-player')],activeIndex=order.indexOf(activeMedia);
  const directional=ties.filter(media=>sessionDirection>=0?order.indexOf(media)>activeIndex:order.indexOf(media)<activeIndex);
  return directional.sort((a,b)=>sessionDirection>=0?order.indexOf(a)-order.indexOf(b):order.indexOf(b)-order.indexOf(a))[0]||ties[0]||null;
 }
 function playCandidate(candidate){
  if(!candidate||document.hidden)return;
  if(isYouTubeFrame(candidate)){controlYouTube(candidate,'playVideo');return;}
  if(candidate.tagName==='VIDEO')candidate.play().catch(error=>{
   // Only the browser refusing sound without a tap (NotAllowedError) turns the member's sound off. A play() cut short by a
   // quick swipe or a new source (AbortError) is not a refusal (owner 2026-11-20: "sound still goes off on the Roll
   // videos after a couple of videos"): it keeps the sound and retries below.
   if(audibleMedia===candidate&&error?.name==='NotAllowedError'){audibleMedia=null;soundChoice=false;applySoundPreference();candidate.play().catch(()=>{});globalThis.dispatchEvent?.(new CustomEvent('danzstak:media-sound-blocked',{detail:{media:candidate}}));}
   // Fix-it 18: a play() interrupted by a reload/pause (AbortError) used to leave the chosen video stuck paused. Retry once while it is still the visible choice.
   else setTimeout(()=>{if(activeMedia===candidate&&candidate.paused&&!document.hidden&&(ratios.get(candidate)||0)>=0.5)candidate.play().catch(()=>{});},250);
  });
 }
 // Owner 12 Dec ("when I touch outside the box I should be able to position the window"): while a music news video plays in
 // its YouTube frame, scrolling never starts a member video, so its sound can't stop the news video. They start again when it stops.
 let outsidePlayer=false;
 function reconcilePlayback(){
  if(outsidePlayer||document.hidden||(!sessionRoot&&!mutedAutoplayEnabled()))return;
  const activeRatio=ratios.get(activeMedia)||0;
  if(activeMedia&&inSession(activeMedia)&&activeRatio<=0.5){pause(activeMedia);clearActive(activeMedia);}
  else if(activeMedia&&visible.get(activeMedia)!==false&&activeRatio>=0.5)return;
  const candidate=bestAutomaticCandidate();
  if(!candidate)return;
  if(!claimPlayback(candidate))return;
  if(dataSaverEnabled())return;
  if(wantsSound(candidate)){audibleMedia=candidate;applySoundPreference();}
  playCandidate(candidate);
 }
 const observer=new IntersectionObserver(entries=>{
  for(const entry of entries){const ratio=entry.isIntersecting?entry.intersectionRatio:0,inView=ratio>=thresholdFor(entry.target);ratios.set(entry.target,ratio);visible.set(entry.target,inView);if(!inView){manualPlayback.delete(entry.target);pause(entry.target);clearActive(entry.target);continue;}if(entry.target.tagName!=='VIDEO'||document.hidden)continue;const feedVideo=isFeedVideo(entry.target);if(feedVideo&&dataSaverEnabled())continue;entry.target.preload=feedVideo?'auto':'metadata';if(entry.target.readyState===0)entry.target.load?.();}
  reconcilePlayback();
 }, {threshold:[0,0.15,0.5,0.6,1]});
 function track(element){if(!eligible(element)||tracked.has(element))return;ensureAudioControl(element);tracked.add(element);observer.observe(element);if(isYouTubeFrame(element))listenToYouTube(element);if(element.tagName==='VIDEO'){element.muted=true;if(element.dataset?.visibilityPrepared!=='1'){if(element.dataset)element.dataset.visibilityPrepared='1';prepareVideoPreview(element);element.addEventListener('play',()=>{const manual=manualPlayback.has(element);if(manual){outsidePlayer=false;globalThis.dispatchEvent?.(new CustomEvent('danzstak:feed-sound'));}manualPlayback.delete(element);if(document.hidden||(ratios.get(element)||0)<thresholdFor(element)){element.pause();clearActive(element);return;}if(!claimPlayback(element,manual)){element.pause();return;}if(!outsidePlayer&&wantsSound(element)&&audibleMedia!==element){audibleMedia=element;applySoundPreference();}});}}}
 function added(root){
  // New media start muted. Media that is only moved keeps its sound: The Roll moves itself to <body> for full screen,
  // and re-muting it there turned the member's sound off (T0-A3).
  if(root?.tagName==='VIDEO'&&eligible(root)&&!tracked.has(root))root.muted=true;
  root.querySelectorAll?.('video').forEach(video=>{if(eligible(video)&&!tracked.has(video))video.muted=true;});
  if(eligible(root))track(root);root.querySelectorAll?.('video,iframe.reel-player').forEach(track);
  updateYouTubeSound();
 }
 function removed(root){for(const media of [...tracked])if((media===root||root.contains?.(media))&&!media.isConnected){if(media.tagName==='VIDEO')media.pause();observer.unobserve(media);tracked.delete(media);clearActive(media);}}
 added(document.body);
 applySoundPreference();
 new MutationObserver(records=>{for(const record of records){record.removedNodes.forEach(removed);record.addedNodes.forEach(added);}}).observe(document.body,{childList:true,subtree:true});
 globalThis.addEventListener?.('message',event=>{
  if(event.origin!=='https://www.youtube-nocookie.com'&&event.origin!=='https://www.youtube.com')return;
  const frame=[...tracked].find(item=>isYouTubeFrame(item)&&item.contentWindow===event.source);
  if(!frame)return;
  let payload=event.data;try{if(typeof payload==='string')payload=JSON.parse(payload);}catch{return;}
  if(payload?.event==='onStateChange'&&Number(payload.info)===0){globalThis.dispatchEvent?.(new CustomEvent('danzstak:media-ended',{detail:{media:frame}}));return;}
  if(payload?.event!=='infoDelivery'||typeof payload.info?.muted!=='boolean'||applyingSound)return;
  if(payload.info.muted===(frame!==audibleMedia))return;
  saveSoundPreference(!payload.info.muted,frame);
 });
 function startSession(root,preferred,{sound=true}={}){
  if(!root)return false;
  if(sessionRoot&&sessionRoot!==root)endSession(sessionRoot);
  sessionRoot=root;sessionAllowsSound=Boolean(sound);sessionScrollTop=root.scrollTop||0;sessionDirection=1;
  root.addEventListener('scroll',sessionScrolled,{passive:true});
  const candidate=preferred&&root.contains(preferred)?preferred:bestAutomaticCandidate();
  if(!candidate)return false;
  ratios.set(candidate,1);visible.set(candidate,true);claimPlayback(candidate,true);audibleMedia=wantsSound(candidate)?candidate:null;applySoundPreference();playCandidate(candidate);return true;
 }
 function sessionScrolled(event){
  if(event.currentTarget!==sessionRoot)return;
  const next=sessionRoot.scrollTop||0;if(Math.abs(next-sessionScrollTop)>1)sessionDirection=next>sessionScrollTop?1:-1;sessionScrollTop=next;
  cancelAnimationFrame(sessionFrame);sessionFrame=requestAnimationFrame(reconcilePlayback);
 }
 function endSession(root){
  if(root&&root!==sessionRoot)return;
  if(sessionRoot)sessionRoot.removeEventListener('scroll',sessionScrolled);
  cancelAnimationFrame(sessionFrame);sessionRoot=null;sessionAllowsSound=true;pauseAll();
 }
 function pauseAll(){for(const media of [...tracked])pause(media);activeMedia=null;audibleMedia=null;applySoundPreference();}
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseAll();});
 globalThis.addEventListener?.('pagehide',pauseAll);
 globalThis.addEventListener?.('blur',pauseAll);
 // Owner 11 Dec ("When I push play on one video it should stop the other video"): an outside player (a music news video
 // in its YouTube frame) starting pauses every member video, and they don't take the sound back until it stops.
 globalThis.addEventListener?.('danzstak:outside-player',event=>{outsidePlayer=Boolean(event.detail?.playing);if(outsidePlayer)pauseAll();});
 globalThis.addEventListener?.('danzstak:message-drawer',event=>{if(event.detail?.open)pauseAll();});
 globalThis.addEventListener?.('danzstak:notification-drawer',event=>{if(event.detail?.open)pauseAll();});
 document.addEventListener('click',event=>{if(event.target?.closest?.('[data-feature],#messagesNav,.mobile-menu-control'))pauseAll();},true);
 globalThis.danzstakMediaCoordinator={pauseAll,autoplayEnabled:mutedAutoplayEnabled,startSession,endSession,reconcile:reconcilePlayback};
})();
