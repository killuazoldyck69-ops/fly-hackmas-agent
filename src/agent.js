'use strict';
/* Sprite's brain. Fully functional with zero API keys (rule-based reasoning
   over your memory + connectors). If OPENAI_API_KEY or OPENROUTER_API_KEY is
   set, open-ended questions are upgraded to an LLM — memory actions always
   stay deterministic so "add task X" can never hallucinate. */
const connectors = require('./connectors');

const PRIORITY_SCORE = { high: 50, medium: 25, low: 10 };
function scoreTask(t, now = Date.now()) {
  let s = PRIORITY_SCORE[t.priority] ?? 25; const reasons = [`${t.priority} priority`];
  if (t.due) {
    const days = (new Date(t.due + 'T23:59:59') - now) / 864e5;
    if (days < 0) { s += 60; reasons.push('overdue'); }
    else if (days < 1) { s += 45; reasons.push('due today/tomorrow'); }
    else if (days < 3) { s += 25; reasons.push('due within 3 days'); }
    else if (days < 7) { s += 10; reasons.push('due this week'); }
  }
  const ageDays = (now - (t.createdAt || now)) / 864e5;
  if (ageDays > 3) { s += Math.min(15, ageDays); reasons.push('waiting a while'); }
  if (/deadline|submit|deploy|record|ship/i.test(t.title)) { s += 12; reasons.push('blocks a submission/ship'); }
  return { ...t, score: Math.round(s), reasons };
}
function prioritize(tasks, now) {
  return tasks.filter(t => !t.done).map(t => scoreTask(t, now)).sort((a, b) => b.score - a.score);
}
function planDay(data, wx) {
  const ranked = prioritize(data.tasks);
  const done = data.tasks.filter(t => t.done).length;
  const blocks = [];
  const slots = ['09:00 Deep work', '11:30 Build / ship', '14:00 Connectors & polish', '16:30 Share & admin', '20:00 Review'];
  ranked.slice(0, 5).forEach((t, i) => blocks.push({ slot: slots[i], task: t.title, why: t.reasons.join(', '), score: t.score }));
  return { ranked, blocks, done, open: ranked.length,
    headline: ranked.length ? `Start with “${ranked[0].title}” — ${ranked[0].reasons.join(', ')}.` : 'Inbox zero. Add a task or pick a goal to advance.',
    weatherNote: wx ? `${wx.city}: ${wx.tempC}°C, ${wx.label.toLowerCase()}${wx.tempC >= 32 ? ' — schedule outdoor errands early.' : wx.code >= 61 ? ' — rain likely, keep it a desk day.' : ' — good conditions for a walk between blocks.'}` : '' };
}
function summarize(data) {
  const open = data.tasks.filter(t => !t.done), done = data.tasks.filter(t => t.done);
  const top = prioritize(data.tasks)[0];
  return [
    `📋 ${open.length} open task(s), ${done.length} done. ${data.notes.length} note(s), ${data.goals.length} goal(s) in memory.`,
    top ? `🎯 Top priority: “${top.title}” (${top.reasons.join(', ')}).` : '🎯 No open tasks — nice.',
    data.goals.length ? `🏁 Closest goal: “${[...data.goals].sort((a,b)=>b.progress-a.progress)[0].title}” at ${Math.max(...data.goals.map(g=>g.progress))}%.` : '',
    data.reminders.filter(r=>!r.done).length ? `⏰ Next reminder: ${data.reminders.find(r=>!r.done).text}${data.reminders.find(r=>!r.done).at ? ' — ' + new Date(data.reminders.find(r=>!r.done).at).toLocaleString('en-GB',{timeZone:'Asia/Dhaka'}) + ' (Dhaka)' : ''}.` : '',
  ].filter(Boolean).join('\n');
}
async function researchBrief(topic) {
  const [hn, gh] = await Promise.allSettled([connectors.news(), connectors.github()]);
  const items = hn.status === 'fulfilled' ? hn.value.items.slice(0, 3) : [];
  return [
    `🔎 Research brief: ${topic}`,
    '',
    'What I checked: Hacker News front page + your GitHub activity (live connectors, demo fallback if offline).',
    items.length ? '\nSignals worth reading:\n' + items.map(i => `• ${i.title} (${i.points} pts) — ${i.url}`).join('\n') : '',
    `\nSuggested next steps:\n1. Skim the top signal and save one takeaway as a note (“note: …”).\n2. Turn the smallest useful experiment into a task (“add task: prototype ${topic}”).\n3. Timebox it to one 50-minute block, then review against your goals.`,
  ].filter(Boolean).join('\n');
}

