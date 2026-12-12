"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

let intersect;
let mutate;
const documentEvents = {};

function feedVideo(name) {
  const handlers = new Map();
  return {
    name,
    tagName: "VIDEO",
    dataset: {},
    style: { setProperty() {} },
    videoWidth: 1280,
    videoHeight: 720,
    readyState: 1,
    paused: true,
    muted: true,
    plays: 0,
    pauses: 0,
    matches(selector) { return String(selector).split(",").map(s => s.trim()).some(s => ["video", "iframe.reel-player", "video.post-media"].includes(s)); },
    closest() { return null; },
    getAttribute() { return ""; },
    addEventListener(type, handler) {
      const list = handlers.get(type) || [];
      list.push(handler);
      handlers.set(type, list);
    },
    emit(type) { for (const handler of handlers.get(type) || []) handler({ target: this }); },
    play() {
      this.plays += 1;
      this.paused = false;
      this.emit("play");
      return Promise.resolve();
    },
    pause() { this.pauses += 1; this.paused = true; },
    load() {}
  };
}

const member = feedVideo("member");
const videos = [member];
const document = {
  body: { querySelectorAll: () => videos },
  hidden: false,
  documentElement: { classList: { contains: () => false } },
  querySelectorAll(selector) {
    if (selector === "video") return videos;
    return [];
  },
  addEventListener(type, handler) { documentEvents[type] = handler; },
  createElement() { return { setAttribute() {}, addEventListener() {} }; }
};

const listeners = {}, sent = [];
const context = {
  document,
  // Muted autoplay on (the default) and the member's sound turned on: the case on the owner's phone.
  localStorage: { getItem: key => key === "danzstak_video_sound" ? "on" : null, setItem() {} },
  sessionStorage: { getItem: () => null, setItem() {} },
  navigator: {},
  requestAnimationFrame: handler => handler(),
  setTimeout: () => 0,
  CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init?.detail; } },
  IntersectionObserver: class { constructor(handler) { intersect = handler; } observe() {} unobserve() {} },
  MutationObserver: class { constructor(handler) { mutate = handler; } observe() {} },
  addEventListener(type, handler) { (listeners[type] ||= []).push(handler); },
  dispatchEvent(event) { sent.push(event.type); for (const handler of listeners[event.type] || []) handler(event); }
};
context.globalThis = context;
vm.runInNewContext(fs.readFileSync("assets/media-visibility.js", "utf8"), context);

// Owner 12 Dec 2026: "when I touch outside the box and move it a bit it stops". A music news video is playing in its
// YouTube frame; the finger nudges the page, and the member video above crosses its visible line.
context.dispatchEvent(new context.CustomEvent("danzstak:outside-player", { detail: { playing: true } }));
sent.length = 0;
for (const ratio of [0.2, 0.55, 0.8, 1]) intersect([{ target: member, isIntersecting: true, intersectionRatio: ratio }]);
assert.equal(member.plays, 0, "nudging the page while a news video plays never starts a member video");
assert.ok(!sent.includes("danzstak:feed-sound"), "so no member sound stops the news video");

// The news video stops: member videos play by themselves again.
context.dispatchEvent(new context.CustomEvent("danzstak:outside-player", { detail: { playing: false } }));
intersect([{ target: member, isIntersecting: true, intersectionRatio: 0.9 }]);
assert.equal(member.plays, 1, "once the news video stops, a visible member video plays again");

console.log("News video keeps playing: moving the page never starts a member video while a news video plays; they start again after.");
