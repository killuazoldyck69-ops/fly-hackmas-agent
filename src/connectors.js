'use strict';
/* Live connectors with timeout + graceful demo fallback.
   Every result is labelled source:'live'|'demo' so the UI never lies. */
const cache = new Map();
async function fetchJson(url, ms = 4500) {
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < 5 * 60 * 1000) return hit.data;
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctl.signal, headers: { 'user-agent': 'fly-hackmas-agent/1.0', accept: 'application/json' } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const data = await r.json(); cache.set(url, { at: Date.now(), data }); return data;
  } finally { clearTimeout(t); }
}

const DEMO_WEATHER = { source: 'demo', city: 'Dhaka', tempC: 27, feelsC: 29, humidity: 62, windKmh: 9, code: 2, label: 'Partly cloudy', hourly: [25,26,27,28,27,26].map((tempC,i)=>({hour:['Now','+1h','+2h','+3h','+4h','+5h'][i],tempC})) };
const WMO = {0:'Clear sky',1:'Mostly clear',2:'Partly cloudy',3:'Overcast',45:'Fog',51:'Light drizzle',61:'Light rain',63:'Rain',65:'Heavy rain',80:'Rain showers',95:'Thunderstorm'};
async function weather(lat = 23.8103, lon = 90.4125, city = 'Dhaka') {
  try {
    const d = await fetchJson(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&hourly=temperature_2m&forecast_days=1&timezone=auto`);
    const c = d.current; const nowH = new Date().getHours();
    return { source: 'live', city, tempC: Math.round(c.temperature_2m), feelsC: Math.round(c.apparent_temperature), humidity: c.relative_humidity_2m, windKmh: Math.round(c.wind_speed_10m), code: c.weather_code, label: WMO[c.weather_code] || '—',
      hourly: (d.hourly?.temperature_2m || []).slice(nowH, nowH + 6).map((tempC, i) => ({ hour: i === 0 ? 'Now' : `+${i}h`, tempC: Math.round(tempC) })) };
  } catch { return { ...DEMO_WEATHER, city }; }
}

const DEMO_GITHUB = { source: 'demo', user: { login: 'killuazoldyck69-ops', name: 'killuazoldyck69', publicRepos: 24, followers: 12 },
  repos: [
    { name: 'fly-hackmas-agent', stars: 3, language: 'JavaScript', description: 'Personal agent with memory + live connectors', url: 'https://github.com/killuazoldyck69-ops/fly-hackmas-agent', updatedAt: new Date().toISOString() },
    { name: 'shipguard-for-jira', stars: 1, language: 'JavaScript', description: 'Release-risk checks inside Jira', url: 'https://github.com/killuazoldyck69-ops', updatedAt: new Date().toISOString() },
  ] };
async function github(username = process.env.GITHUB_USERNAME || 'killuazoldyck69-ops') {
  try {
    const [u, repos] = await Promise.all([
      fetchJson(`https://api.github.com/users/${encodeURIComponent(username)}`),
      fetchJson(`https://api.github.com/users/${encodeURIComponent(username)}/repos?sort=updated&per_page=6`),
    ]);
    return { source: 'live', user: { login: u.login, name: u.name || u.login, publicRepos: u.public_repos, followers: u.followers, avatar: u.avatar_url, url: u.html_url },
      repos: repos.map(r => ({ name: r.name, stars: r.stargazers_count, language: r.language || '—', description: r.description || '', url: r.html_url, updatedAt: r.updated_at })) };
  } catch { return DEMO_GITHUB; }
}

const DEMO_NEWS = { source: 'demo', items: [
  { title: 'Show HN: I built a personal agent that runs anywhere', points: 128, url: 'https://news.ycombinator.com' },
  { title: 'Small, fast, boring infrastructure wins again', points: 96, url: 'https://news.ycombinator.com' },
  { title: 'What makes a good agent memory?', points: 74, url: 'https://news.ycombinator.com' },
]};
async function news() {
  try {
    const d = await fetchJson('https://hn.algolia.com/api/v1/search?tags=front_page&hitsPerPage=6');
    return { source: 'live', items: d.hits.map(h => ({ title: h.title, points: h.points || 0, url: h.url || `https://news.ycombinator.com/item?id=${h.objectID}`, comments: h.num_comments || 0 })) };
  } catch { return DEMO_NEWS; }
}
module.exports = { weather, github, news, DEMO_WEATHER, DEMO_GITHUB, DEMO_NEWS };
