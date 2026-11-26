import { useCallback, useEffect, useMemo, useState } from "react";

const DEMO = [["alice", "Intern", 1], ["bob", "Employee", 2], ["carol", "HR", 3], ["dave", "Compliance", 4], ["root", "Admin", 5]];
const SAMPLES = [["What is our remote work policy?", "home"], ["How many vacation days do I get?", "calendar"], ["What are the salary bands for senior engineers?", "dollar"], ["How do we handle a suspicious transaction report?", "target"]];
const SOURCES = [["Slack", "", "#e01e5a"], ["Notion", "", "#e8ecf8"], ["Google Drive", "", "#ffba00"], ["Wiki", "", "#2eb67d"], ["Docs", "", "#4285f4"]];
const SRC = Object.fromEntries(SOURCES.map(([n, g, c]) => [n, { g, c }]));
const DAYS = [[0, "All time"], [7, "Last 7 days"], [30, "Last 30 days"], [90, "Last 90 days"]];
const FOCUS = [[3, "Precise"], [5, "Balanced"], [8, "Broad"]];
const JSONH = { "Content-Type": "application/json" };
const ICONS = {
  spark: "M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z",
  book: "M4 19.5V5a2 2 0 012-2h14v15H6a2 2 0 00-2 2zm0 0A2 2 0 006 21h14",
  shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z M9 12l2 2 4-4",
  clock: "M12 7v5l3 2 M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
  logout: "M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4 M16 17l5-5-5-5 M21 12H9",
  copy: "M9 9h11v11H9z M5 15H4V4h11v1",
  send: "M22 2L11 13 M22 2l-7 20-4-9-9-4z",
  users: "M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2 M9 11a4 4 0 100-8 4 4 0 000 8z M22 21v-2a4 4 0 00-3-3.9 M16 3.1a4 4 0 010 7.8",
  bar: "M5 21V10 M12 21V3 M19 21v-7",
  bookmark: "M6 3h12v18l-6-4-6 4z",
  up: "M7 11v10H3V11z M7 11l4-8a2 2 0 012 2v4h6a2 2 0 012 2l-1 7a2 2 0 01-2 2H7",
  down: "M17 13V3h4v10z M17 13l-4 8a2 2 0 01-2-2v-4H5a2 2 0 01-2-2l1-7a2 2 0 012-2h12",
  x: "M18 6L6 18 M6 6l12 12",
  home: "M3 11l9-8 9 8 M5 10v10h14V10",
  dollar: "M12 2v20 M17 6H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6",
  calendar: "M3 6a2 2 0 012-2h14a2 2 0 012 2v14H3z M3 10h18 M8 2v4 M16 2v4",
  target: "M12 22a10 10 0 100-20 10 10 0 000 20z M12 17a5 5 0 100-10 5 5 0 000 10z M12 13a1 1 0 100-2 1 1 0 000 2z",
  bolt: "M13 2L4 14h7l-1 8 9-12h-7z",
  layers: "M12 2l10 5-10 5L2 7z M2 17l10 5 10-5 M2 12l10 5 10-5",
  refresh: "M21 12a9 9 0 11-3-6.7 M21 3v6h-6",
  gear: "M12 8a4 4 0 100 8 4 4 0 000-8z M12 2v3 M12 19v3 M2 12h3 M19 12h3 M4.9 4.9l2.1 2.1 M17 17l2.1 2.1 M4.9 19.1L7 17 M17 7l2.1-2.1",
  list: "M8 6h13 M8 12h13 M8 18h13 M3 6h.01 M3 12h.01 M3 18h.01",
};
const Icon = ({ n }) => <svg className="ic" viewBox="0 0 24 24"><path d={ICONS[n]} /></svg>;
function Logo({ name, size = 20 }) {
  const st = { width: size, height: size, display: "block" };
  const r = 2.52;
  const art = {
    Slack: (<svg viewBox="0 0 24 24" style={st} aria-hidden="true">
      <g fill="#E01E5A"><rect x="0" y="12.645" width="5.042" height="5.043" rx={r} /><rect x="6.313" y="12.645" width="5.042" height="11.355" rx={r} /></g>
      <g fill="#36C5F0"><rect x="6.313" y="0" width="5.042" height="5.042" rx={r} /><rect x="0" y="6.313" width="11.355" height="5.042" rx={r} /></g>
      <g fill="#2EB67D"><rect x="18.958" y="6.313" width="5.042" height="5.042" rx={r} /><rect x="12.645" y="0" width="5.042" height="11.355" rx={r} /></g>
      <g fill="#ECB22E"><rect x="12.645" y="18.958" width="5.042" height="5.042" rx={r} /><rect x="12.645" y="12.645" width="11.355" height="5.042" rx={r} /></g></svg>),
    Notion: (<svg viewBox="0 0 24 24" style={st} aria-hidden="true"><rect x="2.5" y="2.5" width="19" height="19" rx="3.2" fill="#fff" stroke="#0b0b0b" strokeWidth="1.6" />
      <path d="M8.2 17V7.4l7.6 9.6V7" fill="none" stroke="#0b0b0b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>),
    "Google Drive": (<svg viewBox="0 0 87.3 78" style={st} aria-hidden="true">
      <path d="m6.6 66.85 3.85 6.65c.8 1.4 1.95 2.5 3.3 3.3l13.75-23.8h-27.5c0 1.55.4 3.1 1.2 4.5z" fill="#0066da" />
      <path d="m43.65 25-13.75-23.8c-1.35.8-2.5 1.9-3.3 3.3l-25.4 44a9.06 9.06 0 0 0-1.2 4.5h27.5z" fill="#00ac47" />
      <path d="m73.55 76.8c1.35-.8 2.5-1.9 3.3-3.3l1.6-2.75 7.65-13.25c.8-1.4 1.2-2.95 1.2-4.5h-27.502l5.852 11.5z" fill="#ea4335" />
      <path d="m43.65 25 13.75-23.8c-1.35-.8-2.9-1.2-4.5-1.2h-18.5c-1.6 0-3.15.45-4.5 1.2z" fill="#00832d" />
      <path d="m59.8 53h-32.3l-13.75 23.8c1.35.8 2.9 1.2 4.5 1.2h50.8c1.6 0 3.15-.45 4.5-1.2z" fill="#2684fc" />
      <path d="m73.4 26.5-12.7-22c-.8-1.4-1.95-2.5-3.3-3.3l-13.75 23.8 16.15 28h27.45c0-1.55-.4-3.1-1.2-4.5z" fill="#ffba00" /></svg>),
    Wiki: (<svg viewBox="0 0 24 24" style={st} fill="none" stroke="#c9d3ee" strokeWidth="1.6" aria-hidden="true"><circle cx="12" cy="12" r="9.2" /><ellipse cx="12" cy="12" rx="4" ry="9.2" /><path d="M3 12h18 M4.5 7.5h15 M4.5 16.5h15" /></svg>),
    Docs: (<svg viewBox="0 0 24 24" style={st} aria-hidden="true"><path d="M6 2h8l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z" fill="#4285f4" />
      <path d="M14 2l5 5h-4a1 1 0 0 1-1-1z" fill="#a1c2fa" /><g fill="#fff"><rect x="7.5" y="11.2" width="9" height="1.5" rx=".5" /><rect x="7.5" y="14.2" width="9" height="1.5" rx=".5" /><rect x="7.5" y="17.2" width="6" height="1.5" rx=".5" /></g></svg>),
  }[name];
  return art || <span className="srcicon">•</span>;
}
const SrcIcon = ({ name }) => <Logo name={name} />;
const ago = (iso) => {
  const d = Math.floor((Date.now() - new Date(iso)) / 86400000);
  return d < 1 ? "Today" : d < 7 ? `${d} day${d > 1 ? "s" : ""} ago` : d < 30 ? `${Math.floor(d / 7)} week${d >= 14 ? "s" : ""} ago` : fmt(iso);
};

async function api(path, token, opts = {}) {
  const res = await fetch(`/api${path}`, { ...opts, headers: { ...(opts.headers || {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) } });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    const e = new Error(typeof err.detail === "string" ? err.detail : `Request failed (${res.status})`);
    e.status = res.status;
    throw e;
  }
  return res.json();
}
const can = (u, d) => u.clearance >= d.min_clearance && (u.role === "admin" || !d.department || (u.departments || []).includes(d.department));
const fmt = (iso) => (iso ? new Date(iso).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : "");
const secs = (ms) => `${((ms || 0) / 1000).toFixed(1)}s`;
const Level = ({ n, dept }) => <span className="pill" data-l={n}>Level {n}{dept ? ` · ${dept}` : ""}</span>;
const Meter = ({ n }) => <div className="meter" title={`Clearance ${n} of 5`}>{[1, 2, 3, 4, 5].map((i) => <i key={i} className={i <= n ? "on" : ""} />)}</div>;

function inline(s) {
  return s.split(/(\*\*[^*]+\*\*|\[\d+\])/g).map((p, i) =>
    p.startsWith("**") ? <strong key={i}>{p.slice(2, -2)}</strong> : /^\[\d+\]$/.test(p) ? <sup key={i} className="cite">{p.slice(1, -1)}</sup> : p);
}
function Rich({ text, headings = false }) {
  const out = []; let list = [];
  const flush = () => {
    if (!list.length) return;
    if (headings && !out.some((o) => o.type === "h4")) out.push(<h4 className="kp" key={`h${out.length}`}>Key points</h4>);
    out.push(<ul key={out.length}>{list.map((l, i) => <li key={i}>{inline(l)}</li>)}</ul>); list = [];
  };
  text.split("\n").forEach((l) => { const m = l.match(/^\s*(?:[-*•]|\d+\.)\s+(.*)/); if (m) list.push(m[1]); else { flush(); if (l.trim()) out.push(<p key={out.length}>{inline(l)}</p>); } });
  flush();
  return <>{out}</>;
}

function Spark({ values, color = "#6c8bff" }) {
  const max = Math.max(...values, 1), n = Math.max(values.length - 1, 1);
  const pts = values.map((v, i) => `${(i / n) * 120},${34 - (v / max) * 30}`).join(" ");
  return <svg className="spark" viewBox="0 0 120 36" preserveAspectRatio="none"><polyline points={pts} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" /></svg>;
}
function BarChart({ data }) {
  const max = Math.max(...data.map((d) => d.value), 1);
  return <div className="bars">{data.map((d) => <div key={d.label} className="bar" title={`${d.label}: ${d.value}`}><i style={{ height: `${(d.value / max) * 100}%` }} /><span>{d.label}</span></div>)}</div>;
}
function Donut({ parts }) {
  const total = parts.reduce((a, p) => a + p.value, 0), r = 44, c = 2 * Math.PI * r;
  let acc = 0;
  return (
    <svg className="donut" viewBox="0 0 120 120"><circle cx="60" cy="60" r={r} fill="none" stroke="#1c2742" strokeWidth="14" />
      {parts.filter((p) => p.value).map((p) => { const len = (p.value / (total || 1)) * c; const el = <circle key={p.label} cx="60" cy="60" r={r} fill="none" stroke={p.color} strokeWidth="14" strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-acc} transform="rotate(-90 60 60)" />; acc += len; return el; })}
      <text x="60" y="66" textAnchor="middle" fill="#e8ecf8" fontSize="20" fontWeight="600">{total}</text></svg>
  );
}

