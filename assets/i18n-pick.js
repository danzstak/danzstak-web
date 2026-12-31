"use strict";
// Made by scripts/make-i18n-split.cjs. Runs while the page is still being read (no defer): it picks the reader's language
// the way i18n-core.js does and writes that language's words file into the page here, so the words load in order with
// the page's other scripts. An English reader, or a language with no words file, loads nothing more.
(()=>{
 const files={"es":"i18n-words.es.js?v=259575662","fr":"i18n-words.fr.js?v=231992006","de":"i18n-words.de.js?v=58535071","pt":"i18n-words.pt.js?v=226709833","it":"i18n-words.it.js?v=140088698","ko":"i18n-words.ko.js?v=262017828","ja":"i18n-words.ja.js?v=79745410","zh-Hans":"i18n-words.zh-Hans.js?v=229432526","zh-Hant":"i18n-words.zh-Hant.js?v=21216756","fil":"i18n-words.fil.js?v=216663031","hi":"i18n-words.hi.js?v=154600257","vi":"i18n-words.vi.js?v=95681335","th":"i18n-words.th.js?v=232242127","id":"i18n-words.id.js?v=87612272"};
 const supported=new Set(["en","es","fr","de","pt","it","ko","ja","zh-Hans","zh-Hant","fil","hi","vi","th","id"]);
 function normalize(code){const raw=String(code||'');if(supported.has(raw))return raw;const lower=raw.toLowerCase();if(/^zh-(?:tw|hk|mo|hant)/.test(lower)&&supported.has('zh-Hant'))return'zh-Hant';if(/^zh/.test(lower)&&supported.has('zh-Hans'))return'zh-Hans';const exact=[...supported].find(value=>value.toLowerCase()===lower);if(exact)return exact;const base=lower.split('-')[0];return supported.has(base)?base:'en';}
 let saved='';try{saved=localStorage.getItem('danzstak_language')||'';}catch{}
 let regional='';try{regional=normalize((navigator.languages&&navigator.languages[0])||navigator.language||'en');}catch{}
 const file=files[normalize(saved||regional||document.documentElement.lang||'en')];
 if(file)document.write('<script src="'+new URL(file,(document.currentScript&&document.currentScript.src)||location.href).href+'" defer><\/script>');
})();
