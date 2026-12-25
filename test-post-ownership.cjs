const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const source = readFileSync(join(__dirname, 'infrastructure/auth-api/index.mjs'), 'utf8');
const code = source.slice(source.indexOf('async function getSecurePosts(event)'), source.indexOf('async function postForEngagement('));
const row = (id, owner, audience) => ({ postId: { S: id }, ...(owner ? { userId: { S: owner } } : {}), content: { S: 'Post content' }, createdAt: { S: '2026-10-25T00:00:00Z' }, audience: { S: audience } });
const context = vm.createContext({ cleanMediaCrop: () => undefined, postMoreMedia: vm.runInNewContext("(" + source.match(/const postMoreMedia = (.*);/)[1] + ")"), event: { headers: {} }, corsHeaders: () => ({}), getAuthenticatedUser: async () => 'viewer', postsTable: 'Posts',
  defaultGroupIds: new Set(),
  scanAll: async () => [row('mine', 'viewer', 'private'), row('other', 'someone-else', 'public'), row('legacy', null, 'public'), row('private-other', 'someone-else', 'private')],
  accountForSub: async () => 'viewer@example.com', postEditHistory: () => [], loadFeedAuthorNames: async items => { assert.equal(items.some(item => item.postId.S === 'private-other'), false); return new Map(); } });
vm.runInContext(code, context);
(async () => {
  const result = await vm.runInContext('getSecurePosts(event)', context);
  const posts = JSON.parse(result.body).posts;
  assert.equal(posts.find(post => post.postId === 'mine').isOwner, true);
  assert.equal(posts.find(post => post.postId === 'other').isOwner, false);
  assert.equal(posts.find(post => post.postId === 'legacy').isOwner, false);
  assert.equal(posts.some(post => post.postId === 'private-other'), false);
  assert.equal(posts.some(post => 'hidden' in post), false);
  // Owner 24 Dec 2026: a post removed from Mix is marked for that member only; a failed read marks nothing.
  const helper = source.slice(source.indexOf('async function removedFromMix('), source.indexOf('async function getSecurePosts(event)'));
  const asked = [];
  Object.assign(context, { settingsTable: 'settings', console: { error() {} }, GetItemCommand: class { constructor(input) { this.input = input; } }, db: { send: async command => { asked.push(command.input); return { Item: { hiddenPosts: { SS: ['other', 'gone'] } } }; } } });
  vm.runInContext(helper, context);
  const marked = JSON.parse((await vm.runInContext('getSecurePosts(event)', context)).body).posts;
  assert.deepEqual(marked.filter(post => post.hidden).map(post => post.postId), ['other']);
  assert.equal(marked.length, posts.length, 'marked, not dropped: profiles use the same list');
  assert.deepEqual([asked[0].TableName, asked[0].Key.userEmail.S], ['settings', 'viewer@example.com']);
  context.db.send = async () => { throw new Error('busy'); };
  assert.equal(JSON.parse((await vm.runInContext('getSecurePosts(event)', context)).body).posts.length, posts.length);
  console.log('Post ownership checks passed: explicit owner flags, private post filtering, and posts removed from Mix.');
})().catch(error => { console.error(error); process.exitCode = 1; });