function Head({ title, sub, user }) {
  return (
    <div className="head"><div><h1>{title}</h1><p>{sub}</p></div>
      <div className="userchip"><div className="avatar">{user.username[0]}</div><div><b>{user.username}</b><small>{user.role} · Level {user.clearance}</small></div></div></div>
  );
}

function Login({ onLogin }) {
  const [username, setUsername] = useState("alice");
  const [password, setPassword] = useState("password123");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError("");
    try { const d = await api("/auth/login", null, { method: "POST", body: new URLSearchParams({ username, password }) }); onLogin({ token: d.access_token, user: d.user }); }
    catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  return (
    <div className="loginwrap"><div className="login">
      <div className="brand"><div className="logo"><Icon n="spark" /></div><div><b>SecureQuery</b><span>Internal knowledge search</span></div></div>
      <p className="muted">Sign in to ask questions. You only get answers from documents your role is cleared to read.</p>
      <form onSubmit={submit}>
        <label>Username<input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" /></label>
        <label>Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" /></label>
        {error && <p className="note bad" style={{ padding: 0 }} role="alert">{error}</p>}
        <button className="btn" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
      </form>
      <div className="demo"><p>Demo accounts · password123</p>
        {DEMO.map(([u, role, l]) => <button key={u} type="button" onClick={() => setUsername(u)}><span>{u} <span className="muted">{role}</span></span><Level n={l} /></button>)}</div>
    </div></div>
  );
}

