"use strict";
// The copy that is tested differs from the real one in two things: it calls 127.0.0.1:8899 (SIGMUND_API), and its window can be driven from this machine on port
// 9333. The real installer is built without either. Prints the settings to add: node conf.cjs > test.json
const [window] = require("../app/tauri.conf.json").app.windows;
console.log(JSON.stringify({ app: { windows: [{ ...window, additionalBrowserArgs: "--remote-debugging-port=9333" }] } }));
