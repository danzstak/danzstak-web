// Made by scripts/make-i18n-split.cjs from assets/i18n.js: the translator without any language's words (those are in
// i18n-words.<code>.js, which i18n-pick.js loads). Do not edit; change i18n.js and run the script.
"use strict";
// AI limits (owner 2026-12-07: 3 uses, each opens again 24 hours after it was made). The server says the wait in hours
// and minutes (ai-limits.mjs limitMessage); these patterns put it in the member's language, and danzstakAiWait writes the
// same line from the time the next use opens.
(() => {
 const p=window.danzstakPatterns||(window.danzstakPatterns={});
 const pats={
  it:[["You've used this 3 times in 24 hours. The next one opens in {} h {} min.","L'hai usato 3 volte in 24 ore. Il prossimo si apre tra {0} h {1} min."],["You've used this 3 times in 24 hours. The next one opens in {} min.","L'hai usato 3 volte in 24 ore. Il prossimo si apre tra {0} min."]],
  fr:[["You've used this 3 times in 24 hours. The next one opens in {} h {} min.","Tu l'as utilisé 3 fois en 24 heures. Le prochain s'ouvre dans {0} h {1} min."],["You've used this 3 times in 24 hours. The next one opens in {} min.","Tu l'as utilisé 3 fois en 24 heures. Le prochain s'ouvre dans {0} min."]],
  es:[["You've used this 3 times in 24 hours. The next one opens in {} h {} min.","Lo usaste 3 veces en 24 horas. El siguiente se abre en {0} h {1} min."],["You've used this 3 times in 24 hours. The next one opens in {} min.","Lo usaste 3 veces en 24 horas. El siguiente se abre en {0} min."]]
 };
 window.danzstakAiWait=nextAt=>{
  const minutes=Math.max(1,Math.ceil((new Date(nextAt).getTime()-Date.now())/60000)),hours=Math.floor(minutes/60);
  return `You've used this 3 times in 24 hours. The next one opens in ${hours?`${hours} h ${minutes%60} min`:`${minutes} min`}.`;
 };
})();
(() => {
 const supported=new Set((window.danzstakLanguages||[['en','English']]).map(([code])=>code));
 const dictionaries=window.danzstakTranslations||(window.danzstakTranslations={en:{}});
 // The English words i18n.js sets (the other languages' are in their words files).
 {const words=dictionaries.en||(dictionaries.en={}),list=[];
{
 for(const dictionary of [words]){
  const oldExample=dictionary["Example: Liana"];
  if(oldExample)dictionary["Example: Sigmund"]=oldExample.replace(/Liana/g,"Sigmund");
 }
}
{
 const friendDirectoryAliases={"Find friends, answer requests and open SYNC from one place.":"Find friends and see who is online","All friends":"Your friends","Find friends":"Find people","Search people":"Find people","Requests":"Notifications","Type at least 2 letters to find someone.":"Type at least 2 letters.","Wants to be friends":"Friend requests","Request sent":"Requested","Friend":"Friends","No friends match that search.":"No matching members. Check the spelling of their profile name.","No friends are online right now.":"No other users are online right now. Your accepted friends remain listed below.","Online status is unavailable right now.":"Status unavailable","No pending friend requests.":"No new notifications."};
 for(const dictionary of [words])for(const [key,source] of Object.entries(friendDirectoryAliases))dictionary[key]=dictionary[source]||key;
}
 }
 // Templates the translator reads directly, for every language.
 const socialTemplates={
  es:{open:"Abrir el perfil de {name}",reply:"Responder a {name}",view:"Ver la publicación de {name}",audience:"Audiencia de la publicación: {value}",remaining:"Mostrar más publicaciones. Quedan {count}.",photo:"Foto compartida por {name}",video:"Video compartido por {name}",roll:"Video en The Roll de {name}"},
  fr:{open:"Ouvrir le profil de {name}",reply:"Répondre à {name}",view:"Voir la publication de {name}",audience:"Audience de la publication : {value}",remaining:"Afficher plus de publications. {count} restantes.",photo:"Photo partagée par {name}",video:"Vidéo partagée par {name}",roll:"Vidéo dans The Roll de {name}"},
  de:{open:"Profil von {name} öffnen",reply:"{name} antworten",view:"Beitrag von {name} ansehen",audience:"Beitragssichtbarkeit: {value}",remaining:"Mehr Beiträge anzeigen. Noch {count}.",photo:"Von {name} geteiltes Foto",video:"Von {name} geteiltes Video",roll:"Video in The Roll von {name}"},
  pt:{open:"Abrir perfil de {name}",reply:"Responder a {name}",view:"Ver publicação de {name}",audience:"Público da publicação: {value}",remaining:"Mostrar mais publicações. Restam {count}.",photo:"Foto compartilhada por {name}",video:"Vídeo compartilhado por {name}",roll:"Vídeo no The Roll de {name}"},
  it:{open:"Apri il profilo di {name}",reply:"Rispondi a {name}",view:"Visualizza il post di {name}",audience:"Pubblico del post: {value}",remaining:"Mostra altri post. Ne restano {count}.",photo:"Foto condivisa da {name}",video:"Video condiviso da {name}",roll:"Video in The Roll di {name}"},
  ko:{open:"{name} 프로필 열기",reply:"{name}님에게 답글",view:"{name}님의 게시물 보기",audience:"게시물 공개 범위: {value}",remaining:"게시물 더 보기. {count}개 남음.",photo:"{name}님이 공유한 사진",video:"{name}님이 공유한 동영상",roll:"{name}님의 The Roll 동영상"},
  ja:{open:"{name}のプロフィールを開く",reply:"{name}に返信",view:"{name}の投稿を見る",audience:"投稿の公開範囲：{value}",remaining:"投稿をさらに表示。残り{count}件。",photo:"{name}が共有した写真",video:"{name}が共有した動画",roll:"{name}のThe Roll動画"},
  "zh-Hans":{open:"打开{name}的个人资料",reply:"回复{name}",view:"查看{name}的帖子",audience:"帖子可见范围：{value}",remaining:"显示更多帖子。还剩{count}篇。",photo:"{name}分享的照片",video:"{name}分享的视频",roll:"{name}在The Roll中的视频"},
  "zh-Hant":{open:"開啟{name}的個人檔案",reply:"回覆{name}",view:"查看{name}的貼文",audience:"貼文可見範圍：{value}",remaining:"顯示更多貼文。還剩{count}篇。",photo:"{name}分享的相片",video:"{name}分享的影片",roll:"{name}在The Roll中的影片"},
  fil:{open:"Buksan ang profile ni {name}",reply:"Tumugon kay {name}",view:"Tingnan ang post ni {name}",audience:"Audience ng post: {value}",remaining:"Magpakita pa ng mga post. {count} ang natitira.",photo:"Larawang ibinahagi ni {name}",video:"Video na ibinahagi ni {name}",roll:"Video sa The Roll ni {name}"},
  hi:{open:"{name} की प्रोफ़ाइल खोलें",reply:"{name} को जवाब दें",view:"{name} की पोस्ट देखें",audience:"पोस्ट दर्शक: {value}",remaining:"और पोस्ट दिखाएँ। {count} बाकी।",photo:"{name} द्वारा साझा की गई फ़ोटो",video:"{name} द्वारा साझा किया गया वीडियो",roll:"{name} का The Roll वीडियो"},
  vi:{open:"Mở trang cá nhân của {name}",reply:"Trả lời {name}",view:"Xem bài viết của {name}",audience:"Đối tượng bài viết: {value}",remaining:"Hiện thêm bài viết. Còn {count}.",photo:"Ảnh do {name} chia sẻ",video:"Video do {name} chia sẻ",roll:"Video trên The Roll của {name}"},
  th:{open:"เปิดโปรไฟล์ของ {name}",reply:"ตอบกลับ {name}",view:"ดูโพสต์ของ {name}",audience:"ผู้ชมโพสต์: {value}",remaining:"แสดงโพสต์เพิ่มเติม เหลือ {count} โพสต์",photo:"รูปภาพที่แชร์โดย {name}",video:"วิดีโอที่แชร์โดย {name}",roll:"วิดีโอใน The Roll จาก {name}"},
  id:{open:"Buka profil {name}",reply:"Balas {name}",view:"Lihat postingan {name}",audience:"Pemirsa postingan: {value}",remaining:"Tampilkan postingan lainnya. Tersisa {count}.",photo:"Foto yang dibagikan oleh {name}",video:"Video yang dibagikan oleh {name}",roll:"Video di The Roll dari {name}"}
 };
 const commentTemplates={
  es:{replying:"Respondiendo a {name}",cancelReply:"Cancelar respuesta a {name}"},fr:{replying:"Réponse à {name}",cancelReply:"Annuler la réponse à {name}"},de:{replying:"Antwort an {name}",cancelReply:"Antwort an {name} abbrechen"},pt:{replying:"Respondendo a {name}",cancelReply:"Cancelar resposta a {name}"},it:{replying:"Risposta a {name}",cancelReply:"Annulla la risposta a {name}"},ko:{replying:"{name}님에게 답글",cancelReply:"{name}님에게 답글 취소"},ja:{replying:"{name}に返信中",cancelReply:"{name}への返信をキャンセル"},"zh-Hans":{replying:"正在回复{name}",cancelReply:"取消回复{name}"},"zh-Hant":{replying:"正在回覆{name}",cancelReply:"取消回覆{name}"},fil:{replying:"Tumutugon kay {name}",cancelReply:"Kanselahin ang tugon kay {name}"},hi:{replying:"{name} को जवाब",cancelReply:"{name} को जवाब रद्द करें"},vi:{replying:"Đang trả lời {name}",cancelReply:"Hủy trả lời {name}"},th:{replying:"กำลังตอบกลับ {name}",cancelReply:"ยกเลิกการตอบกลับ {name}"},id:{replying:"Membalas {name}",cancelReply:"Batalkan balasan kepada {name}"}
 };
 const memberCountLabels={es:n=>`Resultados: ${n}.`,fr:n=>`Résultats : ${n}.`,de:n=>`Ergebnisse: ${n}.`,pt:n=>`Resultados: ${n}.`,it:n=>`Risultati: ${n}.`,ko:n=>`검색 결과: ${n}명.`,ja:n=>`検索結果：${n}件。`,"zh-Hans":n=>`结果：${n}。`,"zh-Hant":n=>`結果：${n}。`,fil:n=>`Mga resulta: ${n}.`,hi:n=>`नतीजे: ${n}।`,vi:n=>`Kết quả: ${n}.`,th:n=>`ผลลัพธ์: ${n}`,id:n=>`Hasil: ${n}.`};
 const viewCountLabels={es:n=>`${n} ${n===1?'vista':'vistas'}`,fr:n=>`${n} vue${n===1?'':'s'}`,de:n=>`${n} ${n===1?'Aufruf':'Aufrufe'}`,pt:n=>`${n} ${n===1?'visualização':'visualizações'}`,it:n=>`${n} ${n===1?'visualizzazione':'visualizzazioni'}`,ko:n=>`조회 ${n}회`,ja:n=>`${n}回表示`,"zh-Hans":n=>`${n}次浏览`,"zh-Hant":n=>`${n}次瀏覽`,fil:n=>`${n} ${n===1?'view':'mga view'}`,hi:n=>`${n} बार देखा गया`,vi:n=>`${n} lượt xem`,th:n=>`ดู ${n} ครั้ง`,id:n=>`${n} kali dilihat`};
 const originalText=new WeakMap(),originalAttributes=new WeakMap();
 const excluded='script,style,textarea,[data-no-translate],.post-content,.post-header,.comment,.message:not(.system-message),.profile-bio,.profile-post-card p,.profile-post-meta,.profile-friend-card,.friend-details,.conversation-user,#conversationName,.news-card,.reel-details,.story-viewer-caption,.value,#profileName,#profileHandle,.facebook-import-items,.plan-card h3,.plan-card p';
 // Text inside posts, comments, captions, and member cards is user content and
 // stays untouched. Their aria-label/title attributes are interface copy, so
 // those attributes may be translated while dynamic names remain preserved by
 // the social templates above.
 const attributeExcluded='script,style,[data-no-translate],.post-content,.message:not(.system-message),.profile-bio,.profile-post-card p,.profile-post-meta,.profile-friend-card,.friend-details,.conversation-user,#conversationName,.news-card,.value,#profileName,#profileHandle,.facebook-import-items';
 let queued=false;
 function normalize(code){const raw=String(code||'');if(supported.has(raw))return raw;const lower=raw.toLowerCase();if(/^zh-(?:tw|hk|mo|hant)/.test(lower)&&supported.has('zh-Hant'))return'zh-Hant';if(/^zh/.test(lower)&&supported.has('zh-Hans'))return'zh-Hans';const exact=[...supported].find(value=>value.toLowerCase()===lower);if(exact)return exact;const base=lower.split('-')[0];return supported.has(base)?base:'en';}
 const patternCache={};
 // LANG part 4 (owner 2026-11-25: "These people really don't understand English not a word"): a reply from the API
 // whose words have no translation yet must never show English to a member reading another language. session-guard.js
 // notes every API error line it sees (with its status) in window.danzstakApiErrors; when one of those lines reaches
 // the screen untranslated, it is shown as the plain line for what happened (wrong input, not allowed, gone, too many
 // tries, purchase needed, our side). Lines that do have a translation keep their own, more precise words.
 const apiErrorLines={
  es:["No se pudo hacer. Revísalo e inténtalo de nuevo.","No puedes hacer eso aquí.","Eso ya no está aquí.","Demasiados intentos. Espera un momento y vuelve a intentarlo.","Esto necesita una compra primero.","Algo falló de nuestro lado. Inténtalo de nuevo en un momento.","Vuelve a iniciar sesión para seguir."],
  fr:["Ça n’a pas marché. Vérifie et réessaie.","Tu ne peux pas faire ça ici.","Ce n’est plus là.","Trop d’essais. Attends un moment, puis réessaie.","Il faut d’abord un achat.","Un problème est survenu de notre côté. Réessaie dans un instant.","Reconnecte-toi pour continuer."],
  de:["Das hat nicht geklappt. Prüf es und versuch es noch einmal.","Das kannst du hier nicht tun.","Das gibt es nicht mehr.","Zu viele Versuche. Warte kurz und versuch es dann noch einmal.","Dafür ist zuerst ein Kauf nötig.","Bei uns ist etwas schiefgelaufen. Versuch es gleich noch einmal.","Melde dich erneut an, um weiterzumachen."],
  pt:["Não foi possível. Verifica e tenta de novo.","Não podes fazer isso aqui.","Isso já não está aqui.","Demasiadas tentativas. Espera um momento e tenta de novo.","Isto precisa primeiro de uma compra.","Algo correu mal do nosso lado. Tenta de novo daqui a pouco.","Entra de novo para continuar."],
  it:["Non è andato a buon fine. Controlla e riprova.","Non puoi farlo qui.","Non è più qui.","Troppi tentativi. Aspetta un momento e riprova.","Prima serve un acquisto.","Qualcosa è andato storto da parte nostra. Riprova tra un momento.","Accedi di nuovo per continuare."],
  ko:["처리되지 않았어요. 확인한 뒤 다시 시도해 주세요.","여기서는 할 수 없어요.","더 이상 없어요.","시도가 너무 많아요. 잠시 후 다시 시도해 주세요.","먼저 구매가 필요해요.","저희 쪽에 문제가 생겼어요. 잠시 후 다시 시도해 주세요.","계속하려면 다시 로그인해 주세요."],
  ja:["うまくいきませんでした。確認して、もう一度お試しください。","ここではそれはできません。","もう見つかりません。","試行回数が多すぎます。少し待ってから、もう一度お試しください。","先に購入が必要です。","こちら側で問題が発生しました。しばらくしてからもう一度お試しください。","続けるには、もう一度サインインしてください。"],
  "zh-Hans":["没有成功。请检查后再试一次。","你不能在这里这样做。","这已经不在了。","尝试次数过多。请稍等片刻再试。","需要先购买。","我们这边出了点问题。请稍后再试。","请重新登录以继续。"],
  "zh-Hant":["沒有成功。請檢查後再試一次。","你不能在這裡這樣做。","這已經不在了。","嘗試次數過多。請稍等片刻再試。","需要先購買。","我們這邊出了點問題。請稍後再試。","請重新登入以繼續。"],
  fil:["Hindi ito natuloy. Suriin at subukan ulit.","Hindi mo iyan magagawa rito.","Wala na iyan dito.","Masyadong maraming subok. Maghintay sandali, saka subukan ulit.","Kailangan muna itong bilhin.","May nagkaproblema sa amin. Subukan ulit maya-maya.","Mag-sign in ulit para magpatuloy."],
  hi:["यह नहीं हो पाया। जाँचें और फिर से कोशिश करें।","आप यहाँ यह नहीं कर सकते।","यह अब यहाँ नहीं है।","बहुत ज़्यादा कोशिशें। थोड़ा रुकें, फिर कोशिश करें।","इसके लिए पहले खरीदारी ज़रूरी है।","हमारी तरफ़ कुछ गड़बड़ हुई। थोड़ी देर में फिर कोशिश करें।","जारी रखने के लिए फिर से साइन इन करें।"],
  vi:["Không thực hiện được. Hãy kiểm tra rồi thử lại.","Bạn không thể làm điều đó ở đây.","Nội dung này không còn nữa.","Thử quá nhiều lần. Đợi một chút rồi thử lại.","Cần mua trước.","Có lỗi từ phía chúng tôi. Hãy thử lại sau giây lát.","Hãy đăng nhập lại để tiếp tục."],
  th:["ทำไม่สำเร็จ ตรวจสอบแล้วลองอีกครั้ง","คุณทำแบบนั้นที่นี่ไม่ได้","ไม่มีสิ่งนี้แล้ว","ลองหลายครั้งเกินไป รอสักครู่แล้วลองใหม่","ต้องซื้อก่อน","เกิดปัญหาจากฝั่งเรา ลองใหม่อีกครั้งในอีกสักครู่","ลงชื่อเข้าใช้อีกครั้งเพื่อดำเนินต่อ"],
  id:["Tidak berhasil. Periksa lalu coba lagi.","Kamu tidak bisa melakukan itu di sini.","Itu sudah tidak ada.","Terlalu banyak percobaan. Tunggu sebentar, lalu coba lagi.","Ini perlu dibeli dulu.","Ada masalah di pihak kami. Coba lagi sebentar lagi.","Masuk lagi untuk melanjutkan."]
 };
 function apiErrorLine(language,status){const lines=apiErrorLines[language];if(!lines)return'';const n=Number(status)||500;return lines[n===401?6:n===402?4:n===403?1:n===404||n===410?2:n===429?3:n>=500?5:0];}
 function translate(raw){
  const source=String(raw),original=source.trim(),language=normalize(document.documentElement.lang),dictionary=dictionaries[language]||{};
  let result=dictionary[original];
  const trimmed=result||!/\s{2,}|\n/.test(original)?original:original.replace(/\s+/g,' ');
  if(!result&&trimmed!==original)result=dictionary[trimmed];
  if(!result){
   const fill=(template,values)=>template?.replace(/\{(\w+)\}/g,(_,key)=>values[key]??"");
   let match=trimmed.match(/^(\d+) signed-in device\.$/);if(match)result=fill(dictionary["{count} signed-in device."],{count:match[1]});
   if(!result&&(match=trimmed.match(/^(\d+) signed-in devices\.$/)))result=fill(dictionary["{count} signed-in devices."],{count:match[1]});
   if(!result&&(match=trimmed.match(/^This device · Last active (.+) · Expires (.+)$/)))result=fill(dictionary["This device · Last active {lastUsed} · Expires {expires}"],{lastUsed:match[1],expires:match[2]});
   if(!result&&(match=trimmed.match(/^Last active (.+) · Expires (.+)$/)))result=fill(dictionary["Last active {lastUsed} · Expires {expires}"],{lastUsed:match[1],expires:match[2]});
   if(!result&&(match=trimmed.match(/^Sign out (.+)$/)))result=fill(dictionary["Sign out {device}"],{device:match[1]});
   if(!result&&(match=trimmed.match(/^This ends the DanzStak session on (.+)\.$/)))result=fill(dictionary["This ends the DanzStak session on {device}."],{device:match[1]});
  }
  const templates=socialTemplates[language];
  if(!result&&templates){
   const fill=(template,values)=>template.replace(/\{(\w+)\}/g,(_,key)=>values[key]??"");
   let match=trimmed.match(/^Open (.+) profile$/);if(match)result=fill(templates.open,{name:match[1]});
   if(!result&&(match=trimmed.match(/^Reply to (.+?)(…)?$/)))result=fill(templates.reply,{name:match[1]})+(match[2]||"");
   const commentTemplate=commentTemplates[language];
   if(!result&&commentTemplate&&(match=trimmed.match(/^Replying to (.+)$/)))result=fill(commentTemplate.replying,{name:match[1]});
   if(!result&&commentTemplate&&(match=trimmed.match(/^Cancel reply to (.+)$/)))result=fill(commentTemplate.cancelReply,{name:match[1]});
   if(!result&&(match=trimmed.match(/^View post from (.+)$/)))result=fill(templates.view,{name:match[1]});
   if(!result&&(match=trimmed.match(/^Post audience: (.+)$/)))result=fill(templates.audience,{value:dictionary[match[1]]||match[1]});
   if(!result&&(match=trimmed.match(/^Show more posts\. (\d+) remaining\.$/)))result=fill(templates.remaining,{count:match[1]});
   if(!result&&(match=trimmed.match(/^Photo shared by (.+)$/)))result=fill(templates.photo,{name:match[1]});
   if(!result&&(match=trimmed.match(/^Video shared by (.+)$/)))result=fill(templates.video,{name:match[1]});
   if(!result&&(match=trimmed.match(/^Video in The Roll from (.+)$/)))result=fill(templates.roll,{name:match[1]});
  }
  if(!result){
   const fill=(template,values)=>template.replace(/\{(\w+)\}/g,(_,key)=>values[key]??"");
   const friendPatterns=[
    [/^Message (.+) from your Tribe$/,"Message {name} from your Tribe"],
    [/^Message (.+)$/,"Message {name}"],
    [/^Accept friend request from (.+)$/,"Accept friend request from {name}"],
    [/^Accepting friend request from (.+)$/,"Accepting friend request from {name}"],
    [/^Send friend request to (.+)$/,"Send friend request to {name}"],
    [/^Sending friend request to (.+)$/,"Sending friend request to {name}"],
    [/^Friend request sent to (.+)\.$/,"Friend request sent to {name}."],
    [/^Friends with (.+)$/,"Friends with {name}"]
   ];
   for(const [pattern,key] of friendPatterns){const match=trimmed.match(pattern),template=dictionary[key];if(match&&template){result=fill(template,{name:match[1]});break;}}
  }
  if(!result){const members=trimmed.match(/^(\d+) matching members?\.$/);if(members&&memberCountLabels[language])result=memberCountLabels[language](members[1]);}
  if(!result){const views=trimmed.match(/^(\d[\d,.]*) views?$/);if(views&&viewCountLabels[language])result=viewCountLabels[language](views[1]);}
  if(!result){const count=trimmed.match(/^(Notifications|Friends|Messages) \((\d+)\)$/);if(count)result=(dictionary[count[1]]||count[1])+' ('+count[2]+')';}
  if(!result){const list=(window.danzstakPatterns||{})[language];if(list){const cache=patternCache[language]||(patternCache[language]=list.map(([en,out])=>[new RegExp('^'+en.split('{}').map(part=>part.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('(.*?)')+'$'),out]));for(const [pattern,out] of cache){const match=trimmed.match(pattern);if(match){result=out.replace(/\{(\d+)\}/g,(_,index)=>{const value=match[Number(index)+1]??'';return dictionary[value]||value;});break;}}}}
  if(!result&&language!=='en'){for(const separator of [' — ',' · ']){if(!trimmed.includes(separator))continue;const parts=trimmed.split(separator),translated=parts.map(part=>translate(part));if(translated.some((part,index)=>part!==parts[index])){result=translated.join(separator);break;}}}
  if(!result&&language!=='en'){const status=window.danzstakApiErrors?.get?.(trimmed);if(status)result=apiErrorLine(language,status);}
  if(!result)return source;
  return source.slice(0,source.indexOf(original))+result+source.slice(source.indexOf(original)+original.length);
 }
 // A language whose words file is not in the page yet (the member switched language, or the page has no i18n-pick.js)
 // loads it once, then translates again.
 const wordFiles={"es":"i18n-words.es.js?v=259575662","fr":"i18n-words.fr.js?v=231992006","de":"i18n-words.de.js?v=58535071","pt":"i18n-words.pt.js?v=226709833","it":"i18n-words.it.js?v=140088698","ko":"i18n-words.ko.js?v=262017828","ja":"i18n-words.ja.js?v=79745410","zh-Hans":"i18n-words.zh-Hans.js?v=229432526","zh-Hant":"i18n-words.zh-Hant.js?v=21216756","fil":"i18n-words.fil.js?v=216663031","hi":"i18n-words.hi.js?v=154600257","vi":"i18n-words.vi.js?v=95681335","th":"i18n-words.th.js?v=232242127","id":"i18n-words.id.js?v=87612272"},wordLoads={},wordBase=document.currentScript?.src||location.href;
 function loadWords(language){
  if(wordLoads[language])return null;
  const loaded=window.danzstakWordsLoaded||{},add=src=>new Promise(resolve=>{const script=document.createElement('script');script.src=src;script.onload=script.onerror=resolve;document.head.appendChild(script);});
  // The page's word groups (i18n-music/people/sync) first, then the main words: the order they ran in when the page loaded.
  const groups=Object.entries(window.danzstakWordGroups||{}).filter(([group,info])=>info.files[language]&&!loaded[group+':'+language]).map(([,info])=>new URL(info.files[language],info.base).href);
  const main=wordFiles[language]&&!loaded[language]?new URL(wordFiles[language],wordBase).href:'';
  if(!groups.length&&!main)return null;
  return wordLoads[language]=Promise.all(groups.map(add)).then(()=>main&&add(main)).then(()=>{delete patternCache[language];});
 }
 function apply(){
  queued=false;{const loading=loadWords(normalize(document.documentElement.lang));if(loading)loading.then(schedule);}if(!document.body)return;
  // An interface word inside member content (the audience on a post's header) carries its English in data-i18n, so it
  // is shown in the member's language even when it was drawn before this file loaded.
  for(const element of document.body.querySelectorAll('[data-i18n]')){const key=element.dataset?.i18n;if(!key)continue;const rendered=translate(key);if(element.textContent!==rendered)element.textContent=rendered;}
  const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let textNode;
  while((textNode=walker.nextNode())){
    if(!textNode.parentElement||textNode.parentElement.closest(excluded))continue;
    const old=originalText.get(textNode),current=textNode.nodeValue;
    const source=old&&old.rendered===current?old.source:current;
    const rendered=translate(source);originalText.set(textNode,{source,rendered});if(current!==rendered)textNode.nodeValue=rendered;
  }
  for(const element of document.body.querySelectorAll('[placeholder],[title],[aria-label]')){
    if(element.closest(attributeExcluded))continue;let records=originalAttributes.get(element);if(!records){records=new Map();originalAttributes.set(element,records);}
    for(const name of ['placeholder','title','aria-label']){if(!element.hasAttribute(name))continue;const current=element.getAttribute(name),old=records.get(name),source=old&&old.rendered===current?old.source:current,rendered=translate(source);records.set(name,{source,rendered});if(current!==rendered)element.setAttribute(name,rendered);}
  }
 }
 function schedule(){if(queued)return;queued=true;queueMicrotask(apply);}
 function setLanguage(code){const language=normalize(code);document.documentElement.lang=language;document.documentElement.dir='ltr';try{localStorage.setItem('danzstak_language',language);}catch{}apply();return language;}
 window.danzstakSetLanguage=setLanguage;window.danzstakTranslate=translate;
 function start(){
  let language=document.documentElement.lang||'en';
  let saved='';try{saved=localStorage.getItem('danzstak_language')||'';}catch{}
  let regional='';try{regional=normalize((navigator.languages&&navigator.languages[0])||navigator.language||'en');}catch{}
  language=saved||regional||language;
  document.documentElement.lang=normalize(language);apply();
  new MutationObserver(schedule).observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['placeholder','title','aria-label']});
  new MutationObserver(()=>{apply();for(const frame of document.querySelectorAll('iframe')){try{if(new URL(frame.src,location.href).origin===location.origin)frame.contentWindow?.postMessage({type:'danzstak-language',language:document.documentElement.lang},location.origin);}catch{}}}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 }
 addEventListener('storage',event=>{if(event.key==='danzstak_language')setLanguage(event.newValue);});
 addEventListener('message',event=>{if(event.source===window.parent&&event.origin===location.origin&&event.data?.type==='danzstak-language')setLanguage(event.data.language);});
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