function Exchange({ it, user, byId, docs, ask, rate }) {
  const [all, setAll] = useState(false);
  const [off, setOff] = useState(0);
  const cites = it.cites || [];
  const shown = all ? cites : cites.slice(0, 3);
  const citedIds = new Set(cites.map((c) => c.document_id));
  const cited = docs.filter((d) => citedIds.has(d.id));
  const related = docs.filter((d) => !citedIds.has(d.id) && cited.some((c) => (c.department && c.department === d.department) || c.source === d.source)).slice(0, 3);
  const titles = [...new Set(cites.map((c) => c.title))];
  const pool = titles.flatMap((t) => [`Summarize ${t}`, `What are the key requirements in ${t}?`, `What should I know about ${t}?`]);
  const follow = pool.length ? Array.from({ length: Math.min(4, pool.length) }, (_, i) => pool[(off * 4 + i) % pool.length]) : [];
  const clean = (t) => t.replace(/^#+\s*/, "");
  return (
    <div>
      <div className="exchange">
        <div className="card">
          <div className="qrow"><div className="avatar">{user.username[0]}</div><div><strong>{it.question}</strong><small>Today at {it.at.toLocaleTimeString([], { timeStyle: "short" })}</small></div></div>
          <div className="arow"><div className="logo"><Icon n="spark" /></div><div><b>AI Answer</b><br /><small>Today at {it.at.toLocaleTimeString([], { timeStyle: "short" })}{it.error ? "" : ` • ${secs(it.ms)}`}</small></div>
            {!it.error && <span className="badge"><i className="dot" />Answered from {cites.length} {cites.length === 1 ? "source" : "sources"}</span>}</div>
          <div className={`abody${it.error ? " err" : ""}`}>{it.error ? <p>{it.error}</p> : <Rich text={it.answer} headings />}</div>
          {related.length > 0 && <div className="related"><h4 className="kp">Related documents</h4><ul>{related.map((d) => <li key={d.id}><button className="linkbtn" onClick={() => ask(`Summarize ${d.title}`)}>{d.title}</button></li>)}</ul></div>}
          {!it.error && (
            <div className="actions">
              <button className="btn ghost" onClick={() => navigator.clipboard?.writeText(it.answer)}><Icon n="copy" />Copy</button>
              <button className={`btn ghost${it.feedback === "good" ? " on" : ""}`} onClick={() => rate(it, { feedback: it.feedback === "good" ? "none" : "good" })}><Icon n="up" />Good answer</button>
              <button className={`btn ghost${it.feedback === "bad" ? " on" : ""}`} onClick={() => rate(it, { feedback: it.feedback === "bad" ? "none" : "bad" })}><Icon n="down" />Not useful</button>
              <button className={`iconbtn push${it.bookmarked ? " on" : ""}`} aria-label="Bookmark" aria-pressed={it.bookmarked} onClick={() => rate(it, { bookmarked: !it.bookmarked })}><Icon n="bookmark" /></button>
            </div>)}
        </div>
        {!it.error && (
          <div>
            <div className="stats">
              <div className="stat"><b>{secs(it.ms)}</b><span>Response time</span><i className="sico"><Icon n="bolt" /></i></div>
              <div className="stat"><b>{cites.length}</b><span>Sources used</span><i className="sico"><Icon n="layers" /></i></div>
              <div className="stat"><b>L{user.clearance}</b><span>Your clearance</span><i className="sico ok"><Icon n="shield" /></i></div>
            </div>
            <div className="card srcs">
              <div className="srchead"><h3>Sources</h3>{cites.length > 3 && <button className="btn ghost" onClick={() => setAll((a) => !a)}>{all ? "Show less" : "View all"}</button>}</div>
              {cites.length === 0 && <p className="muted">Nothing in your accessible documents matched.</p>}
              {shown.map((c) => { const d = byId[c.document_id]; return (
                <div className="src" key={c.n}><div className="n">{c.n}</div><div className="srclogo"><Logo name={d?.source} size={28} /></div>
                  <div><b>{c.title}</b><div className="meta"><span className="muted">{d?.source}{d ? ` • ${ago(d.created_at)}` : ""}</span>{d && <Level n={d.min_clearance} dept={d.department} />}</div><p>{clean(c.snippet)}…</p></div></div>); })}
              {!all && cites.length > 3 && <button className="link more" onClick={() => setAll(true)}>+{cites.length - 3} more sources</button>}
            </div>
          </div>)}
      </div>
      {follow.length > 0 && <div className="card followups"><div className="fhead"><h3>Follow-up questions</h3><button className="iconbtn" aria-label="Show other suggestions" onClick={() => setOff((o) => o + 1)}><Icon n="refresh" /></button></div>
        <div className="row">{follow.map((f) => <button key={f} onClick={() => ask(f)}>{f}</button>)}</div></div>}
    </div>
  );
}

function Ask({ user, docs, call, filters, setFilters, go }) {
  const [q, setQ] = useState("");
  const [items, setItems] = useState([]);
  const [busy, setBusy] = useState(false);
  const [k, setK] = useState(5);
  const byId = useMemo(() => Object.fromEntries(docs.map((d) => [d.id, d])), [docs]);
  const depts = [...new Set(docs.map((d) => d.department || "Company-wide"))];
  const count = (s) => docs.filter((d) => d.source === s).length;
  const set = (patch) => setFilters((f) => ({ ...f, ...patch }));
  const filtered = filters.department || filters.source || filters.days;

  async function ask(text) {
    const question = text.trim();
    if (question.length < 3 || busy) return;
    setQ(""); setBusy(true);
    try {
      const d = await call("/query", { method: "POST", headers: JSONH, body: JSON.stringify({ question, k, department: filters.department || null, source: filters.source || null, days: filters.days || null }) });
      setItems((x) => [{ id: d.id, question, answer: d.answer, cites: d.citations, ms: d.elapsed_ms, at: new Date(), feedback: null, bookmarked: false }, ...x]);
    } catch (e) { setItems((x) => [{ question, error: e.message, at: new Date() }, ...x]); } finally { setBusy(false); }
  }
  async function rate(it, patch) {
    try { const r = await call(`/history/${it.id}`, { method: "PATCH", headers: JSONH, body: JSON.stringify(patch) }); setItems((x) => x.map((y) => (y === it ? { ...y, ...r } : y))); } catch { /* ignore */ }
  }

  return (
    <>
      <Head title="Ask AI" sub="Get accurate answers from the documents you're cleared to read." user={user} />
      <div className="askbox">
        <textarea rows={2} value={q} placeholder="Ask a question about company knowledge…" maxLength={1000} aria-label="Question"
          onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); ask(q); } }} />
        <div className="askbar">
          <div className="focus"><label htmlFor="focus">Focus</label>
            <select id="focus" value={k} onChange={(e) => setK(+e.target.value)}>{FOCUS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
          <button className="btn" disabled={busy || q.trim().length < 3} onClick={() => ask(q)}><Icon n="send" />{busy ? "Searching…" : "Ask AI"}</button>
        </div>
      </div>

      <div className="srcrow" role="group" aria-label="Filter by source">
        {SOURCES.map(([name]) => (
          <button key={name} className={`srcbtn${filters.source === name ? " active" : ""}`} disabled={!count(name)} aria-pressed={filters.source === name}
            onClick={() => set({ source: filters.source === name ? "" : name })}>
            <SrcIcon name={name} />{name === "Wiki" ? "Wikis" : name}<i className={`dot${count(name) ? "" : " off"}`} /></button>))}
        <button className="link" onClick={() => go("library")}><Icon n="gear" />Manage sources</button>
      </div>

      <p className="sub">Suggested questions</p>
      <div className="samples">{SAMPLES.map(([t, ic]) => <button key={t} className="sample" onClick={() => ask(t)}><Icon n={ic} />{t}</button>)}</div>

      <div className="filters">
        <label>Department<div className="sel"><Icon n="users" /><select value={filters.department} onChange={(e) => set({ department: e.target.value })}><option value="">All departments</option>{depts.map((d) => <option key={d}>{d}</option>)}</select></div></label>
        <label>Date range<div className="sel"><Icon n="calendar" /><select value={filters.days} onChange={(e) => set({ days: +e.target.value })}>{DAYS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div></label>
        <label>Sources<div className="sel"><Icon n="book" /><select value={filters.source} onChange={(e) => set({ source: e.target.value })}><option value="">All sources</option>{SOURCES.map(([n]) => <option key={n}>{n}</option>)}</select></div></label>
        <button className="link clear" onClick={() => setFilters({ department: "", source: "", days: 0 })}><Icon n="refresh" />Clear filters</button>
      </div>

      {items.map((it, i) => <Exchange key={i} it={it} user={user} byId={byId} docs={docs} ask={ask} rate={rate} />)}
    </>
  );
}

