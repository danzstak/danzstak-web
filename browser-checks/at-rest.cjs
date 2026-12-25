"use strict";
// The kit shrinks a button to .97 while a finger is on it, and a touch holds it about 150 ms: a check that measures it
// for 44px waits here until it is back at rest (three seconds at most, then the measuring itself decides).
module.exports = handle => handle.evaluate(async node => {
  const pressed = () => node.getAnimations().length > 0 || !["none", "matrix(1, 0, 0, 1, 0, 0)"].includes(getComputedStyle(node).transform);
  for (let tries = 0; tries < 60 && pressed(); tries += 1) await new Promise(done => setTimeout(done, 50));
});
