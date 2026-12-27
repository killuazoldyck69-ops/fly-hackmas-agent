'use strict';
/* Sprite — zero-dependency Node server. Runs identically on a laptop,
   a Fly.io Sprite/Machine, or any container host. */
const http = require('http'); const fs = require('fs'); const path = require('path');
const { Store } = require('./src/store'); const agent = require('./src/agent'); const connectors = require('./src/connectors');
const store = new Store();
const PORT = process.env.PORT || 8080;
const MIME = { '.html':'text/html; charset=utf-8', '.js':'text/javascript', '.css':'text/css', '.svg':'image/svg+xml', '.png':'image/png', '.ico':'image/x-icon', '.json':'application/json' };

function send(res, code, body, type = 'application/json') {
  const buf = Buffer.isBuffer(body) ? body : Buffer.from(typeof body === 'string' ? body : JSON.stringify(body));
  res.writeHead(code, { 'content-type': type, 'content-length': buf.length, 'cache-control': type.includes('json') ? 'no-store' : 'public, max-age=300' });
  res.end(buf);
}
function readBody(req) { return new Promise((resolve) => { let s=''; req.on('data',c=>{s+=c; if(s.length>1e6) req.destroy();}); req.on('end',()=>{ try{resolve(JSON.parse(s||'{}'));}catch{resolve({});} }); }); }

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost'); const p = url.pathname;
  try {
    if (p === '/api/health') return send(res, 200, { ok: true, app: 'sprite', llm: !!(process.env.OPENAI_API_KEY || process.env.OPENROUTER_API_KEY), time: new Date().toISOString() });
    if (p === '/api/state') return send(res, 200, { ...store.data, ranked: agent.prioritize(store.data.tasks) });
    if (p === '/api/plan') { const wx = await connectors.weather(); return send(res, 200, agent.planDay(store.data, wx)); }
    if (p === '/api/connectors/weather') return send(res, 200, await connectors.weather());
    if (p === '/api/connectors/github') return send(res, 200, await connectors.github(url.searchParams.get('user') || undefined));
    if (p === '/api/connectors/news') return send(res, 200, await connectors.news());
    if (p === '/api/chat' && req.method === 'POST') {
      const { message } = await readBody(req);
      if (!message) return send(res, 400, { error: 'message required' });
      store.log('user', message);
      const out = await agent.handle(message, store);
      store.log('agent', out.reply);
      return send(res, 200, { ...out, state: { ...store.data, ranked: agent.prioritize(store.data.tasks) } });
    }
    if (p === '/api/tasks' && req.method === 'POST') { const b = await readBody(req); if (!b.title) return send(res,400,{error:'title required'}); return send(res, 201, store.addTask(b.title, b.priority, b.due, b.tag)); }
    let m;
    if ((m = p.match(/^\/api\/tasks\/([\w-]+)\/toggle$/)) && req.method === 'POST') { const t = store.toggleTask(m[1]); return t ? send(res,200,t) : send(res,404,{error:'not found'}); }
    if ((m = p.match(/^\/api\/tasks\/([\w-]+)$/)) && req.method === 'DELETE') return send(res, 200, { deleted: store.deleteTask(m[1]) });
    if (p === '/api/notes' && req.method === 'POST') { const b = await readBody(req); return send(res, 201, store.addNote(b.text || '')); }
    if (p === '/api/goals' && req.method === 'POST') { const b = await readBody(req); return send(res, 201, store.addGoal(b.title || '', b.progress)); }
    if (p === '/api/reset' && req.method === 'POST') return send(res, 200, store.reset());
    if (p.startsWith('/api/')) return send(res, 404, { error: 'unknown endpoint' });
    // static
    const file = path.join(__dirname, 'public', p === '/' ? 'index.html' : p.replace(/^\/+/, ''));
    if (!file.startsWith(path.join(__dirname, 'public'))) return send(res, 403, 'forbidden', 'text/plain');
    fs.readFile(file, (err, buf) => err ? send(res, 404, 'not found', 'text/plain') : send(res, 200, buf, MIME[path.extname(file)] || 'application/octet-stream'));
  } catch (e) { console.error(e); send(res, 500, { error: 'internal error' }); }
});
if (require.main === module) server.listen(PORT, '0.0.0.0', () => console.log(`✨ Sprite listening on http://0.0.0.0:${PORT}`));
module.exports = { server, store };