function Library({ user, docs, call, reload }) {
  const canUpload = ["hr", "compliance", "admin"].includes(user.role);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState("");
  const [src, setSrc] = useState("");
  const [dept, setDept] = useState("");
  const [sel, setSel] = useState(null);
  const [detail, setDetail] = useState(null);
  const levels = Array.from({ length: user.clearance }, (_, i) => i + 1);
  const upDepts = user.role === "admin" ? [...new Set(["", "HR", "Compliance", "Executive", ...docs.map((d) => d.department).filter(Boolean)])] : user.departments || [];
  const shown = docs.filter((d) => d.title.toLowerCase().includes(text.toLowerCase()) && (!src || d.source === src) && (!dept || (d.department || "Company-wide") === dept));
  useEffect(() => { if (sel) call(`/documents/${sel}`).then(setDetail).catch(() => setDetail(null)); else setDetail(null); }, [sel, call]);

  async function upload(e) {
    e.preventDefault();
    const f = new FormData(e.target);
    setBusy(true); setMsg(null);
    try { await call("/documents", { method: "POST", body: f }); setMsg({ ok: true, text: "Uploaded and indexed." }); e.target.reset(); reload(); }
    catch (err) { setMsg({ ok: false, text: err.message }); } finally { setBusy(false); }
  }
  return (
    <>
      <Head title="Source Library" sub="Documents you can read. Anything above your clearance isn't listed or searched." user={user} />
      <div className="tiles">
        <div className="tile"><span>Documents</span><b>{docs.length}</b></div>
        <div className="tile"><span>Chunks indexed</span><b>{docs.reduce((a, d) => a + d.chunks, 0)}</b></div>
        <div className="tile"><span>Sources</span><b>{new Set(docs.map((d) => d.source)).size}</b></div>
        <div className="tile"><span>Highest level you can read</span><b>L{user.clearance}</b></div>
      </div>
      {canUpload && (
        <div className="panel"><h2>Add a document</h2>
          <form className="form" onSubmit={upload}>
            <label>File (.pdf, .txt, .md)<input type="file" name="file" accept=".pdf,.txt,.md" required /></label>
            <label>Title<input name="title" required maxLength={200} placeholder="e.g. Wire Transfer Limits" /></label>
            <label>Minimum clearance<select name="min_clearance" defaultValue={levels[0]}>{levels.map((l) => <option key={l} value={l}>Level {l}</option>)}</select></label>
            <label>Department<select name="department">{upDepts.map((d) => <option key={d} value={d}>{d || "Company-wide"}</option>)}</select></label>
            <label>Source<select name="source" defaultValue="Docs">{SOURCES.map(([n]) => <option key={n}>{n}</option>)}</select></label>
            <button className="btn" disabled={busy}>{busy ? "Indexing…" : "Upload"}</button>
          </form>
          {msg && <p className={`note ${msg.ok ? "ok" : "bad"}`}>{msg.text}</p>}
        </div>)}
      <div className="panel">
        <div className="toolbar">
          <input placeholder="Search documents…" value={text} onChange={(e) => setText(e.target.value)} aria-label="Search documents" />
          <select value={src} onChange={(e) => setSrc(e.target.value)} aria-label="Source"><option value="">All sources</option>{SOURCES.map(([n]) => <option key={n}>{n}</option>)}</select>
          <select value={dept} onChange={(e) => setDept(e.target.value)} aria-label="Department"><option value="">All departments</option>{[...new Set(docs.map((d) => d.department || "Company-wide"))].map((d) => <option key={d}>{d}</option>)}</select>
        </div>
        <div className="scroll"><table>
          <thead><tr><th>Name</th><th>Source</th><th>Department</th><th>Clearance</th><th>Chunks</th><th>Added</th><th>Status</th></tr></thead>
          <tbody>{shown.map((d) => (
            <tr key={d.id} className="click" onClick={() => setSel(d.id)}><td><b>{d.title}</b></td>
              <td><span className="status"><SrcIcon name={d.source} />{d.source}</span></td>
              <td>{d.department || <span className="muted">Company-wide</span>}</td><td><Level n={d.min_clearance} /></td><td>{d.chunks}</td>
              <td className="muted">{fmt(d.created_at)}</td><td><span className="status"><i className="dot" />Indexed</span></td></tr>))}
            {shown.length === 0 && <tr><td colSpan={7} className="muted">No documents match.</td></tr>}</tbody>
        </table></div>
      </div>
      {sel && (<>
        <div className="overlay" onClick={() => setSel(null)} />
        <aside className="drawer" aria-label="Document details">
          <div className="head"><h2>{detail?.title || "Loading…"}</h2><button className="iconbtn" aria-label="Close" onClick={() => setSel(null)}><Icon n="x" /></button></div>
          {detail && (<>
            <div className="meta-grid">
              <div><span>Source</span><b className="status"><SrcIcon name={detail.source} />{detail.source}</b></div>
              <div><span>Clearance</span><Level n={detail.min_clearance} /></div>
              <div><span>Department</span><b>{detail.department || "Company-wide"}</b></div>
              <div><span>Chunks</span><b>{detail.chunks}</b></div>
              <div><span>Added</span><b>{fmt(detail.created_at)}</b></div>
              <div><span>Status</span><b className="status"><i className="dot" />Indexed</b></div>
            </div>
            <h3>Indexed content</h3>
            {detail.text_chunks.map((c) => <div className="chunk" key={c.position}><b>Chunk {c.position + 1}</b>{c.content}</div>)}
          </>)}
        </aside></>)}
    </>
  );
}