async function llmReply(message, data) {
  const key = process.env.OPENROUTER_API_KEY || process.env.OPENAI_API_KEY;
  if (!key) return null;
  const url = process.env.OPENROUTER_API_KEY ? 'https://openrouter.ai/api/v1/chat/completions' : 'https://api.openai.com/v1/chat/completions';
  const model = process.env.LLM_MODEL || (process.env.OPENROUTER_API_KEY ? 'openai/gpt-4o-mini' : 'gpt-4o-mini');
  try {
    const ctl = new AbortController(); setTimeout(() => ctl.abort(), 12000);
    const r = await fetch(url, { method: 'POST', signal: ctl.signal, headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
      body: JSON.stringify({ model, messages: [
        { role: 'system', content: `You are Sprite, a concise personal agent. User memory: ${JSON.stringify({ tasks: data.tasks.slice(0,10), goals: data.goals, notes: data.notes.slice(0,5) })}` },
        { role: 'user', content: message }] }) });
    if (!r.ok) return null;
    const d = await r.json(); return d.choices?.[0]?.message?.content || null;
  } catch { return null; }
}

/** Returns {reply, action?, data?} */
async function handle(message, store) {
  const msg = String(message || '').trim(); const low = msg.toLowerCase(); const data = store.data;
  let m;
  if (/^(hi|hello|hey)\b/.test(low)) return { reply: `Hey! I'm Sprite ✨ I remember your tasks, notes, reminders and goals, and I can check weather, GitHub and Hacker News live.\n\nTry: “plan my day”, “add task: ship the demo”, or “what's the weather?”` };
  if (/^(help|what can you do)/.test(low)) return { reply: 'I can:\n• “plan my day” / “prioritize my tasks” — ranked plan with reasons\n• “add task: …” (add “high priority” / “due tomorrow”)\n• “note: …”, “remind me to …”, “add goal: …”\n• “weather”, “github”, “news” — live connectors\n• “research <topic>” — a short brief from live signals\n• “summarize” — memory at a glance\nEverything works with no API key; add one in .env to upgrade open-ended chat.' };
  if ((m = msg.match(/^(?:add task|task|todo)[:\s]+(.+)/i))) {
    let title = m[1].replace(/\b(high|medium|low) priority\b/i, '').replace(/\bdue (today|tomorrow)\b/i, '').trim();
    const priority = /high priority/i.test(msg) ? 'high' : /low priority/i.test(msg) ? 'low' : 'medium';
    const due = /due tomorrow/i.test(msg) ? new Date(Date.now() + 864e5).toISOString().slice(0,10) : /due today/i.test(msg) ? new Date().toISOString().slice(0,10) : null;
    const t = store.addTask(title, priority, due);
    return { reply: `✅ Added task: “${t.title}” (${t.priority}${t.due ? ', due ' + t.due : ''}). It's #${prioritize(store.data.tasks).findIndex(x=>x.id===t.id)+1} in your priority queue.`, action: 'task-added' };
  }
  if ((m = msg.match(/^(?:note|remember)[:\s]+(.+)/i))) { store.addNote(m[1]); return { reply: `📝 Saved to memory: “${m[1].trim()}”`, action: 'note-added' }; }
  if ((m = msg.match(/^remind me(?: to)?\s+(.+)/i))) { store.addReminder(m[1]); return { reply: `⏰ Reminder saved: “${m[1].trim()}”`, action: 'reminder-added' }; }
  if ((m = msg.match(/^add goal[:\s]+(.+)/i))) { const g = store.addGoal(m[1]); return { reply: `🏁 Goal added: “${g.title}” (0%). Tell me when it moves and I'll update the dashboard.`, action: 'goal-added' }; }
  if (/(plan my day|plan today|my day|schedule)/.test(low)) {
    const wx = await connectors.weather(); const p = planDay(data, wx);
    return { reply: `🗓️ Your plan\n${p.headline}\n${p.weatherNote}\n\n` + (p.blocks.map(b => `${b.slot} — ${b.task}  [score ${b.score}: ${b.why}]`).join('\n') || 'No open tasks.') + `\n\n${p.done} done so far. One block at a time — start the focus timer when you're ready.`, action: 'plan' };
  }
  if (/(prioriti|what should i do|most important|rank)/.test(low)) {
    const r = prioritize(data.tasks);
    return { reply: r.length ? '🎯 Priority queue (score = priority + due date + age + ship-blocking):\n' + r.map((t,i)=>`${i+1}. ${t.title} — ${t.score} (${t.reasons.join(', ')})`).join('\n') : '🎉 Nothing open. Add a task and I\'ll rank it.' };
  }
  if (/(summar|overview|status|how am i)/.test(low)) return { reply: summarize(data) };
  if (/(weather|temperature|rain)/.test(low)) { const w = await connectors.weather(); return { reply: `🌤️ ${w.city}: ${w.tempC}°C (feels ${w.feelsC}°C), ${w.label}, humidity ${w.humidity}%, wind ${w.windKmh} km/h. [${w.source} via Open-Meteo]` }; }
  if (/(github|repos|my code)/.test(low)) { const g = await connectors.github(); return { reply: `🐙 @${g.user.login} — ${g.user.publicRepos} public repos, ${g.user.followers} followers [${g.source}]\n` + g.repos.slice(0,5).map(r=>`• ${r.name} ★${r.stars} (${r.language}) ${r.description}`).join('\n') }; }
  if (/(news|hacker news|headlines)/.test(low)) { const n = await connectors.news(); return { reply: `📰 Hacker News front page [${n.source}]\n` + n.items.slice(0,5).map(i=>`• ${i.title} (${i.points} pts)`).join('\n') }; }
  if ((m = msg.match(/^research\s+(.+)/i))) return { reply: await researchBrief(m[1].trim()) };
  if (/(focus|pomodoro|timer)/.test(low)) { const top = prioritize(data.tasks)[0]; return { reply: `🍅 Hit the Focus button for a 25-minute block${top ? ` on “${top.title}”` : ''}. I'll keep the dashboard quiet — one task, no tabs.` }; }
  if (/(goal)/.test(low)) return { reply: data.goals.length ? '🏁 Goals:\n' + data.goals.map(g=>`• ${g.title} — ${g.progress}%`).join('\n') : 'No goals yet. Try “add goal: ship one project a month”.' };
  if (/(task|todo|list)/.test(low)) { const o = data.tasks.filter(t=>!t.done); return { reply: o.length ? '📋 Open tasks:\n' + o.map(t=>`• [${t.priority}] ${t.title}${t.due?' (due '+t.due+')':''}`).join('\n') : '📋 No open tasks.' }; }
  const llm = await llmReply(msg, data);
  if (llm) return { reply: llm, action: 'llm' };
  return { reply: `I can act on that best as a task, note, or research brief. Try:\n• “add task: ${msg.slice(0,60)}”\n• “research ${msg.slice(0,60)}”\n• “plan my day”\n(Add OPENAI_API_KEY or OPENROUTER_API_KEY in .env and I'll answer open-ended questions with an LLM too.)` };
}
module.exports = { handle, prioritize, scoreTask, planDay, summarize, researchBrief };
