"use strict";
// Owner 2026-12-23, his phone: "Can you make my profile" got "I can't change anything on DanzStak myself". Asked by name, he builds
// it, in English, Italian, French and Spanish; a question about it stays a question.
const assert = require("node:assert/strict");
global.window = {}; global.location = { pathname: "/feed.html", assign() {} };
require("./assets/sigmund-drive.js");
const read = text => window.danzstakSigmundDrive.read(text)?.product ?? null;
const does = { "Can you make my profile": "profile", "make my profile": "profile", "Can you make my profile?": "profile", "please build me an epk": "epk", "make me a new epk": "epk", "write my newsletter": "newsletter", "set up my shop": "shop", "puoi fare il mio profilo?": "profile", "peux-tu faire mon epk ?": "epk", "puedes crear mi perfil": "profile", "you drive my epk": "epk" };
for (const [text, product] of Object.entries(does)) assert.equal(read(text), product, text);
for (const text of ["how do i make my profile", "can i make my profile private?", "make my profile private", "can you make me famous", "what makes a good epk?", "write a press release", "how much is an ai profile", "do i need an epk", "make my epk better"]) assert.equal(read(text), null, text);
console.log("Asked by name, Sigmund builds it; questions stay questions.");