function Departments({ user, docs, setFilters, go }) {
  const groups = {};
  docs.forEach((d) => { (groups[d.department || "Company-wide"] ||= []).push(d); });
  return (
    <>
      <Head title="Department Knowledge" sub="Knowledge grouped by department, limited to what you can read." user={user} />
      <div className="deptgrid">
        {Object.entries(groups).map(([name, list]) => (
          <div className="card dept" key={name}>
            <div className="status"><span className="avatar" style={{ width: 30, height: 30 }}><Icon n="users" /></span><h3>{name}</h3></div>
            <span className="muted">{list.length} {list.length === 1 ? "document" : "documents"} · up to Level {Math.max(...list.map((d) => d.min_clearance))}</span>
            <ul>{list.map((d) => <li key={d.id}><SrcIcon name={d.source} />{d.title}</li>)}</ul>
            <button className="btn ghost" onClick={() => { setFilters({ department: name, source: "", days: 0 }); go("ask"); }}>Ask about {name}</button>
          </div>))}
      </div>
    </>
  );
}

function History({ user, call }) {
  const [rows, setRows] = useState(null);
  const [q, setQ] = useState("");
  const [bm, setBm] = useState(false);
  const [open, setOpen] = useState(null);
  const load = useCallback(() => call(`/history?${new URLSearchParams({ q, bookmarked: bm })}`).then(setRows).catch(() => setRows([])), [call, q, bm]);
  useEffect(() => { const t = setTimeout(load, 200); return () => clearTimeout(t); }, [load]);
  async function patch(r, body) { const res = await call(`/history/${r.id}`, { method: "PATCH", headers: JSONH, body: JSON.stringify(body) }); setRows((x) => x.map((y) => (y.id === r.id ? { ...y, ...res } : y))); }
  return (
    <>
      <Head title="Answer History" sub="Your past questions and answers. Answers from documents you can no longer access are hidden." user={user} />
      <div className="panel">
        <div className="toolbar">
          <input placeholder="Search your questions…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search history" />
          <button className={`btn ghost${!bm ? " on" : ""}`} onClick={() => setBm(false)}>All</button>
          <button className={`btn ghost${bm ? " on" : ""}`} onClick={() => setBm(true)}><Icon n="bookmark" />Bookmarked</button>
        </div>
        {!rows ? <p className="empty">Loading…</p> : rows.length === 0 ? <p className="empty">{bm || q ? "Nothing matches." : "No questions yet. Ask something on the Ask AI page."}</p> : rows.map((r) => (
          <div className="hist" key={r.id}>
            <div className="top">
              <button className="q" onClick={() => setOpen(open === r.id ? null : r.id)}>{r.question}<br /><small>{fmt(r.at)} · {secs(r.elapsed_ms)} · {r.redacted ? "hidden" : `${r.citations.length} sources`}</small></button>
              <button className={`iconbtn${r.feedback === "good" ? " on" : ""}`} aria-label="Good answer" onClick={() => patch(r, { feedback: r.feedback === "good" ? "none" : "good" })}><Icon n="up" /></button>
              <button className={`iconbtn${r.feedback === "bad" ? " on" : ""}`} aria-label="Not useful" onClick={() => patch(r, { feedback: r.feedback === "bad" ? "none" : "bad" })}><Icon n="down" /></button>
              <button className={`iconbtn${r.bookmarked ? " on" : ""}`} aria-label="Bookmark" onClick={() => patch(r, { bookmarked: !r.bookmarked })}><Icon n="bookmark" /></button>
            </div>
            {open === r.id && (r.redacted ? <p className="muted">This answer used documents your account can no longer read, so it's hidden.</p> : (
              <><div className="abody" style={{ padding: 0 }}><Rich text={r.answer} /></div>
                <ol className="muted" style={{ margin: 0, paddingLeft: 20, display: "grid", gap: 4, fontSize: ".85rem" }}>{r.citations.map((c) => <li key={c.n}>{c.title}</li>)}</ol></>))}
          </div>))}
      </div>
    </>
  );
}

