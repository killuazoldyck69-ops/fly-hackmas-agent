'use strict';
const test = require('node:test'); const assert = require('node:assert');
const fs = require('fs'); const os = require('os'); const path = require('path');
const { Store } = require('../src/store'); const agent = require('../src/agent'); const connectors = require('../src/connectors');
const tmpStore = () => new Store(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'sprite-')), 'm.json'));

test('store seeds demo memory and persists tasks', () => {
  const s = tmpStore(); assert.ok(s.data.tasks.length >= 3); assert.ok(s.data.goals.length >= 1);
  const t = s.addTask('Ship it', 'high'); assert.strictEqual(s.data.tasks[0].title, 'Ship it');
  s.toggleTask(t.id); assert.strictEqual(s.data.tasks.find(x=>x.id===t.id).done, true);
  assert.strictEqual(new Store(s.file).data.tasks[0].done, true, 'persisted to disk');
});
test('prioritize ranks overdue high above low future', () => {
  const now = Date.now();
  const r = agent.prioritize([
    { id:'a', title:'Someday', priority:'low', done:false, due:'2099-01-01', createdAt:now },
    { id:'b', title:'Submit deadline entry', priority:'high', done:false, due:'2020-01-01', createdAt:now },
    { id:'c', title:'Done thing', priority:'high', done:true, createdAt:now },
  ], now);
  assert.strictEqual(r[0].id, 'b'); assert.strictEqual(r.length, 2); assert.ok(r[0].reasons.includes('overdue'));
});
test('planDay produces blocks and headline', () => {
  const s = tmpStore(); const p = agent.planDay(s.data, connectors.DEMO_WEATHER);
  assert.ok(p.blocks.length >= 3); assert.match(p.headline, /Start with/); assert.match(p.weatherNote, /Dhaka/);
});
test('chat: add task / note / goal mutate memory', async () => {
  const s = tmpStore();
  let out = await agent.handle('add task: Write demo script high priority due tomorrow', s);
  assert.match(out.reply, /Added task/); assert.strictEqual(s.data.tasks[0].priority, 'high'); assert.ok(s.data.tasks[0].due);
  out = await agent.handle('note: connectors need fallbacks', s); assert.match(out.reply, /Saved to memory/);
  out = await agent.handle('add goal: Ship monthly', s); assert.match(out.reply, /Goal added/);
});
test('chat: summarize, prioritize, help work with no API key', async () => {
  delete process.env.OPENAI_API_KEY; delete process.env.OPENROUTER_API_KEY;
  const s = tmpStore();
  assert.match((await agent.handle('summarize', s)).reply, /open task/);
  assert.match((await agent.handle('prioritize my tasks', s)).reply, /Priority queue/);
  assert.match((await agent.handle('help', s)).reply, /plan my day/);
  assert.match((await agent.handle('plan my day', s)).reply, /Your plan/);
});
test('connectors always return labelled data (live or demo)', async () => {
  for (const [fn, key] of [[connectors.weather,'tempC'],[connectors.github,'user'],[connectors.news,'items']]) {
    const d = await fn(); assert.ok(['live','demo'].includes(d.source)); assert.ok(d[key] !== undefined);
  }
});
