"use strict";
// Owner 27 Dec 2026: "yes take it off the help page": Help and Sigmund's copy of it no longer call DanzStak "still in testing".
const assert = require("node:assert/strict"), fs = require("node:fs");
(async () => {
  const { SIGMUND_HELP } = await import("./infrastructure/auth-api/sigmund-help.mjs");
  const ends = { en: "Anyone can join.", it: "Chiunque può iscriversi.", fr: "Tout le monde peut s'inscrire.", es: "Cualquiera puede unirse." };
  for (const [language, end] of Object.entries(ends)) {
    const said = SIGMUND_HELP[language].find(item => item.id === "start-join").a;
    assert.ok(said.trim().endsWith(end), `${language}: ${said.slice(-90)}`);
    assert.doesNotMatch(fs.readFileSync(`assets/help-content.${language}.js`, "utf8"), /still in testing|ancora in prova|encore en test|sigue en pruebas/, language);
  }
  console.log("PASS Help no longer says DanzStak is still in testing");
})().catch(error => { console.error(error); process.exitCode = 1; });