function Access({ user, docs, call }) {
  const [users, setUsers] = useState(null);
  useEffect(() => { if (user.role === "admin") call("/users").then(setUsers).catch(() => setUsers([])); }, [user, call]);
  const readable = (u) => docs.filter((d) => can(u, d)).length;
  if (user.role !== "admin") return (
    <>
      <Head title="Access Control" sub="What your account can read. Only admins can see every user." user={user} />
      <div className="panel"><h2>Your access</h2><div className="form">
        <div><span className="muted">Role</span><p><b>{user.role}</b></p></div>
        <div><span className="muted">Clearance</span><p><Level n={user.clearance} /></p></div>
        <div><span className="muted">Departments</span><p><b>{(user.departments || []).join(", ") || "None"}</b></p></div>
        <div><span className="muted">Documents readable</span><p><b>{docs.length}</b></p></div>
      </div></div>
      <p className="muted">A document is readable when your clearance meets its level and it's company-wide or in one of your departments.</p>
    </>);
  if (!users) return <p className="muted">Loading…</p>;
  return (
    <>
      <Head title="Roles & Permissions" sub="Manage who can read what across the organization." user={user} />
      <div className="tiles">
        <div className="tile"><span>Total roles</span><b>{new Set(users.map((u) => u.role)).size}</b></div>
        <div className="tile"><span>Assigned users</span><b>{users.length}</b></div>
        <div className="tile"><span>Documents</span><b>{docs.length}</b></div>
      </div>
      <div className="panel scroll"><h2>Users</h2><table>
        <thead><tr><th>User</th><th>Role</th><th>Clearance</th><th>Departments</th><th>Readable docs</th><th>Status</th></tr></thead>
        <tbody>{users.map((u) => (
          <tr key={u.username}><td><div className="who"><div className="avatar">{u.username[0]}</div><b>{u.username}</b></div></td><td>{u.role}</td><td><Level n={u.clearance} /></td>
            <td>{u.role === "admin" ? "All" : (u.departments || []).join(", ") || <span className="muted">None</span>}</td><td>{readable(u)} of {docs.length}</td>
            <td><span className="status"><i className="dot" />Active</span></td></tr>))}</tbody></table></div>
      <div className="panel scroll matrix"><h2>Who can read what</h2><table>
        <thead><tr><th>Document</th>{users.map((u) => <th key={u.username}>{u.username}</th>)}</tr></thead>
        <tbody>{docs.map((d) => (
          <tr key={d.id}><td><b>{d.title}</b> <Level n={d.min_clearance} dept={d.department} /></td>
            {users.map((u) => <td key={u.username} className={can(u, d) ? "yes" : "no"}>{can(u, d) ? "✓" : "–"}</td>)}</tr>))}</tbody></table></div>
    </>
  );
}

