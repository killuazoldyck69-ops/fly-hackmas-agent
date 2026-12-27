'use strict';
const fs = require('fs');
const path = require('path');

function seed() {
  const today = new Date(); const iso = (d) => d.toISOString().slice(0, 10);
  const plus = (n) => { const d = new Date(today); d.setDate(d.getDate() + n); return iso(d); };
  return {
    owner: 'killuazoldyck69',
    tasks: [
      { id: 't1', title: 'Record 90-second Hack-mas demo video', priority: 'high', done: false, due: plus(1), tag: 'hackathon', createdAt: Date.now() - 864e5 },
      { id: 't2', title: 'Deploy agent to Fly Sprites and smoke-test connectors', priority: 'high', done: false, due: plus(1), tag: 'deploy', createdAt: Date.now() - 8e7 },
      { id: 't3', title: 'Share build story on Reddit and LinkedIn', priority: 'medium', done: false, due: plus(2), tag: 'share', createdAt: Date.now() - 7e7 },
      { id: 't4', title: 'Review open-source issues to contribute to this week', priority: 'medium', done: false, due: plus(3), tag: 'github', createdAt: Date.now() - 6e7 },
      { id: 't5', title: '30-minute deep-work block: polish README screenshots', priority: 'low', done: true, due: iso(today), tag: 'focus', createdAt: Date.now() - 5e7 },
    ],
    notes: [
      { id: 'n1', text: 'Idea: agent should explain *why* it prioritized a task, not just rank it.', createdAt: Date.now() - 864e5 },
      { id: 'n2', text: 'Connectors must degrade gracefully — a dead API should never break the chat.', createdAt: Date.now() - 4e7 },
    ],
    reminders: [
      { id: 'r1', text: 'Hack-mas submission deadline', at: '2027-01-02T14:00:00+06:00', done: false },
    ],
    goals: [
      { id: 'g1', title: 'Ship a public project every month', progress: 65 },
      { id: 'g2', title: 'Earn first $1,000 from indie projects', progress: 32 },
      { id: 'g3', title: 'Contribute to 10 open-source repos', progress: 40 },
    ],
    history: [],
  };
}

class Store {
  constructor(file) {
    this.file = file || process.env.DATA_FILE || path.join(__dirname, '..', 'data', 'memory.json');
    this.data = this.load();
  }
  load() {
    try { return JSON.parse(fs.readFileSync(this.file, 'utf8')); }
    catch { const s = seed(); this.data = s; this.save(); return s; }
  }
  save() {
    try { fs.mkdirSync(path.dirname(this.file), { recursive: true }); fs.writeFileSync(this.file, JSON.stringify(this.data, null, 2)); } catch {}
  }
  id(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  addTask(title, priority = 'medium', due = null, tag = 'general') {
    const t = { id: this.id('t'), title: String(title).trim(), priority: ['high','medium','low'].includes(priority) ? priority : 'medium', done: false, due, tag, createdAt: Date.now() };
    this.data.tasks.unshift(t); this.save(); return t;
  }
  toggleTask(id) { const t = this.data.tasks.find(x => x.id === id); if (t) { t.done = !t.done; this.save(); } return t || null; }
  deleteTask(id) { const n = this.data.tasks.length; this.data.tasks = this.data.tasks.filter(x => x.id !== id); this.save(); return this.data.tasks.length < n; }
  addNote(text) { const n = { id: this.id('n'), text: String(text).trim(), createdAt: Date.now() }; this.data.notes.unshift(n); this.save(); return n; }
  addReminder(text, at) { const r = { id: this.id('r'), text: String(text).trim(), at: at || null, done: false }; this.data.reminders.unshift(r); this.save(); return r; }
  addGoal(title, progress = 0) { const g = { id: this.id('g'), title: String(title).trim(), progress: Math.max(0, Math.min(100, +progress || 0)) }; this.data.goals.unshift(g); this.save(); return g; }
  log(role, text) { this.data.history.push({ role, text: String(text).slice(0, 2000), at: Date.now() }); this.data.history = this.data.history.slice(-100); this.save(); }
  reset() { this.data = seed(); this.save(); return this.data; }
}
module.exports = { Store, seed };
