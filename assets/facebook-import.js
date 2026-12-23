"use strict";
(() => {
  const API='https://api.danzstak.com',MAX_MEDIA=100*1024*1024,MAX_FILE=2*1024*1024*1024;
  let dialog=null,activeWorker=null,loaded=null,running=false,stopping=false,changed=false,trigger=null,onDone=null,pick=null;
  const selected=new Set(),profileFields=new Set(),sharedApprovals=new Set(),missingMediaApprovals=new Set(),itemAudiences=new Map();
  function node(tag,text,className){const el=document.createElement(tag);if(text)el.textContent=text;if(className)el.className=className;return el;}
  async function importFetch(url,options={},timeoutMs=15000){const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);try{return await fetch(url,{...options,signal:controller.signal});}catch(error){if(error?.name==='AbortError')throw Error('The import took too long. Completed items are kept; check your connection and retry.');throw Error('DanzStak cannot continue the import right now. Completed items are kept; check your connection and retry.');}finally{clearTimeout(timer);}}
  function importUploadDeadline(byteLength){return Math.max(120000,Math.ceil((Number(byteLength)||0)/(64*1024))*1000);}
  async function request(path,body){const response=await importFetch(API+path,{method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const data=await response.json().catch(()=>({}));if(!response.ok)throw Error(data.error||(response.status===401?'Your session expired. Sign in again before importing.':'The import could not be saved. You can retry safely.'));return data;}
  async function digest(text){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)))].map(x=>x.toString(16).padStart(2,'0')).join('');}
  function build(){
    dialog=node('dialog',null,'facebook-import-dialog');dialog.setAttribute('aria-labelledby','facebookImportTitle');
    dialog.innerHTML='<header><h2 id="facebookImportTitle">Import from Facebook</h2><button type="button" data-close aria-label="Close Facebook import">×</button></header><p>Bring your own profile, posts, photos, and videos to DanzStak. Your Facebook password is never needed here.</p><details class="facebook-import-help"><summary>How to get your export</summary><p>In Facebook Accounts Center, open Your information and permissions, then Download or Export your information. Export to your device in <strong>JSON format</strong>, including your posts, profile, and media. Download the ZIP when it is ready. Facebook splits a big download into several .zip files, so pick all of them at once. They are read on this device and only the posts you choose are uploaded.</p><p class="facebook-import-limit"><strong>Each file must be smaller than 2 GB.</strong> <span>Ask Facebook for 3 to 5 years of data. If you post a lot, choose fewer years.</span></p><p>Importing makes a copy. DanzStak does not change or close your Facebook account.</p></details><label class="facebook-import-file">Choose your export<input type="file" accept=".zip,.json,application/zip,application/x-zip-compressed,application/json,application/octet-stream" multiple></label><p class="facebook-import-hint">Each file must be smaller than 2 GB. On Facebook, Instagram and the others, open Download your information and choose JSON and 3 to 5 years, or fewer if you post a lot.</p><p class="facebook-import-status" role="status" aria-live="polite"></p><section class="facebook-import-preview" hidden><h3>Review before importing</h3><p>Imported posts start as <strong>Just me</strong>. Choose Friends or Public only when you want other people to see the selected copies. Original post dates are kept and existing imports are skipped automatically.</p><label class="facebook-import-audience">Audience for imported posts<select data-audience><option value="private" selected>Just me</option><option value="friends">Friends</option><option value="public">Public</option></select></label><p>For a shared post from another source, DanzStak asks before importing it and preserves the source link. An external image can only be copied when Facebook included the actual image file in your export.</p><fieldset class="facebook-import-profile"><legend>Profile details (optional)</legend></fieldset><div class="facebook-import-date-range" aria-labelledby="facebookImportDateRange"><strong id="facebookImportDateRange">Select posts by date (optional)</strong><label>From<input type="date" data-date-from></label><label>Through<input type="date" data-date-to></label><button type="button" data-select-range>Select date range</button></div><div class="facebook-import-selection"><button type="button" data-all>Select all posts</button><button type="button" data-none>Clear selection</button><span data-count></span></div><div class="facebook-import-items"></div><div class="facebook-import-bulk" data-bulk-shared hidden><label class="facebook-import-shared"><input type="checkbox" data-all-shared><span>Include every shared post and keep the link to its source</span></label><button type="button" data-drop-shared>Leave shared posts out</button></div><div class="facebook-import-bulk" data-bulk-missing hidden><label class="facebook-import-missing"><input type="checkbox" data-all-missing><span>Import posts with a missing photo or video as text only</span></label><button type="button" data-drop-missing>Leave those posts out</button></div><label class="facebook-import-certification"><input type="checkbox" data-cert><span>I created the selected content and any uploaded media, including music in videos. Shared-source links remain attributed to their original source.</span></label><div class="facebook-import-actions"><button type="button" data-stop hidden>Stop after current item</button><button type="button" class="primary" data-import disabled>Import selected</button></div><p class="facebook-import-why" role="status" hidden></p></section>';
    document.body.appendChild(dialog);
    const file=dialog.querySelector('input[type=file]');file.addEventListener('change',()=>readAll([...(file.files||[])]));
    dialog.querySelector('[data-close]').addEventListener('click',close);
    dialog.addEventListener('cancel',event=>{if(running){event.preventDefault();stop();}});
    dialog.addEventListener('close',()=>{activeWorker?.terminate();activeWorker=null;loaded=null;selected.clear();profileFields.clear();sharedApprovals.clear();missingMediaApprovals.clear();itemAudiences.clear();const after=onDone,sorted=pick;onDone=null;pick=null;if((changed||sorted)&&after){trigger?.focus();after();}else if(changed)location.reload();else trigger?.focus();});
    dialog.querySelector('[data-cert]').addEventListener('change',update);
    dialog.querySelector('[data-all]').addEventListener('click',()=>{loaded?.items.forEach((_,i)=>selected.add(i));renderItems();update();});
    dialog.querySelector('[data-none]').addEventListener('click',()=>{selected.clear();renderItems();update();});
    dialog.querySelector('[data-select-range]').addEventListener('click',selectDateRange);
    // Owner 2026-12-23: with 67 shared posts chosen, Import stayed grey until each one was opened and ticked by hand. One tap
    // now answers for all of them, and the line under the button says what is still missing.
    for(const [name,flag,approvals] of [['shared','sharedSource',sharedApprovals],['missing','missingMedia',missingMediaApprovals]]){
      const chosen=()=>[...selected].filter(i=>loaded?.items[i]?.[flag]);
      dialog.querySelector('[data-all-'+name+']').addEventListener('change',event=>{for(const i of chosen())event.target.checked?approvals.add(i):approvals.delete(i);renderItems();update();});
      dialog.querySelector('[data-drop-'+name+']').addEventListener('click',()=>{for(const i of chosen())selected.delete(i);renderItems();update();});
    }
    dialog.querySelector('[data-import]').addEventListener('click',run);
    dialog.querySelector('[data-stop]').addEventListener('click',stop);
  }
  const status=message=>{dialog.querySelector('.facebook-import-status').textContent=message;};
  function allowFileRetry(){const input=dialog?.querySelector('input[type=file]');if(input)input.value='';}
  function close(){if(running){stop();return;}dialog.close();}
  function stop(){stopping=true;dialog.querySelector('[data-stop]').disabled=true;status('Stopping after the current item finishes. Completed imports are kept.');}
  function selectDateRange(){
    if(!loaded?.items.length)return;
    const from=dialog.querySelector('[data-date-from]').value,to=dialog.querySelector('[data-date-to]').value;
    if(!from&&!to){status('Choose a From or Through date, then select the date range.');return;}
    if(from&&to&&from>to){status('The From date must be before the Through date.');return;}
    selected.clear();
    loaded.items.forEach((item,index)=>{const day=String(item.originalCreatedAt||'').slice(0,10);if(day&&(!from||day>=from)&&(!to||day<=to))selected.add(index);});
    renderItems();update();status(selected.size+' posts selected in that date range. Review each post before importing.');
  }
  function update(){
    const n=selected.size+profileFields.size,certified=dialog.querySelector('[data-cert]').checked,open={};
    for(const [name,flag,approvals] of [['shared','sharedSource',sharedApprovals],['missing','missingMedia',missingMediaApprovals]]){
      const chosen=[...selected].filter(i=>loaded?.items[i]?.[flag]);open[name]=chosen.filter(i=>!approvals.has(i)).length;
      dialog.querySelector('[data-bulk-'+name+']').hidden=!chosen.length;dialog.querySelector('[data-all-'+name+']').checked=Boolean(chosen.length)&&!open[name];
    }
    dialog.querySelector('[data-import]').disabled=running||!n||!certified||open.shared+open.missing>0;
    const review=[];if(open.shared)review.push(open.shared+' shared source'+(open.shared===1?'':'s'));if(open.missing)review.push(open.missing+' missing attachment'+(open.missing===1?'':'s'));
    dialog.querySelector('[data-count]').textContent=selected.size+' posts selected'+(review.length?' · review '+review.join(' and '):'');
    const why=dialog.querySelector('.facebook-import-why'),reason=running?'':!n?'Choose at least one post to import.':open.shared?'Some of these posts were shared from somewhere else. Include them or leave them out above.':open.missing?'Some of these posts are missing a photo or video. Import them as text only or leave them out above.':!certified?'Tick the box above to confirm the content is yours.':'';
    why.textContent=reason;why.hidden=!reason;
  }
  // Big downloads (owner 2026-12-04: "Some accounts are gonna be much bigger than 2.5 gb"): each .zip is opened by its table
  // of contents and only the posts and profile JSON are read; a photo or video is read from the zip only when it is
  // previewed or imported. Facebook splits big downloads into several .zip files, so all of them can be picked at once.
  function loadScript(src){return new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=src;s.onload=resolve;s.onerror=reject;document.head.append(s);});}
  async function libs(){if(!window.fflate)await loadScript('assets/vendor/fflate-0.8.3.js');if(!window.danzstakZipIndex)await loadScript('assets/zip-index.js?v=1');if(!window.DanzStakFacebookImport)await loadScript('assets/facebook-import-core.js?v=4');}
  async function mediaBytes(file){if(file.bytes instanceof Uint8Array)return file.bytes;const lazy=file.bytes;const bytes=lazy&&await window.danzstakZipIndex.extract(lazy.file,lazy.entry,window.fflate.inflateSync);if(!bytes)throw Error('A selected media file could not be read from the export. Clear that item and retry.');return bytes;}
  const mediaSize=file=>file.bytes instanceof Uint8Array?file.bytes.byteLength:(file.bytes?.entry?.originalSize||0);
  async function readAll(files){
    if(!files.length||running)return;
    if(files.some(file=>file.size>=MAX_FILE)){activeWorker?.terminate();activeWorker=null;loaded=null;selected.clear();dialog.querySelector('.facebook-import-preview').hidden=true;allowFileRetry();status('Each file must be smaller than 2 GB. Ask Facebook for fewer years or lower media quality, then choose the files again.');return;}
    const head=async file=>new Uint8Array(await file.slice(0,4).arrayBuffer());
    const zips=[];for(const file of files){const b=await head(file);if(b[0]===0x50&&b[1]===0x4b)zips.push(file);}
    // One small file (or a JSON) still goes through the reader as before.
    if(files.length===1&&(!zips.length||files[0].size<=64*1024*1024))return read(files[0]);
    activeWorker?.terminate();activeWorker=null;selected.clear();profileFields.clear();sharedApprovals.clear();missingMediaApprovals.clear();itemAudiences.clear();loaded=null;
    dialog.querySelector('.facebook-import-preview').hidden=true;dialog.querySelector('[data-cert]').checked=false;
    status('Reading your export on this device. Nothing has been uploaded.');
    try{
      await libs();const api=window.DanzStakFacebookImport,entries=[];let opened=0,photos=0;
      for(const file of files){
        if(!zips.includes(file)){const name=file.name.toLowerCase().endsWith('.json')?file.name:file.name+'.json';entries.push({name:name.split(/[\\/]/).pop(),bytes:new Uint8Array(await file.arrayBuffer())});continue;}
        const index=await window.danzstakZipIndex.open(file);
        if(!index){allowFileRetry();status('One of the .zip files could not be opened. Download it again from Facebook, then choose the files again.');return;}
        opened++;
        for(const entry of index){
          const name=api.pathOf(entry.name);if(!name)continue;const lower=name.toLowerCase(),filename=lower.split('/').pop();
          if(lower.endsWith('.json')){if(!/^(?:posts(?:_\d+)?|your_posts[^/]*|profile(?:_information)?(?:_\d+)?)\.json$/.test(filename))continue;const bytes=await window.danzstakZipIndex.extract(file,entry,window.fflate.inflateSync);if(bytes)entries.push({name,bytes});}
          else if(api.mediaType(name)){entries.push({name,bytes:{file,entry}});photos++;}
        }
        status('Reading your export on this device… '+opened+' of '+zips.length+' .zip files. Nothing has been uploaded.');
      }
      const result=api.normalize(entries);
      if(!result.documents){allowFileRetry();status((photos?'These files hold '+photos+' photos and videos but no posts. Pick all the .zip files Facebook sent; the posts are usually in the smallest one.':'No supported posts or profile JSON was found. Request a Facebook export in JSON format.'));return;}
      loaded=result;if(pick)result.items.forEach((item,index)=>{if(pick(item))selected.add(index);}); // Sigmund's sort chose these
      render();
    }catch(error){allowFileRetry();status((error?.message||'The selected files could not be read.')+' Choose the export again after fixing it.');}
  }
  async function read(file){
    if(!file||running)return;activeWorker?.terminate();selected.clear();profileFields.clear();sharedApprovals.clear();missingMediaApprovals.clear();itemAudiences.clear();loaded=null;
    dialog.querySelector('.facebook-import-preview').hidden=true;dialog.querySelector('[data-cert]').checked=false;
    // Every .zip over 64 MB is read by its table of contents (readAll), so a file this big here is no export.
    if(file.size>64*1024*1024){allowFileRetry();status('That file is not a Facebook export. Choose the .zip file Facebook sent you.');return;}
    status('Reading your export on this device. Nothing has been uploaded.');
    const worker=activeWorker=new Worker('assets/facebook-import-worker.js');
    const timeout=setTimeout(()=>{if(activeWorker===worker){worker.terminate();activeWorker=null;allowFileRetry();status('Reading took too long. Try a smaller export, then choose it again.');}},30000+Math.ceil(file.size/(4*1024*1024))*1000);
    worker.onerror=()=>{clearTimeout(timeout);if(activeWorker!==worker)return;worker.terminate();activeWorker=null;allowFileRetry();status('The export reader could not start. Update DanzStak, then choose the export again.');};
    worker.onmessage=event=>{clearTimeout(timeout);if(activeWorker!==worker)return;worker.terminate();activeWorker=null;if(!event.data.ok){allowFileRetry();status(event.data.error+' Choose the export again after fixing it.');return;}loaded=event.data.result;if(pick)loaded.items.forEach((item,index)=>{if(pick(item))selected.add(index);});render();};
    try{const buffer=await file.arrayBuffer();if(activeWorker===worker)worker.postMessage({name:file.name,buffer},[buffer]);}catch{clearTimeout(timeout);worker.terminate();activeWorker=null;allowFileRetry();status('The selected file could not be read. Choose the export again.');}
  }
  function render(){
    dialog.querySelector('.facebook-import-preview').hidden=false;
    const fields=dialog.querySelector('.facebook-import-profile');fields.replaceChildren(node('legend','Profile details (optional)'));
    const names={name:'Display name',bio:'Bio',location:'Location',work:'Work'};
    for(const [key,value] of Object.entries(loaded.profile)){const label=node('label'),checkbox=node('input');checkbox.type='checkbox';checkbox.dataset.profileField=key;checkbox.addEventListener('change',()=>{checkbox.checked?profileFields.add(key):profileFields.delete(key);update();});label.append(checkbox,node('span',names[key]+': '+value));fields.append(label);}
    fields.hidden=!Object.keys(loaded.profile).length;renderItems();update();
    const skipped=Object.values(loaded.warnings).reduce((a,b)=>a+b,0);status('Found '+loaded.items.length+' posts or media attachments. Nothing has been uploaded.'+(skipped?' '+skipped+' unsupported, missing, or invalid items were skipped.':''));
  }
  function renderItems(){
    const list=dialog.querySelector('.facebook-import-items');list.replaceChildren();
    if(!loaded?.items.length){list.append(node('p','No supported posts were found in this export.'));return;}
    const show=(start=0)=>{for(let i=start;i<Math.min(start+100,loaded.items.length);i++){
      const item=loaded.items[i],row=node('div',null,'facebook-import-item'),checkbox=node('input');checkbox.type='checkbox';checkbox.checked=selected.has(i);checkbox.setAttribute('aria-label','Import post from '+new Date(item.originalCreatedAt).toLocaleDateString()+': '+item.content.slice(0,70));checkbox.addEventListener('change',()=>{checkbox.checked?selected.add(i):selected.delete(i);update();});
      const details=node('details'),summary=node('summary',new Date(item.originalCreatedAt).toLocaleDateString()+' · '+item.content.slice(0,100));details.append(summary,node('p',item.content));
      const audienceLabel=node('label',null,'facebook-import-item-audience'),audienceSelect=node('select');audienceLabel.append(node('span','Audience'),audienceSelect);for(const [value,label] of [['','Use import default'],['public','Public'],['friends','Friends'],['private','Just me']]){const option=node('option',label);option.value=value;audienceSelect.append(option);}audienceSelect.value=itemAudiences.get(i)||'';audienceSelect.addEventListener('change',()=>{audienceSelect.value?itemAudiences.set(i,audienceSelect.value):itemAudiences.delete(i);});details.append(audienceLabel);
      if(item.sharedSource){const shared=node('label',null,'facebook-import-shared');const approval=node('input');approval.type='checkbox';approval.checked=sharedApprovals.has(i);approval.setAttribute('aria-label','Include shared source from '+item.sharedSource.title);approval.addEventListener('change',()=>{approval.checked?sharedApprovals.add(i):sharedApprovals.delete(i);update();});const copy=node('span');copy.append(node('strong','Shared from '+item.sharedSource.title),node('span',' Include this post and preserve the original source link. The external image is copied only when its file is included in your export.'));shared.append(approval,copy);details.append(shared);}
      if(item.missingMedia){const missing=node('label',null,'facebook-import-missing');const approval=node('input');approval.type='checkbox';approval.checked=missingMediaApprovals.has(i);approval.setAttribute('aria-label','Import this post without its missing attachment');approval.addEventListener('change',()=>{approval.checked?missingMediaApprovals.add(i):missingMediaApprovals.delete(i);update();});const copy=node('span');copy.append(node('strong','Attachment missing from the Facebook export'),node('span',' Import this post as text only. To keep the photo or video, request another Facebook export that includes media.'));missing.append(approval,copy);details.append(missing);}
      if(item.mediaPath){details.append(node('p',(item.mediaType.startsWith('video/')?'Video: ':'Photo: ')+item.mediaPath));const preview=node('button','Preview media');preview.type='button';preview.addEventListener('click',async()=>{const file=loaded.media.find(m=>m.name===item.mediaPath);if(!file)return;const url=URL.createObjectURL(new Blob([await mediaBytes(file)],{type:file.type})),media=node(file.type.startsWith('video/')?'video':'img');media.src=url;if(media.tagName==='VIDEO'){media.controls=true;media.preload='metadata';media.setAttribute('aria-label','Selected Facebook export video');}else media.alt='Selected Facebook export photo';media.addEventListener('load',()=>URL.revokeObjectURL(url),{once:true});dialog.addEventListener('close',()=>URL.revokeObjectURL(url),{once:true});preview.replaceWith(media);});details.append(preview);}
      row.append(checkbox,details);list.append(row);
    }if(start+100<loaded.items.length){const more=node('button','Show more posts');more.type='button';more.addEventListener('click',()=>{more.remove();show(start+100);});list.append(more);}};show();
  }
  async function upload(item){
    if(!item.mediaPath)return {};
    const file=loaded.media.find(m=>m.name===item.mediaPath);if(!file||mediaSize(file)>MAX_MEDIA)throw Error('A selected media file is missing or larger than 100 MB. Clear that item and retry.');
    const ticket=await request('/stories',{contentType:file.type,purpose:'post'});
    const uploaded=await importFetch(ticket.uploadUrl,{method:'PUT',headers:{'Content-Type':file.type},body:new Blob([await mediaBytes(file)],{type:file.type})},importUploadDeadline(mediaSize(file)));if(!uploaded.ok)throw Error('Media upload failed. Completed imports are kept; retry when the connection is stable.');
    return {mediaKey:ticket.mediaKey,mediaType:file.type.startsWith('video/')?'video':'image'};
  }
  async function run(){
    if(running||!loaded||!dialog.querySelector('[data-cert]').checked||(!selected.size&&!profileFields.size))return;
    running=true;stopping=false;const controls=[...dialog.querySelectorAll('input,button')];controls.forEach(el=>el.disabled=true);const stopButton=dialog.querySelector('[data-stop]');stopButton.hidden=false;stopButton.disabled=false;dialog.querySelector('.facebook-import-why').hidden=true;dialog.querySelector('.facebook-import-status').scrollIntoView({block:'center'});let imported=0,duplicates=0,skipped=0;
    try{
      const chosen=[...selected];for(let index=0;index<chosen.length;index++){
        if(stopping)break;const i=chosen[index],item=loaded.items[i];status('Importing '+(index+1)+' of '+chosen.length+'…');
        const mediaFile=item.mediaPath?loaded.media.find(file=>file.name===item.mediaPath):null;
        const content=item.sharedSource?item.content+'\n\nShared source: '+item.sharedSource.url:item.content;
        // One video over the upload limit, or one post too long with its link, never stops the rest.
        if((mediaFile&&mediaSize(mediaFile)>MAX_MEDIA)||content.length>5000){skipped++;selected.delete(i);continue;}
        const mediaHash=mediaFile?[...new Uint8Array(await crypto.subtle.digest("SHA-256",await mediaBytes(mediaFile)))].map(x=>x.toString(16).padStart(2,"0")).join(""):"";
        const importKey=await digest(JSON.stringify([item.identity,mediaHash])),base={importSource:'facebook',importKey};const check=await request('/secure-posts',{...base,importCheckOnly:true});
        if(check.exists){duplicates++;selected.delete(i);continue;}
        const media=await upload(item),audience=itemAudiences.get(i)||dialog.querySelector('[data-audience]').value;const result=await request('/secure-posts',{...base,content,originalCreatedAt:item.originalCreatedAt,originalContentCertified:true,audience,...media});
        if(result.deduplicated)duplicates++;else{imported++;changed=true;}selected.delete(i);
      }
      if(!stopping&&profileFields.size){const changes=Object.fromEntries([...profileFields].map(key=>[key,loaded.profile[key]]));await request('/profiles',changes);profileFields.clear();changed=true;}
      const audienceLabel=dialog.querySelector('[data-audience]').selectedOptions[0].textContent;status((stopping?'Stopped. ':'Finished. ')+imported+' posts imported as '+audienceLabel+'. '+duplicates+' duplicates skipped.'+(skipped?' '+skipped+' left out: a video over 100 MB or a post that is too long.':'')+(selected.size?' '+selected.size+' posts remain selected.':'')+' Close this window to refresh your profile.');
    }catch(error){status(error.message+' '+imported+' posts were imported; retrying will skip completed items.');}
    finally{running=false;controls.forEach(el=>el.disabled=false);stopButton.hidden=true;dialog.querySelectorAll("[data-profile-field]").forEach(field=>{field.checked=profileFields.has(field.dataset.profileField);});renderItems();update();}
  }
  // Opened from Write it with AI: the download already picked there is read at once, and onDone keeps that screen's words
  // (nothing is reloaded under an unsaved draft).
  window.openDanzStakFacebookImport=(button,{files=[],done=null,pick:chosen=null}={})=>{if(!dialog)build();onDone=done;pick=chosen;trigger=button||document.activeElement;changed=false;dialog.querySelector('input[type=file]').value='';dialog.querySelector('.facebook-import-preview').hidden=true;status('Your export stays on this device until you choose items and press Import selected.');dialog.showModal();if(files.length)void readAll([...files]);};
})();