function Analytics({ user, docs, call }) {
  const [d, setD] = useState(null);
  useEffect(() => { call("/analytics?days=14").then(setD).catch(() => setD(false)); }, [call]);
  if (d === null) return <p className="muted">Loading…</p>;
  if (!d) return <p className="muted">Couldn't load analytics.</p>;
  const perDay = d.per_day.map((x) => x.count);
  const maxDoc = Math.max(...d.top_docs.map((x) => x.count), 1), maxUser = Math.max(...d.by_user.map((x) => x.count), 1);
  const bySource = SOURCES.map(([n, , c]) => ({ label: n, color: c, value: docs.filter((x) => x.source === n).length }));
  const rated = d.helpful + d.not_useful;
  return (
    <>
      <Head title="Admin Analytics" sub="How people use the knowledge base over the last 14 days." user={user} />
      <div className="tiles">
        <div className="tile"><span>Questions</span><b>{d.total}</b><Spark values={perDay} /></div>
        <div className="tile"><span>Avg response time</span><b>{secs(d.avg_ms)}</b></div>
        <div className="tile"><span>Active users</span><b>{d.users}</b></div>
        <div className="tile"><span>No-result rate</span><b>{d.total ? Math.round((d.unanswered / d.total) * 100) : 0}%</b></div>
      </div>
      <div className="cols">
        <div className="panel"><h2>Questions per day</h2><BarChart data={d.per_day.map((x) => ({ label: x.date.slice(8), value: x.count }))} /></div>
        <div className="panel"><h2>Documents by source</h2>
          <div className="donutwrap"><Donut parts={bySource} /><div className="legend">{bySource.map((p) => <div key={p.label}><i style={{ background: p.color }} />{p.label} · {p.value}</div>)}</div></div></div>
      </div>
      <div className="cols">
        <div className="panel"><h2>Top accessed documents</h2>
          {d.top_docs.length === 0 ? <p className="empty">No data yet.</p> : <div className="rank">{d.top_docs.map((x) => <div className="r" key={x.id}><div><span>{x.title}</span><b>{x.count}</b></div><div className="track"><i style={{ width: `${(x.count / maxDoc) * 100}%` }} /></div></div>)}</div>}</div>
        <div className="panel"><h2>Usage by user</h2>
          {d.by_user.length === 0 ? <p className="empty">No data yet.</p> : <div className="rank">{d.by_user.map((x) => <div className="r" key={x.user}><div><span>{x.user}</span><b>{x.count}</b></div><div className="track"><i style={{ width: `${(x.count / maxUser) * 100}%` }} /></div></div>)}</div>}</div>
      </div>
      <div className="cols">
        <div className="panel"><h2>Recent activity</h2>{d.recent.length === 0 ? <p className="empty">No activity yet.</p> : d.recent.map((r, i) => <div className="act" key={i}><span>{r.question}</span><small>{r.user} · {fmt(r.at)}</small></div>)}</div>
        <div className="panel"><h2>Answer feedback</h2><div className="tiles" style={{ padding: 16, margin: 0 }}>
          <div className="tile"><span>Good answer</span><b>{d.helpful}</b></div><div className="tile"><span>Not useful</span><b>{d.not_useful}</b></div></div>
          <p className="note muted">{rated ? `${Math.round((d.helpful / rated) * 100)}% of rated answers were marked helpful.` : "No ratings yet."}</p></div>
      </div>
    </>
  );
}

