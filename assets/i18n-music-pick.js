"use strict";
// Made by scripts/make-i18n-split.cjs. Sits where assets/i18n-music.js used to be loaded and runs while the page is still
// being read: it writes the reader's one i18n-music.<code>.js into the page here, so the words load in the same order
// as before. An English reader loads nothing more. i18n-core.js loads another language's file when the member switches.
(()=>{
 const files={"it":"i18n-music.it.js?v=160195459","fr":"i18n-music.fr.js?v=112790823","es":"i18n-music.es.js?v=158127671"};
 const supported=new Set(["en","es","fr","de","pt","it","ko","ja","zh-Hans","zh-Hant","fil","hi","vi","th","id"]);
 function normalize(code){const raw=String(code||'');if(supported.has(raw))return raw;const lower=raw.toLowerCase();if(/^zh-(?:tw|hk|mo|hant)/.test(lower)&&supported.has('zh-Hant'))return'zh-Hant';if(/^zh/.test(lower)&&supported.has('zh-Hans'))return'zh-Hans';const exact=[...supported].find(value=>value.toLowerCase()===lower);if(exact)return exact;const base=lower.split('-')[0];return supported.has(base)?base:'en';}
 let saved='';try{saved=localStorage.getItem('danzstak_language')||'';}catch{}
 let regional='';try{regional=normalize((navigator.languages&&navigator.languages[0])||navigator.language||'en');}catch{}
 const base=(document.currentScript&&document.currentScript.src)||location.href;
 (window.danzstakWordGroups||(window.danzstakWordGroups={}))["music"]={files,base};
 const file=files[normalize(saved||regional||document.documentElement.lang||'en')];
 if(file)document.write('<script src="'+new URL(file,base).href+'" defer><\/script>');
})();