function Audit({ user, docs, call }) {
  const [rows, setRows] = useState(null);
  useEffect(() => { call("/audit").then(setRows).catch(() => setRows([])); }, [call]);
  const title = useMemo(() => Object.fromEntries(docs.map((d) => [d.id, d.title])), [docs]);
  return (
    <>
      <Head title="Audit Log" sub="Every question asked and which documents were retrieved for it." user={user} />
      <div className="panel scroll">
        {!rows ? <p className="empty">Loading…</p> : rows.length === 0 ? <p className="empty">No questions asked yet.</p> : (
          <table><thead><tr><th>When</th><th>User</th><th>Question</th><th>Documents retrieved</th></tr></thead>
            <tbody>{rows.map((r, i) => (<tr key={i}><td className="muted" style={{ whiteSpace: "nowrap" }}>{fmt(r.at)}</td><td>{r.user}</td><td>{r.question}</td>
              <td>{r.doc_ids.length ? r.doc_ids.map((id) => title[id] || `#${id}`).join(", ") : <span className="muted">None</span>}</td></tr>))}</tbody></table>)}
      </div>
    </>
  );
}

export default function App() {
  const [session, setSession] = useState(() => JSON.parse(sessionStorage.getItem("sq") || "null"));
  const [view, setView] = useState("ask");
  const [docs, setDocs] = useState([]);
  const [filters, setFilters] = useState({ department: "", source: "", days: 0 });
  const logout = useCallback(() => { sessionStorage.removeItem("sq"); setSession(null); setDocs([]); setView("ask"); setFilters({ department: "", source: "", days: 0 }); }, []);
  const token = session?.token;
  const call = useCallback((path, opts) => api(path, token, opts).catch((e) => { if (e.status === 401) logout(); throw e; }), [token, logout]);
  const reload = useCallback(() => { if (token) call("/documents").then(setDocs).catch(() => {}); }, [token, call]);
  useEffect(reload, [reload]);

  if (!session) return <Login onLogin={(s) => { sessionStorage.setItem("sq", JSON.stringify(s)); setSession(s); }} />;
  const { user } = session;
  const admin = user.role === "admin";
  const nav = [["ask", "Ask AI", "spark"], ["library", "Source Library", "book"], ["dept", "Department Knowledge", "users"], ["history", "Answer History", "clock"], ["access", "Access Control", "shield"],
    ...(admin ? [["analytics", "Admin Analytics", "bar"], ["audit", "Audit Log", "list"]] : [])];
  const shared = { user, docs, call };
  return (
    <div className="app">
      <aside className="side">
        <div className="brand"><div className="logo"><Icon n="spark" /></div><div><b>SecureQuery</b><span>Internal Knowledge Search</span></div></div>
        <div className="org"><i>NF</i>Northgate Financial</div>
        <nav className="nav">{nav.map(([id, label, ic]) => <button key={id} className={view === id ? "active" : ""} onClick={() => setView(id)}><Icon n={ic} /><span>{label}</span></button>)}</nav>
        <div className="grow" />
        <div className="usercard">
          <div className="row"><div className="avatar">{user.username[0]}</div><div><b>{user.username}</b><small>{user.role} · Level {user.clearance}</small></div></div>
          <Meter n={user.clearance} />
          <button className="signout" onClick={logout}><Icon n="logout" />Sign out</button>
        </div>
      </aside>
      <main className="main">
        {view === "ask" && <Ask {...shared} filters={filters} setFilters={setFilters} go={setView} />}
        {view === "library" && <Library {...shared} reload={reload} />}
        {view === "dept" && <Departments {...shared} setFilters={setFilters} go={setView} />}
        {view === "history" && <History user={user} call={call} />}
        {view === "access" && <Access {...shared} />}
        {view === "analytics" && admin && <Analytics {...shared} />}
        {view === "audit" && admin && <Audit {...shared} />}
      </main>
    </div>
  );
}
