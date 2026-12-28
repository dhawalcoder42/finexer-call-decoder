import React, { useState, useEffect, useRef } from "react";
import {
  ArrowLeft, FileText, Trash2, Search, RefreshCw, Copy, Check,
  AlertTriangle, Loader2, Quote, Lightbulb, HelpCircle, TrendingUp, Clock,
  X, Inbox, Target, ShieldAlert, ListChecks, FileUp, Users, KeyRound,
  LogOut, Plus, BookOpen, Download, Repeat, BarChart3, Building2, UserSquare2, BadgeCheck
} from "lucide-react";

/* ------------------------------------------------------------------ */
/* Finexer design tokens (#3057C3 / #004AAD brand pair)                */
/* ------------------------------------------------------------------ */

const C = {
  bg: "#F5F7FB",
  surface: "#FFFFFF",
  ink: "#101B33",
  muted: "#56617A",
  faint: "#8A93A8",
  line: "#E2E6EF",
  accent: "#3057C3",
  accentDark: "#004AAD",
  accentSoft: "#E9EEFB",
  accentLine: "#C9D5F1",
  quoteBg: "#F1F5FD",
  amber: "#96610F",
  amberSoft: "#FAF1DD",
  red: "#B02A1C",
  redSoft: "#FBEDEA",
};

const GRAD = "linear-gradient(135deg, #3057C3, #004AAD)";

const F = {
  display: "'Space Grotesk', 'Inter', system-ui, sans-serif",
  body: "'Inter', system-ui, -apple-system, sans-serif",
  mono: "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace",
};

const APP_CSS = `
* { box-sizing: border-box; }
body { margin: 0; }
::selection { background: ${C.accentLine}; }
.fcd-row:focus-visible, .fcd-btn:focus-visible, .fcd-input:focus-visible { outline: 2px solid ${C.accent}; outline-offset: 2px; }
.fcd-row { transition: border-color 140ms ease, box-shadow 140ms ease; }
.fcd-row:hover { border-color: ${C.accentLine} !important; box-shadow: 0 1px 6px rgba(16,27,51,0.07); }
.fcd-input { border: 1px solid ${C.line}; border-radius: 8px; padding: 9px 12px; font-size: 13.5px; font-family: 'Inter', system-ui, sans-serif; color: ${C.ink}; background: #fff; width: 100%; outline: none; }
.fcd-input:focus { border-color: ${C.accent}; }
`;

const QUEUE_DELAY_MS = 6500;
const AUTH_KEY = "fcd-auth-v1";

const btnPrimary = {
  background: GRAD,
  color: "#fff",
  border: "none",
  borderRadius: 8,
  padding: "9px 16px",
  fontSize: 13.5,
  fontWeight: 600,
  cursor: "pointer",
};
const btnGhost = {
  background: C.surface,
  color: C.ink,
  border: "1px solid " + C.line,
  borderRadius: 8,
  padding: "8px 13px",
  fontSize: 13,
  fontWeight: 500,
  cursor: "pointer",
};

/* ------------------------------------------------------------------ */
/* Small utils                                                         */
/* ------------------------------------------------------------------ */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const fmtDate = (ts) => {
  try {
    return new Date(ts).toLocaleString("en-GB", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch (e) {
    return "";
  }
};

/* Day bucket helpers for the library. Calls arrive from Drive all day, so
   the list is grouped by the day they landed with the newest day first. */
const startOfDay = (ts) => {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

const dayLabel = (ts) => {
  if (!ts) return "No date";
  const today = startOfDay(Date.now());
  const day = startOfDay(ts);
  const diffDays = Math.round((today - day) / 86400000);
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  try {
    return new Date(ts).toLocaleDateString("en-GB", {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: day < today - 300 * 86400000 ? "numeric" : undefined,
    });
  } catch (e) {
    return "Earlier";
  }
};

const fmtTime = (ts) => {
  if (!ts) return "";
  try {
    return new Date(ts).toLocaleTimeString("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch (e) {
    return "";
  }
};

/* ------------------------------------------------------------------ */
/* Client names                                                        */
/*                                                                     */
/* Two sources, each unreliable on its own. The AI reads the name off  */
/* the call, so it sometimes only catches a first name ("Bryan"). The  */
/* filename carries whatever Otter was told the meeting was called,    */
/* which is usually the full name but often lowercase                  */
/* ("intro call - carl jones.txt"). Combining them gives one clean     */
/* name per call instead of the ragged mix the library used to show.   */

const titleCase = (s) =>
  s.replace(/\b[\p{L}][\p{L}'’-]*/gu, (w) =>
    w[0].toLocaleUpperCase() + w.slice(1)
  );

/** Strip Otter's wrapping off a transcript filename: the "Intro Call - "
 *  prefix, the "_transcript" suffix, the extension, and any " (2)" copy
 *  marker. Returns "" when nothing usable is left. */
export function nameFromFilename(filename) {
  if (!filename) return "";
  let s = String(filename)
    .replace(/\.(txt|md|docx?|pdf)$/i, "")
    .replace(/[_-]?transcript$/i, "")
    .replace(/\s*\(\d+\)$/, "")
    .trim();
  s = s.replace(/^(intro|discovery|demo|sales|catch[\s-]?up|follow[\s-]?up)\s+call\s*[-–—:]\s*/i, "");
  s = s.replace(/^call\s*[-–—:]\s*/i, "").trim();
  if (!s) return "";
  // Only fix casing when the name arrived all lower or all upper, so names
  // that are already cased properly (McKenzie, MTD) are left alone.
  if (s === s.toLocaleLowerCase() || s === s.toLocaleUpperCase()) s = titleCase(s);
  return s;
}

/** The name to show for a call. Prefers whichever of the two sources is
 *  more complete when they describe the same person. */
export function displayName(call) {
  if (!call) return "Untitled call";
  const fromFile = nameFromFilename(call.filename);
  const fromAi = (call.client_name || "").trim();

  if (!fromAi) return fromFile || call.filename || "Untitled call";
  if (!fromFile) return fromAi;

  const a = fromAi.toLocaleLowerCase();
  const b = fromFile.toLocaleLowerCase();
  // "Bryan" inside "Bryan Peppin": keep the fuller one.
  if (b.includes(a)) return fromFile;
  if (a.includes(b)) return fromAi;
  // Genuinely different: the AI actually read the call, so trust it, and
  // the filename still shows underneath as the secondary line.
  return fromAi;
}

/** Company or project to show under the name, when it adds something the
 *  name does not already say. */
export function displaySubtitle(call) {
  if (!call) return "";
  const co = (call.company_or_project || "").trim();
  if (!co) return "";
  const name = displayName(call).toLocaleLowerCase();
  const c = co.toLocaleLowerCase();
  if (c === name || name.includes(c) || c.includes(name)) return "";
  return co;
}

/** Up to two initials for the row avatar, taken from the resolved name. */
export function initialsOf(name) {
  const words = String(name || "")
    .split(/[\s._-]+/)
    .filter((w) => /[\p{L}\p{N}]/u.test(w));
  if (!words.length) return "?";
  const first = words[0][0];
  const second = words.length > 1 ? words[words.length - 1][0] : "";
  return (first + second).toLocaleUpperCase();
}

const SEEN_KEY = "fcd-last-seen-v1";

function loadLastSeen() {
  try {
    const raw = localStorage.getItem(SEEN_KEY);
    if (raw) return Number(raw);
    // First visit in this browser: look back a day rather than flagging the
    // entire back catalogue, so today's arrivals still stand out.
    const baseline = Date.now() - 24 * 60 * 60 * 1000;
    localStorage.setItem(SEEN_KEY, String(baseline));
    return baseline;
  } catch (e) {
    return Date.now() - 24 * 60 * 60 * 1000;
  }
}

function saveLastSeen(ts) {
  try {
    localStorage.setItem(SEEN_KEY, String(ts));
  } catch (e) {
    /* private window, the badge just will not persist */
  }
}

function loadAuth() {
  try {
    const raw = localStorage.getItem(AUTH_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (e) {
    /* fall through */
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch (e) {
    return false;
  }
}

function buildCopyText(call) {
  const i = call.insights;
  if (!i) return "";
  const lines = [];
  const head = [i.client_name, i.company_or_project].filter(Boolean).join(" | ");
  lines.push("CALL INSIGHTS: " + (head || call.filename));
  lines.push("File: " + call.filename);
  lines.push("");
  if (i.client_type || i.one_liner) {
    lines.push("WHO THEY ARE");
    if (i.client_type) lines.push(i.client_type);
    if (i.one_liner) lines.push(i.one_liner);
    lines.push("");
  }
  if (i.intent) { lines.push("INTENT"); lines.push(i.intent); lines.push(""); }
  if (i.use_case) { lines.push("USE CASE"); lines.push(i.use_case); lines.push(""); }
  const block = (title, arr) => {
    if (arr && arr.length) {
      lines.push(title);
      arr.forEach((x) => lines.push("- " + x));
      lines.push("");
    }
  };
  block("PAIN POINTS", i.pain_points);
  if (i.verbatim_quotes && i.verbatim_quotes.length) {
    lines.push("WHAT THEY SAID (VERBATIM)");
    i.verbatim_quotes.forEach((q) =>
      lines.push('"' + q.quote + '" - ' + q.speaker + " [" + q.signal + "]")
    );
    lines.push("");
  }
  block("QUESTIONS THEY ASKED", i.questions_they_asked);
  block("OBJECTIONS AND CONCERNS", i.objections_or_concerns);
  block("BUYING SIGNALS", i.buying_signals);
  if (i.timeline_and_scale) {
    lines.push("Timeline and scale: " + i.timeline_and_scale);
    lines.push("");
  }
  if (i.competitors_mentioned && i.competitors_mentioned.length) {
    lines.push("COMPETITORS MENTIONED");
    lines.push(i.competitors_mentioned.join(", "));
    lines.push("");
  }
  block("CONTENT ANGLES", i.content_angles);
  block("NEXT STEPS", i.next_steps);
  return lines.join("\n").trim();
}

/* ------------------------------------------------------------------ */
/* Brand mark                                                          */
/* ------------------------------------------------------------------ */

function FMark({ size = 30 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect x="4" y="3" width="7" height="26" rx="2.5" fill="#3057C3" />
      <rect x="4" y="3" width="24" height="7" rx="2.5" fill="#3057C3" />
      <rect x="4" y="14" width="17" height="6.5" rx="2.5" fill="#004AAD" />
    </svg>
  );
}

function Logo({ size = 30 }) {
  const [imgOk, setImgOk] = useState(true);
  if (imgOk) {
    return (
      <img
        src="https://finexer.com/content/images/logo/finexer-d.svg"
        alt="Finexer"
        style={{ height: size, display: "block" }}
        onError={() => setImgOk(false)}
      />
    );
  }
  return <FMark size={size} />;
}

/* ------------------------------------------------------------------ */
/* Presentational bits                                                 */
/* ------------------------------------------------------------------ */

function NewPill({ label = "NEW" }) {
  return (
    <span style={{
      fontFamily: F.mono, fontSize: 10, fontWeight: 700, color: "#0D7A3E",
      background: "#E6F7EE", border: "1px solid #A8DFC0",
      borderRadius: 999, padding: "2px 7px", letterSpacing: "0.04em",
      flexShrink: 0, whiteSpace: "nowrap",
    }}>{label}</span>
  );
}

function StatusChip({ status }) {
  const base = {
    fontFamily: F.mono,
    fontSize: 11,
    fontWeight: 500,
    padding: "3px 8px",
    borderRadius: 999,
    whiteSpace: "nowrap",
    display: "inline-flex",
    alignItems: "center",
    gap: 5,
  };
  if (status === "done")
    return (
      <span style={{ ...base, background: C.accentSoft, color: C.accent }}>
        <Check size={11} /> decoded
      </span>
    );
  if (status === "processing")
    return (
      <span style={{ ...base, background: C.amberSoft, color: C.amber }}>
        <Loader2 size={11} className="animate-spin" /> analyzing
      </span>
    );
  if (status === "error")
    return (
      <span style={{ ...base, background: C.redSoft, color: C.red }}>
        <AlertTriangle size={11} /> failed
      </span>
    );
  return (
    <span style={{ ...base, background: "#ECEFF5", color: C.muted }}>
      queued
    </span>
  );
}

function RoleBadge({ role }) {
  const map = {
    admin: { bg: C.accentSoft, fg: C.accent },
    writer: { bg: "#EAF6EE", fg: "#1E7A45" },
    viewer: { bg: "#ECEFF5", fg: C.muted },
  };
  const s = map[role] || map.viewer;
  return (
    <span
      style={{
        fontFamily: F.mono,
        fontSize: 10.5,
        fontWeight: 500,
        color: s.fg,
        background: s.bg,
        borderRadius: 999,
        padding: "2px 8px",
      }}
    >
      {role}
    </span>
  );
}

function SectionCard({ icon: Icon, title, children, tone }) {
  const accent = tone === "accent";
  return (
    <div
      className="rounded-xl p-5"
      style={{
        background: accent ? C.accentSoft : C.surface,
        border: "1px solid " + (accent ? C.accentLine : C.line),
      }}
    >
      <div className="flex items-center gap-2 mb-3">
        <Icon size={15} style={{ color: C.accent }} />
        <h3
          style={{
            fontFamily: F.display,
            fontSize: 13,
            fontWeight: 600,
            letterSpacing: "0.04em",
            textTransform: "uppercase",
            color: C.ink,
            margin: 0,
          }}
        >
          {title}
        </h3>
      </div>
      {children}
    </div>
  );
}

function Bullets({ items }) {
  return (
    <ul className="m-0 p-0" style={{ listStyle: "none" }}>
      {items.map((x, i) => (
        <li
          key={i}
          className="flex gap-2"
          style={{ fontSize: 14, lineHeight: 1.55, color: C.ink, padding: "3px 0" }}
        >
          <span style={{ color: C.accent, flexShrink: 0 }}>&#8226;</span>
          <span>{x}</span>
        </li>
      ))}
    </ul>
  );
}

const SIGNAL_STYLE = {
  pain: { bg: C.redSoft, fg: C.red },
  objection: { bg: C.amberSoft, fg: C.amber },
  intent: { bg: C.accentSoft, fg: C.accent },
  goal: { bg: C.accentSoft, fg: C.accent },
  context: { bg: "#ECEFF5", fg: C.muted },
};

function QuoteCard({ q }) {
  const s = SIGNAL_STYLE[q.signal] || SIGNAL_STYLE.context;
  return (
    <div
      className="rounded-lg p-4"
      style={{ background: C.quoteBg, borderLeft: "3px solid " + C.accent }}
    >
      <div className="flex items-center gap-2 mb-2" style={{ flexWrap: "wrap" }}>
        <span
          style={{
            fontFamily: F.mono,
            fontSize: 10,
            fontWeight: 500,
            letterSpacing: "0.08em",
            color: C.accent,
            background: C.surface,
            border: "1px solid " + C.accentLine,
            borderRadius: 4,
            padding: "2px 6px",
          }}
        >
          VERBATIM
        </span>
        <span
          style={{
            fontFamily: F.mono,
            fontSize: 10,
            fontWeight: 500,
            color: s.fg,
            background: s.bg,
            borderRadius: 4,
            padding: "2px 6px",
          }}
        >
          {q.signal}
        </span>
        <span style={{ fontSize: 12, color: C.muted }}>{q.speaker}</span>
      </div>
      <p style={{ margin: 0, fontSize: 14.5, lineHeight: 1.6, color: C.ink }}>
        &ldquo;{q.quote}&rdquo;
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Login screen                                                        */
/* ------------------------------------------------------------------ */

function LoginScreen({ onLogin, busy, error }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const submit = () => {
    if (!busy) onLogin(email, password);
  };
  return (
    <div
      className="min-h-screen flex items-center justify-center px-5"
      style={{ background: C.bg, fontFamily: F.body }}
    >
      <div style={{ width: "100%", maxWidth: 380 }}>
        <div
          className="rounded-xl"
          style={{
            background: C.surface,
            border: "1px solid " + C.line,
            overflow: "hidden",
            boxShadow: "0 8px 30px rgba(16,27,51,0.08)",
          }}
        >
          <div style={{ height: 5, background: GRAD }} />
          <div style={{ padding: "30px 28px 28px" }}>
            <div className="flex items-center gap-3 mb-5">
              <Logo size={34} />
              <div>
                <div
                  style={{
                    fontFamily: F.mono,
                    fontSize: 10,
                    letterSpacing: "0.14em",
                    color: C.accent,
                    fontWeight: 500,
                  }}
                >
                  FINEXER &#183; INTERNAL
                </div>
                <div
                  style={{
                    fontFamily: F.display,
                    fontSize: 21,
                    fontWeight: 700,
                    color: C.ink,
                    lineHeight: 1.15,
                  }}
                >
                  Call Decoder
                </div>
              </div>
            </div>

            <label style={{ fontSize: 12.5, fontWeight: 600, color: C.muted, display: "block", marginBottom: 5 }}>
              Email
            </label>
            <input
              className="fcd-input"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@finexer.com"
              style={{ marginBottom: 14 }}
              onKeyDown={(e) => e.key === "Enter" && submit()}
            />
            <label style={{ fontSize: 12.5, fontWeight: 600, color: C.muted, display: "block", marginBottom: 5 }}>
              Password
            </label>
            <input
              className="fcd-input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Your password"
              style={{ marginBottom: 16 }}
              onKeyDown={(e) => e.key === "Enter" && submit()}
            />
            {error && (
              <div
                className="rounded-lg flex items-center gap-2"
                style={{
                  background: C.redSoft,
                  color: C.red,
                  fontSize: 12.5,
                  padding: "9px 12px",
                  marginBottom: 14,
                }}
              >
                <AlertTriangle size={13} style={{ flexShrink: 0 }} /> {error}
              </div>
            )}
            <button
              className="fcd-btn w-full flex items-center justify-center gap-2"
              onClick={submit}
              disabled={busy}
              style={{ ...btnPrimary, width: "100%", padding: "11px 16px", opacity: busy ? 0.75 : 1 }}
            >
              {busy && <Loader2 size={14} className="animate-spin" />} Sign in
            </button>
            <p style={{ fontSize: 11.5, color: C.faint, margin: "14px 0 0", lineHeight: 1.5 }}>
              Access is managed by the admin. If you do not have a login, ask them to add your email.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Admin panel                                                         */
/* ------------------------------------------------------------------ */

function AdminPanel({ api, me, showNotice }) {
  const [users, setUsers] = useState(null);
  const [form, setForm] = useState({ email: "", name: "", role: "writer", password: "" });
  const [busy, setBusy] = useState(false);
  const [resetFor, setResetFor] = useState(null);
  const [resetPass, setResetPass] = useState("");
  const [confirmRemove, setConfirmRemove] = useState(null);

  const load = async () => {
    try {
      const d = await api("/.netlify/functions/users");
      setUsers(d.users);
    } catch (e) {
      showNotice(e.message);
      setUsers([]);
    }
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, []);

  const addUser = async () => {
    setBusy(true);
    try {
      await api("/.netlify/functions/users", {
        method: "POST",
        body: { action: "add", ...form },
      });
      setForm({ email: "", name: "", role: "writer", password: "" });
      showNotice("User added. Share the password with them directly.");
      await load();
    } catch (e) {
      showNotice(e.message);
    }
    setBusy(false);
  };

  const changeRole = async (email, role) => {
    try {
      await api("/.netlify/functions/users", {
        method: "POST",
        body: { action: "update_role", email, role },
      });
      await load();
    } catch (e) {
      showNotice(e.message);
      await load();
    }
  };

  const savePassword = async () => {
    try {
      await api("/.netlify/functions/users", {
        method: "POST",
        body: { action: "set_password", email: resetFor, password: resetPass },
      });
      showNotice("Password updated for " + resetFor + ".");
      setResetFor(null);
      setResetPass("");
    } catch (e) {
      showNotice(e.message);
    }
  };

  const removeUser = async (email) => {
    try {
      await api("/.netlify/functions/users", {
        method: "POST",
        body: { action: "remove", email },
      });
      showNotice("Removed " + email + ".");
      setConfirmRemove(null);
      await load();
    } catch (e) {
      showNotice(e.message);
    }
  };

  return (
    <div>
      <h2 style={{ fontFamily: F.display, fontSize: 22, fontWeight: 700, margin: "0 0 4px" }}>
        Team access
      </h2>
      <p style={{ fontSize: 13.5, color: C.muted, margin: "0 0 20px", lineHeight: 1.55 }}>
        Add teammates by email, set their password, and choose a role. Admin manages
        everything, writers upload and decode calls, viewers can only read.
      </p>

      {/* add user */}
      <div
        className="rounded-xl p-5 mb-5"
        style={{ background: C.surface, border: "1px solid " + C.line }}
      >
        <div className="flex items-center gap-2 mb-4">
          <Plus size={15} style={{ color: C.accent }} />
          <h3
            style={{
              fontFamily: F.display, fontSize: 13, fontWeight: 600,
              letterSpacing: "0.04em", textTransform: "uppercase", margin: 0,
            }}
          >
            Add a teammate
          </h3>
        </div>
        <div className="grid md:grid-cols-2 gap-3">
          <input className="fcd-input" placeholder="Email" type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <input className="fcd-input" placeholder="Name (optional)"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <select className="fcd-input" value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value })}>
            <option value="writer">Writer, can upload and decode</option>
            <option value="viewer">Viewer, read only</option>
            <option value="admin">Admin, full control</option>
          </select>
          <input className="fcd-input" placeholder="Password for them (min 8 chars)" type="text"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </div>
        <button
          className="fcd-btn mt-4 flex items-center gap-2"
          style={{ ...btnPrimary, opacity: busy ? 0.75 : 1 }}
          disabled={busy}
          onClick={addUser}
        >
          {busy && <Loader2 size={13} className="animate-spin" />} Add user
        </button>
      </div>

      {/* user list */}
      {users === null ? (
        <div className="flex items-center gap-2" style={{ color: C.muted, fontSize: 13.5 }}>
          <Loader2 size={14} className="animate-spin" /> Loading team
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {users.map((u) => (
            <div
              key={u.email}
              className="rounded-xl"
              style={{ background: C.surface, border: "1px solid " + C.line, padding: "13px 16px" }}
            >
              <div className="flex items-center gap-3" style={{ flexWrap: "wrap" }}>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: 14, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis" }}>
                    {u.name || u.email}
                    {u.email === me.email && (
                      <span style={{ color: C.faint, fontWeight: 400, fontSize: 12 }}> (you)</span>
                    )}
                  </div>
                  <div style={{ fontSize: 12, color: C.muted, fontFamily: F.mono }}>{u.email}</div>
                </div>
                <RoleBadge role={u.role} />
                {u.email !== me.email && (
                  <>
                    <select
                      className="fcd-input"
                      style={{ width: "auto", padding: "6px 8px", fontSize: 12.5 }}
                      value={u.role}
                      onChange={(e) => changeRole(u.email, e.target.value)}
                    >
                      <option value="admin">admin</option>
                      <option value="writer">writer</option>
                      <option value="viewer">viewer</option>
                    </select>
                    <button
                      className="fcd-btn flex items-center gap-1"
                      style={{ ...btnGhost, padding: "6px 10px", fontSize: 12.5 }}
                      onClick={() => { setResetFor(resetFor === u.email ? null : u.email); setResetPass(""); }}
                    >
                      <KeyRound size={12} /> Reset password
                    </button>
                    {confirmRemove === u.email ? (
                      <button
                        className="fcd-btn"
                        style={{ ...btnGhost, background: C.red, color: "#fff", border: "none", padding: "6px 10px", fontSize: 12.5 }}
                        onClick={() => removeUser(u.email)}
                      >
                        Confirm remove
                      </button>
                    ) : (
                      <button
                        className="fcd-btn"
                        title="Remove user"
                        style={{ background: "none", border: "none", color: C.faint, cursor: "pointer", padding: 4 }}
                        onClick={() => {
                          setConfirmRemove(u.email);
                          setTimeout(() => setConfirmRemove(null), 3000);
                        }}
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </>
                )}
              </div>
              {resetFor === u.email && (
                <div className="flex items-center gap-2 mt-3">
                  <input
                    className="fcd-input"
                    style={{ maxWidth: 280 }}
                    placeholder="New password (min 8 chars)"
                    value={resetPass}
                    onChange={(e) => setResetPass(e.target.value)}
                  />
                  <button className="fcd-btn" style={btnPrimary} onClick={savePassword}>
                    Save
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Change password panel                                               */
/* ------------------------------------------------------------------ */

function PasswordPanel({ api, showNotice, onClose }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      await api("/.netlify/functions/auth", {
        method: "POST",
        body: { action: "change_password", currentPassword: current, newPassword: next },
      });
      showNotice("Password changed.");
      onClose();
    } catch (e) {
      showNotice(e.message);
    }
    setBusy(false);
  };
  return (
    <div
      className="rounded-xl p-5 mb-5"
      style={{ background: C.surface, border: "1px solid " + C.line }}
    >
      <div className="flex items-center gap-2 mb-4">
        <KeyRound size={15} style={{ color: C.accent }} />
        <h3 style={{ fontFamily: F.display, fontSize: 13, fontWeight: 600, letterSpacing: "0.04em", textTransform: "uppercase", margin: 0 }}>
          Change your password
        </h3>
      </div>
      <div className="grid md:grid-cols-2 gap-3">
        <input className="fcd-input" type="password" placeholder="Current password"
          value={current} onChange={(e) => setCurrent(e.target.value)} />
        <input className="fcd-input" type="password" placeholder="New password (min 8 chars)"
          value={next} onChange={(e) => setNext(e.target.value)} />
      </div>
      <div className="flex items-center gap-2 mt-4">
        <button className="fcd-btn" style={{ ...btnPrimary, opacity: busy ? 0.75 : 1 }} disabled={busy} onClick={save}>
          Save password
        </button>
        <button className="fcd-btn" style={btnGhost} onClick={onClose}>Cancel</button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Shared download helper                                              */
/* ------------------------------------------------------------------ */

function downloadBlob(content, mime, filename) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/* ------------------------------------------------------------------ */
/* Sales Call FAQ panel                                                */
/* ------------------------------------------------------------------ */

function faqToText(faq) {
  const lines = [];
  lines.push("FINEXER SALES CALL FAQ");
  lines.push(
    "Built from " + faq.totalCalls + " decoded client intro calls. Counts show how many clients asked each question."
  );
  lines.push("");
  for (const cat of faq.categories) {
    lines.push(cat.title.toUpperCase());
    for (const it of cat.items) {
      lines.push(
        "- " + it.question + " (asked by " + it.count +
        (it.asked_by.length ? ": " + it.asked_by.join(", ") : "") + ")"
      );
    }
    lines.push("");
  }
  if (faq.pain_points && faq.pain_points.length) {
    lines.push("PAIN POINTS AND HOW FINEXER ANSWERS THEM");
    for (const p of faq.pain_points) {
      lines.push(
        "- " + p.pain + " (raised by " + p.count +
        (p.raised_by.length ? ": " + p.raised_by.join(", ") : "") + ")"
      );
      if (p.solution) lines.push("  Finexer angle: " + p.solution);
    }
    lines.push("");
  }
  if (faq.common_objections && faq.common_objections.length) {
    lines.push("COMMON OBJECTIONS AND CONCERNS");
    for (const o of faq.common_objections) {
      lines.push(
        "- " + o.objection + " (raised by " + o.count +
        (o.raised_by.length ? ": " + o.raised_by.join(", ") : "") + ")"
      );
    }
  }
  return lines.join("\n").trim();
}

function faqToWordHtml(faq) {
  const esc = (s) =>
    String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  let html =
    "<html><head><meta charset='utf-8'><title>Finexer Sales Call FAQ</title></head>" +
    "<body style='font-family:Calibri,Arial,sans-serif;color:#101B33;'>" +
    "<h1 style='color:#004AAD;'>Finexer Sales Call FAQ</h1>" +
    "<p>Built from " + faq.totalCalls +
    " decoded client intro calls. Counts show how many clients asked each question.</p>";
  for (const cat of faq.categories) {
    html += "<h2 style='color:#3057C3;'>" + esc(cat.title) + "</h2><ul>";
    for (const it of cat.items) {
      html +=
        "<li><b>" + esc(it.question) + "</b> <span style='color:#56617A;'>(asked by " +
        it.count + (it.asked_by.length ? ": " + esc(it.asked_by.join(", ")) : "") +
        ")</span></li>";
    }
    html += "</ul>";
  }
  if (faq.pain_points && faq.pain_points.length) {
    html += "<h2 style='color:#3057C3;'>Pain points and how Finexer answers them</h2><ul>";
    for (const p of faq.pain_points) {
      html +=
        "<li><b>" + esc(p.pain) + "</b> <span style='color:#56617A;'>(raised by " +
        p.count + (p.raised_by.length ? ": " + esc(p.raised_by.join(", ")) : "") +
        ")</span>" +
        (p.solution
          ? "<br/><span style='color:#004AAD;'>Finexer angle: " + esc(p.solution) + "</span>"
          : "") +
        "</li>";
    }
    html += "</ul>";
  }
  if (faq.common_objections && faq.common_objections.length) {
    html += "<h2 style='color:#3057C3;'>Common objections and concerns</h2><ul>";
    for (const o of faq.common_objections) {
      html +=
        "<li><b>" + esc(o.objection) + "</b> <span style='color:#56617A;'>(raised by " +
        o.count + (o.raised_by.length ? ": " + esc(o.raised_by.join(", ")) : "") +
        ")</span></li>";
    }
    html += "</ul>";
  }
  html += "</body></html>";
  return html;
}

function faqToCsv(faq) {
  const q = (s) => '"' + String(s).replace(/"/g, '""') + '"';
  const rows = [["Section", "Category", "Question / objection / pain point", "Times raised", "Raised by", "Finexer answer"]];
  for (const cat of faq.categories) {
    for (const it of cat.items) {
      rows.push(["Question", cat.title, it.question, it.count, it.asked_by.join("; "), ""]);
    }
  }
  for (const p of faq.pain_points || []) {
    rows.push(["Pain point", "Pain points", p.pain, p.count, (p.raised_by || []).join("; "), p.solution || ""]);
  }
  for (const o of faq.common_objections || []) {
    rows.push(["Objection", "Objections", o.objection, o.count, (o.raised_by || []).join("; "), ""]);
  }
  return rows.map((r) => r.map(q).join(",")).join("\r\n");
}

function FaqPanel({ api, showNotice, canEdit }) {
  const [faq, setFaq] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [copiedFaq, setCopiedFaq] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const d = await api("/.netlify/functions/faq");
        if (d && d.faq) setFaq(d.faq);
      } catch (e) {
        if (e.status !== 401) showNotice(e.message);
      }
      setLoading(false);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const generate = async () => {
    setBusy(true);
    try {
      const d = await api("/.netlify/functions/faq", {
        method: "POST",
        body: { action: "generate" },
      });
      setFaq(d.faq);
      showNotice("FAQ generated and saved. The whole team now sees this version.");
    } catch (e) {
      showNotice(e.message);
    }
    setBusy(false);
  };

  return (
    <div>
      <h2 style={{ fontFamily: F.display, fontSize: 22, fontWeight: 700, margin: "0 0 4px" }}>
        Sales Call FAQ
      </h2>
      <p style={{ fontSize: 13.5, color: C.muted, margin: "0 0 16px", lineHeight: 1.55 }}>
        Every question clients asked across all decoded calls, merged and grouped
        by theme with counts. The FAQ is generated once, saved, and shared with
        the whole team. Regenerate only after new calls are decoded.
      </p>

      <div className="flex items-center gap-2 mb-5" style={{ flexWrap: "wrap" }}>
        {canEdit && (
          <button
            className="fcd-btn flex items-center gap-2"
            style={{ ...btnPrimary, opacity: busy ? 0.75 : 1 }}
            disabled={busy}
            onClick={generate}
          >
            {busy ? <Loader2 size={14} className="animate-spin" /> : <BookOpen size={14} />}
            {faq ? "Regenerate FAQ" : "Generate FAQ"}
          </button>
        )}
        {faq && (
          <>
            <button
              className="fcd-btn flex items-center gap-2"
              style={btnGhost}
              onClick={() =>
                downloadBlob(
                  faqToWordHtml(faq),
                  "application/msword",
                  "Finexer-Sales-Call-FAQ.doc"
                )
              }
            >
              <Download size={13} /> Word
            </button>
            <button
              className="fcd-btn flex items-center gap-2"
              style={btnGhost}
              onClick={() =>
                downloadBlob(faqToCsv(faq), "text/csv;charset=utf-8", "Finexer-Sales-Call-FAQ.csv")
              }
            >
              <Download size={13} /> Excel (CSV)
            </button>
            <button
              className="fcd-btn flex items-center gap-2"
              style={btnGhost}
              onClick={async () => {
                const ok = await copyToClipboard(faqToText(faq));
                if (ok) { setCopiedFaq(true); setTimeout(() => setCopiedFaq(false), 2000); }
                else showNotice("Copy failed in this browser.");
              }}
            >
              {copiedFaq ? <Check size={13} /> : <Copy size={13} />}
              {copiedFaq ? "Copied" : "Copy"}
            </button>
          </>
        )}
      </div>

      {(loading || (busy && !faq)) && (
        <div className="flex items-center gap-2" style={{ color: C.muted, fontSize: 13.5 }}>
          <Loader2 size={14} className="animate-spin" />
          {loading
            ? "Loading the saved FAQ"
            : "Reading every decoded call and grouping the questions, this takes a few seconds"}
        </div>
      )}

      {!loading && !busy && !faq && (
        <div className="rounded-xl text-center"
          style={{ border: "1px dashed #C3CBDC", background: C.surface, padding: "36px 24px" }}>
          <BookOpen size={24} style={{ color: C.faint, margin: "0 auto 10px", display: "block" }} />
          <p style={{ margin: 0, fontSize: 13.5, color: C.muted, lineHeight: 1.6 }}>
            {canEdit
              ? "No FAQ generated yet. Click Generate FAQ once, it will be saved for the whole team."
              : "No FAQ generated yet. Ask a writer or admin to generate it."}
          </p>
        </div>
      )}

      {faq && (
        <div className="flex flex-col gap-4">
          <div style={{ fontFamily: F.mono, fontSize: 11.5, color: C.faint }}>
            Built from {faq.totalCalls} decoded calls &#183; generated {fmtDate(faq.generatedAt)}
          </div>
          {faq.categories.map((cat, ci) => (
            <SectionCard key={ci} icon={HelpCircle} title={cat.title}>
              <ul className="m-0 p-0" style={{ listStyle: "none" }}>
                {cat.items.map((it, ii) => (
                  <li key={ii} style={{ padding: "7px 0", borderTop: ii ? "1px solid " + C.line : "none" }}>
                    <div className="flex items-start gap-2">
                      <span style={{ color: C.accent, flexShrink: 0, lineHeight: 1.55 }}>&#8226;</span>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 14, lineHeight: 1.55, color: C.ink, fontWeight: 500 }}>
                          {it.question}
                        </div>
                        <div style={{ fontFamily: F.mono, fontSize: 11, color: C.faint, marginTop: 2 }}>
                          asked by {it.count}
                          {it.asked_by.length ? ": " + it.asked_by.join(", ") : ""}
                        </div>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </SectionCard>
          ))}
          {faq.pain_points && faq.pain_points.length > 0 && (
            <SectionCard icon={AlertTriangle} title="Pain points and how Finexer answers them">
              <ul className="m-0 p-0" style={{ listStyle: "none" }}>
                {faq.pain_points.map((p, pi) => (
                  <li key={pi} style={{ padding: "9px 0", borderTop: pi ? "1px solid " + C.line : "none" }}>
                    <div className="flex items-start gap-2">
                      <span style={{ color: C.accent, flexShrink: 0, lineHeight: 1.55 }}>&#8226;</span>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 14, lineHeight: 1.55, color: C.ink, fontWeight: 500 }}>
                          {p.pain}
                        </div>
                        <div style={{ fontFamily: F.mono, fontSize: 11, color: C.faint, marginTop: 2 }}>
                          raised by {p.count}
                          {p.raised_by.length ? ": " + p.raised_by.join(", ") : ""}
                        </div>
                        {p.solution && (
                          <div
                            className="rounded-lg"
                            style={{
                              background: C.accentSoft,
                              border: "1px solid " + C.accentLine,
                              padding: "8px 11px",
                              marginTop: 7,
                              fontSize: 13,
                              lineHeight: 1.55,
                              color: C.ink,
                            }}
                          >
                            <span style={{ fontFamily: F.mono, fontSize: 10, letterSpacing: "0.08em", color: C.accent, display: "block", marginBottom: 2 }}>
                              FINEXER ANGLE
                            </span>
                            {p.solution}
                          </div>
                        )}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
              <p style={{ margin: "10px 0 0", fontSize: 11.5, color: C.faint }}>
                Angles are based on Finexer's positioning and what was said on
                calls. Verify specifics like pricing before quoting them to a client.
              </p>
            </SectionCard>
          )}
          {faq.common_objections && faq.common_objections.length > 0 && (
            <SectionCard icon={ShieldAlert} title="Common objections and concerns" tone="accent">
              <ul className="m-0 p-0" style={{ listStyle: "none" }}>
                {faq.common_objections.map((o, oi) => (
                  <li key={oi} style={{ padding: "7px 0", borderTop: oi ? "1px solid " + C.accentLine : "none" }}>
                    <div className="flex items-start gap-2">
                      <span style={{ color: C.accent, flexShrink: 0, lineHeight: 1.55 }}>&#8226;</span>
                      <div>
                        <div style={{ fontSize: 14, lineHeight: 1.55, color: C.ink, fontWeight: 500 }}>
                          {o.objection}
                        </div>
                        <div style={{ fontFamily: F.mono, fontSize: 11, color: C.faint, marginTop: 2 }}>
                          raised by {o.count}
                          {o.raised_by && o.raised_by.length ? ": " + o.raised_by.join(", ") : ""}
                        </div>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </SectionCard>
          )}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Sales Intelligence panel (replaces the old Switchers report)        */
/* ------------------------------------------------------------------ */

const REL_STYLE = {
  "switching from": { bg: "#EAF6EE", fg: "#1E7A45" },
  evaluating: { bg: "#FAF1DD", fg: "#96610F" },
  "currently using": { bg: "#E9EEFB", fg: "#3057C3" },
  mentioned: { bg: "#ECEFF5", fg: "#56617A" },
};

const DEAL_OPTIONS = ["open", "engaged", "converted", "lost"];
const DEAL_STYLE = {
  converted: { bg: "#EAF6EE", fg: "#1E7A45" },
  engaged: { bg: "#E9EEFB", fg: "#3057C3" },
  "at risk": { bg: "#FAF1DD", fg: "#96610F" },
  lost: { bg: "#FBEDEA", fg: "#B02A1C" },
  open: { bg: "#ECEFF5", fg: "#56617A" },
};

function DealChip({ status, manual }) {
  const s = DEAL_STYLE[status] || DEAL_STYLE.open;
  return (
    <span
      title={manual ? "Set manually by the team" : "Guessed from the call. Set it manually on the call page."}
      style={{
        fontFamily: F.mono, fontSize: 10.5, fontWeight: 500, whiteSpace: "nowrap",
        color: s.fg, background: s.bg, borderRadius: 999, padding: "2px 8px",
        border: manual ? "1px solid " + s.fg + "33" : "1px dashed " + s.fg + "66",
        flexShrink: 0,
      }}
    >
      {status}{manual ? "" : " ?"}
    </span>
  );
}

function intelToText(r) {
  const lines = [];
  lines.push("FINEXER SALES INTELLIGENCE REPORT");
  lines.push(
    "Built from " + r.totalCalls + " decoded calls (" + r.analyzedCalls + " analysed). Statuses without a team-set value are guesses from the call."
  );
  lines.push("");
  lines.push("PRODUCT INTEREST");
  for (const p of r.products || []) lines.push("- " + p.name + ": " + p.count);
  lines.push("");
  lines.push("TOP ISSUES CLIENTS TALK ABOUT");
  for (const t of r.issues || []) {
    lines.push("- " + t.theme + " (" + t.count + " calls): " + t.clients.map((c) => c.label).join(", "));
    for (const ex of t.examples || []) lines.push('    e.g. "' + ex + '"');
  }
  lines.push("");
  lines.push("ALTERNATIVES AND WHY FINEXER");
  for (const comp of r.alternatives || []) {
    lines.push(comp.name.toUpperCase() + " (" + comp.clients.length + " clients)");
    for (const cl of comp.clients) {
      lines.push("- " + cl.label + " [" + cl.relationship + ", " + cl.status + (cl.manual ? "" : " guess") + "]");
      if (cl.why_alternative) lines.push("    Why the alternative: " + cl.why_alternative);
      if (cl.why_finexer) lines.push("    Why Finexer: " + cl.why_finexer);
    }
  }
  lines.push("");
  lines.push("INDUSTRIES");
  for (const ind of r.industries || []) {
    lines.push("- " + ind.name + " (" + ind.count + "): top issues " + (ind.top_issues.join("; ") || "none") + ". Clients: " + ind.clients.join(", "));
  }
  return lines.join("\n").trim();
}

function intelToWordHtml(r) {
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  let html =
    "<html><head><meta charset='utf-8'><title>Finexer Sales Intelligence Report</title></head>" +
    "<body style='font-family:Calibri,Arial,sans-serif;color:#101B33;'>" +
    "<h1 style='color:#004AAD;'>Finexer Sales Intelligence Report</h1>" +
    "<p>Built from " + r.totalCalls + " decoded calls (" + r.analyzedCalls + " analysed). Statuses marked (guess) were inferred from the call, not set by the team.</p>";
  html += "<h2 style='color:#3057C3;'>Product interest</h2><ul>";
  for (const p of r.products || []) html += "<li>" + esc(p.name) + ": " + p.count + "</li>";
  html += "</ul><h2 style='color:#3057C3;'>Top issues clients talk about</h2>";
  for (const t of r.issues || []) {
    html += "<p style='margin-bottom:2px;'><b>" + esc(t.theme) + "</b> (" + t.count + " calls): " + esc(t.clients.map((c) => c.label).join(", ")) + "</p>";
    if (t.examples && t.examples.length) {
      html += "<ul style='margin-top:2px;'>";
      for (const ex of t.examples) html += "<li><i>" + esc(ex) + "</i></li>";
      html += "</ul>";
    }
  }
  html += "<h2 style='color:#3057C3;'>Alternatives and why Finexer</h2>";
  for (const comp of r.alternatives || []) {
    html += "<h3>" + esc(comp.name) + " (" + comp.clients.length + " clients)</h3>";
    for (const cl of comp.clients) {
      html += "<p style='margin-bottom:2px;'><b>" + esc(cl.label) + "</b> <span style='color:#56617A;'>[" + esc(cl.relationship) + ", " + esc(cl.status) + (cl.manual ? "" : " guess") + "]</span>";
      if (cl.why_alternative) html += "<br/>Why the alternative: " + esc(cl.why_alternative);
      if (cl.why_finexer) html += "<br/><span style='color:#004AAD;'>Why Finexer: " + esc(cl.why_finexer) + "</span>";
      html += "</p>";
    }
  }
  html += "<h2 style='color:#3057C3;'>Industries</h2><ul>";
  for (const ind of r.industries || []) {
    html += "<li><b>" + esc(ind.name) + "</b> (" + ind.count + "): top issues " + esc(ind.top_issues.join("; ") || "none") + ". Clients: " + esc(ind.clients.join(", ")) + "</li>";
  }
  html += "</ul></body></html>";
  return html;
}

function intelToCsv(r) {
  const q = (s) => '"' + String(s).replace(/"/g, '""') + '"';
  const rows = [["Section", "Group", "Client", "Status", "Relationship", "Detail"]];
  for (const t of r.issues || []) {
    for (const c of t.clients) {
      rows.push(["Issue", t.theme, c.label, c.status + (c.manual ? "" : " (guess)"), "", (t.examples || []).join(" | ")]);
    }
  }
  for (const comp of r.alternatives || []) {
    for (const cl of comp.clients) {
      rows.push([
        "Alternative", comp.name, cl.label, cl.status + (cl.manual ? "" : " (guess)"), cl.relationship,
        (cl.why_alternative ? "Why alternative: " + cl.why_alternative + ". " : "") +
        (cl.why_finexer ? "Why Finexer: " + cl.why_finexer : ""),
      ]);
    }
  }
  for (const ind of r.industries || []) {
    rows.push(["Industry", ind.name, ind.clients.join("; "), "", "", "Top issues: " + (ind.top_issues.join("; ") || "none")]);
  }
  for (const p of r.products || []) {
    rows.push(["Product interest", p.name, "", "", "", String(p.count) + " calls"]);
  }
  return rows.map((row) => row.map(q).join(",")).join("\r\n");
}

/* ------------------------------------------------------------------ */
/* Personas                                                            */
/*                                                                     */
/* The Intelligence report answers "what are people struggling with".  */
/* This answers "who keeps turning up": the archetypes behind the      */
/* calls, so a writer can aim a piece at one kind of buyer instead of  */
/* at everyone. Same report, same cache, no extra AI cost.             */

function personasToText(r) {
  const lines = ["FINEXER CLIENT PERSONAS", ""];
  for (const p of r.personas || []) {
    lines.push(p.name.toUpperCase() + "  (" + p.count + " call" + (p.count > 1 ? "s" : "") + ")");
    if (p.does.length) lines.push("  What they do: " + p.does.join(" | "));
    if (p.roles.length) lines.push("  Who we speak to: " + p.roles.map((x) => x.name).join(", "));
    if (p.industries.length) lines.push("  ICP: " + p.industries.map((x) => x.name + " (" + x.count + ")").join(", "));
    if (p.products.length) lines.push("  Products: " + p.products.map((x) => x.name).join(", "));
    if (p.topics.length) lines.push("  Topics they raise: " + p.topics.map((x) => x.name).join(", "));
    lines.push("");
  }
  return lines.join("\n");
}

function PersonasPanel({ api, showNotice, canEdit, onOpenCall }) {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [openName, setOpenName] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const d = await api("/.netlify/functions/intelligence");
        if (d && d.report) setReport(d.report);
      } catch (e) {
        if (e.status !== 401) showNotice(e.message);
      }
      setLoading(false);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const generate = async () => {
    setBusy(true);
    try {
      const d = await api("/.netlify/functions/intelligence", {
        method: "POST",
        body: { action: "generate" },
      });
      setReport(d.report);
      const left = d.report.pendingNew || 0;
      showNotice(
        left
          ? (d.report.analyzedNow || 0) + " call" + ((d.report.analyzedNow || 0) === 1 ? "" : "s") +
            " classified. " + left + " still to go, click again to carry on."
          : "Personas are up to date."
      );
    } catch (e) {
      showNotice(e.message);
    }
    setBusy(false);
  };

  const Meta = ({ label, children }) => (
    <div style={{ display: "flex", gap: 10, alignItems: "baseline", marginTop: 7 }}>
      <span style={{
        fontFamily: F.mono, fontSize: 10, letterSpacing: "0.09em", color: C.faint,
        textTransform: "uppercase", flexShrink: 0, width: 74, paddingTop: 2,
      }}>{label}</span>
      <div className="flex gap-1.5" style={{ flexWrap: "wrap", flex: 1, minWidth: 0 }}>{children}</div>
    </div>
  );

  const Tag = ({ children, strong }) => (
    <span style={{
      fontFamily: F.mono, fontSize: 11, color: strong ? C.accent : C.muted,
      background: strong ? C.accentSoft : "#F3F5F9",
      border: "1px solid " + (strong ? C.accentLine : C.line),
      borderRadius: 999, padding: "2px 9px", whiteSpace: "nowrap",
    }}>{children}</span>
  );

  if (loading) {
    return (
      <div className="flex items-center gap-2" style={{ color: C.muted, fontSize: 13.5, padding: "40px 0" }}>
        <Loader2 size={15} className="fcd-spin" /> Loading personas
      </div>
    );
  }

  const personas = (report && report.personas) || [];
  const pending = (report && report.personaPending) || 0;

  return (
    <div>
      <h2 style={{ fontFamily: F.display, fontSize: 22, fontWeight: 700, margin: "0 0 4px" }}>
        Client personas
      </h2>
      <p style={{ fontSize: 13.5, color: C.muted, margin: "0 0 16px", lineHeight: 1.55 }}>
        The kinds of buyer who keep turning up on these calls: what their
        company does, who we actually speak to, which ICP they sit in, and the
        topics they raise. Aim a piece of content at one of these rather than
        at everyone.
      </p>

      <div className="flex items-center gap-2 mb-5" style={{ flexWrap: "wrap" }}>
        {canEdit && (
          <button className="fcd-btn flex items-center gap-2" style={btnPrimary} onClick={generate} disabled={busy}>
            {busy ? <Loader2 size={14} className="fcd-spin" /> : <RefreshCw size={14} />}
            {personas.length ? "Update personas" : "Build personas"}
          </button>
        )}
        {personas.length > 0 && (
          <button
            className="fcd-btn flex items-center gap-2"
            style={btnGhost}
            onClick={() => downloadBlob(personasToText(report), "text/plain;charset=utf-8", "finexer-personas.txt")}
          >
            <Download size={13} /> Download
          </button>
        )}
        {report && report.generatedAt && (
          <span style={{ fontFamily: F.mono, fontSize: 11, color: C.faint }}>
            updated {fmtDate(report.generatedAt)}
          </span>
        )}
      </div>

      {pending > 0 && (
        <div className="rounded-xl mb-5" style={{ background: C.amberSoft, border: "1px solid #E7D5A8", padding: "12px 14px" }}>
          <div style={{ fontSize: 13, color: C.ink, lineHeight: 1.55 }}>
            {pending} decoded call{pending > 1 ? "s were" : " was"} classified before personas existed,
            so {pending > 1 ? "they are" : "it is"} not in the list yet.
            {canEdit ? " Click Update personas until this message goes, 20 calls at a time." : ""}
          </div>
        </div>
      )}

      {!personas.length ? (
        <div className="rounded-xl" style={{ background: C.surface, border: "1px dashed " + C.line, padding: "28px 20px", textAlign: "center" }}>
          <UserSquare2 size={22} style={{ color: C.faint, marginBottom: 8 }} />
          <div style={{ fontSize: 14, color: C.ink, fontWeight: 600 }}>No personas yet</div>
          <div style={{ fontSize: 13, color: C.muted, marginTop: 4, lineHeight: 1.55 }}>
            {canEdit
              ? "Click Build personas. It groups the decoded calls into buyer archetypes, 20 calls per click."
              : "Ask an admin or writer to build them."}
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {personas.map((p, pi) => {
            const open = openName === p.name;
            return (
              <div key={pi} className="rounded-xl" style={{ background: C.surface, border: "1px solid " + C.line, padding: "16px 18px" }}>
                <div className="flex items-start gap-3">
                  <span style={{
                    fontFamily: F.mono, fontSize: 12, fontWeight: 700, color: "#fff",
                    background: GRAD, borderRadius: 8, padding: "4px 9px", flexShrink: 0, marginTop: 1,
                  }}>
                    {p.count}
                  </span>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontSize: 15.5, fontWeight: 700, color: C.ink, lineHeight: 1.35 }}>
                      {p.name}
                    </div>
                    {p.does.length > 0 && (
                      <div style={{ fontSize: 13, color: C.muted, marginTop: 3, lineHeight: 1.55 }}>
                        {p.does.join(" · ")}
                      </div>
                    )}
                  </div>
                  {p.converted > 0 && (
                    <span style={{
                      fontFamily: F.mono, fontSize: 10.5, fontWeight: 600, color: "#0D7A3E",
                      background: "#E6F7EE", border: "1px solid #A8DFC0",
                      borderRadius: 999, padding: "3px 9px", flexShrink: 0, whiteSpace: "nowrap",
                    }}>
                      {p.converted} converted
                    </span>
                  )}
                </div>

                <div style={{ marginTop: 10, paddingTop: 10, borderTop: "1px solid " + C.line }}>
                  {p.roles.length > 0 && (
                    <Meta label="Who">
                      {p.roles.map((x, i) => <Tag key={i}>{x.name}{x.count > 1 ? " ×" + x.count : ""}</Tag>)}
                    </Meta>
                  )}
                  {p.industries.length > 0 && (
                    <Meta label="ICP">
                      {p.industries.map((x, i) => <Tag key={i} strong>{x.name} ({x.count})</Tag>)}
                    </Meta>
                  )}
                  {p.products.length > 0 && (
                    <Meta label="Products">
                      {p.products.map((x, i) => <Tag key={i}>{x.name}</Tag>)}
                    </Meta>
                  )}
                  {p.topics.length > 0 && (
                    <Meta label="Topics">
                      {p.topics.map((x, i) => <Tag key={i}>{x.name} ({x.count})</Tag>)}
                    </Meta>
                  )}
                </div>

                <button
                  className="fcd-btn"
                  onClick={() => setOpenName(open ? null : p.name)}
                  style={{
                    ...btnGhost, marginTop: 11, padding: "5px 10px", fontSize: 12.5,
                  }}
                >
                  {open ? "Hide the calls" : "Show the " + p.count + " call" + (p.count > 1 ? "s" : "")}
                </button>

                {open && (
                  <div className="flex gap-2 mt-3" style={{ flexWrap: "wrap" }}>
                    {p.clients.map((c, ci) => (
                      <button
                        key={ci}
                        className="fcd-btn flex items-center gap-1.5"
                        onClick={() => onOpenCall && onOpenCall(c.id)}
                        title="Open this call"
                        style={{
                          background: C.bg, border: "1px solid " + C.line, borderRadius: 999,
                          padding: "4px 10px", fontSize: 12.5, color: C.ink, cursor: "pointer",
                        }}
                      >
                        {c.label}
                        {c.isNew && <NewPill />}
                        <DealChip status={c.status} manual={c.manual} />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Real ICP personas                                                   */
/*                                                                     */
/* The Personas tab infers archetypes from call transcripts, so it is  */
/* only ever as real as the calls. This tab is the opposite: it starts */
/* from customers who actually converted and whose stories are on      */
/* finexer.com or on file, then matches the live call library back     */
/* onto them with a score. Writers get real problems and real quotes,  */
/* plus how much of the current pipeline looks like each one.          */

const EVIDENCE = {
  published: { label: "Published story", tone: "ok" },
  form: { label: "Spotlight form on file", tone: "warn" },
  profile: { label: "No story yet", tone: "flat" },
};

function realIcpToCsv(icps) {
  const q = (s) => '"' + String(s == null ? "" : s).replace(/"/g, '""') + '"';
  const rows = [[
    "Section", "ICP", "Name", "Sector / Role", "Uses / Searches for",
    "Problem faced", "What they wanted", "Why Finexer", "Quote", "Said by",
    "Match %", "Deal status", "Evidence", "Source",
  ]];
  for (const icp of icps) {
    for (const c of icp.clients || []) {
      const first = (c.quotes || [])[0];
      rows.push([
        "Real client", icp.name, c.name, c.sector, c.uses,
        c.problem || (c.note || ""), c.sought, c.whyFinexer,
        first ? first.text : "", first ? first.who + ", " + first.title : "",
        "", "", (EVIDENCE[c.evidence] || {}).label || c.evidence, c.source,
      ]);
      for (const extra of (c.quotes || []).slice(1)) {
        rows.push([
          "Quote", icp.name, c.name, "", "", "", "", "",
          extra.text, extra.who + ", " + extra.title, "", "", "", c.source,
        ]);
      }
    }
    for (const r of icp.roles || []) {
      rows.push(["Buyer role", icp.name, r.title, "", r.searches, "", "", "", "", "", "", "", "", ""]);
    }
    for (const m of icp.matches || []) {
      rows.push([
        "Pipeline match", icp.name, m.name, m.persona || "", (m.products || []).join(" + "),
        m.does || "", "", m.why, "", "", m.score + "%", m.status || "open", "Decoded call", "",
      ]);
    }
  }
  return rows.map((row) => row.map(q).join(",")).join("\r\n");
}

function realIcpToText(icps) {
  const L = ["FINEXER REAL ICP PERSONAS", "Built from converted customers, not from call transcripts.", ""];
  for (const icp of icps) {
    L.push("=".repeat(60), icp.name.toUpperCase(), "=".repeat(60), icp.summary, "");
    L.push("REAL CLIENTS");
    for (const c of icp.clients || []) {
      L.push("  " + c.name + " (" + c.sector + ")");
      L.push("    Uses: " + c.uses);
      if (c.problem) L.push("    Problem: " + c.problem);
      if (c.sought) L.push("    Wanted: " + c.sought);
      if (c.whyFinexer) L.push("    Why Finexer: " + c.whyFinexer);
      for (const qt of c.quotes || []) L.push("    \"" + qt.text + "\" - " + qt.who + ", " + qt.title);
      if (c.note) L.push("    NOTE: " + c.note);
      if (c.compliance) L.push("    COMPLIANCE: " + c.compliance);
      L.push("");
    }
    L.push("WHO SEARCHES FOR OPEN BANKING HERE");
    for (const r of icp.roles || []) L.push("  " + r.title + " - " + r.searches);
    L.push("", "CONTENT ANGLE", "  Named: " + icp.contentAngle.named, "  Anonymised: " + icp.contentAngle.anonymised, "");
    if ((icp.matches || []).length) {
      L.push("PIPELINE MATCHES (" + icp.matches.length + ")");
      for (const m of icp.matches) L.push("  " + m.score + "%  " + m.name + (m.why ? "  [" + m.why + "]" : ""));
      L.push("");
    }
  }
  return L.join("\n");
}

function AccuracyBar({ score }) {
  const tone = score >= 85 ? C.accent : score >= 70 ? "#2E7D52" : C.amber;
  return (
    <div className="flex items-center gap-2" style={{ minWidth: 92 }}>
      <div style={{ width: 46, height: 5, borderRadius: 999, background: C.line, overflow: "hidden", flexShrink: 0 }}>
        <div style={{ width: score + "%", height: "100%", background: tone, borderRadius: 999 }} />
      </div>
      <span style={{ fontFamily: F.mono, fontSize: 11, color: tone, fontWeight: 600 }}>{score}%</span>
    </div>
  );
}

function EvidencePill({ kind }) {
  const e = EVIDENCE[kind] || EVIDENCE.profile;
  const map = {
    ok: { fg: "#2E7D52", bg: "#E8F5EE", bd: "#BFE0CD" },
    warn: { fg: C.amber, bg: C.amberSoft, bd: "#E7D5A8" },
    flat: { fg: C.faint, bg: "#F3F5F9", bd: C.line },
  };
  const s = map[e.tone];
  return (
    <span style={{
      fontFamily: F.mono, fontSize: 10, letterSpacing: "0.04em", color: s.fg,
      background: s.bg, border: "1px solid " + s.bd, borderRadius: 999,
      padding: "2px 8px", whiteSpace: "nowrap",
    }}>{e.label}</span>
  );
}

function RealIcpPanel({ api, showNotice, onOpenCall }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const d = await api("/.netlify/functions/real-icp");
        setData(d);
        if (d && d.icps && d.icps.length) setOpen(d.icps[0].id);
      } catch (e) {
        if (e.status !== 401) showNotice(e.message);
      }
      setLoading(false);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) {
    return (
      <div className="flex items-center gap-2" style={{ color: C.muted, fontSize: 13.5, padding: "40px 0" }}>
        <Loader2 size={15} className="fcd-spin" /> Loading real ICPs
      </div>
    );
  }

  const icps = (data && data.icps) || [];
  const stats = (data && data.stats) || {};

  const Stat = ({ n, label }) => (
    <div style={{ paddingRight: 22, borderRight: "1px solid " + C.line, marginRight: 22 }}>
      <div style={{ fontFamily: F.display, fontSize: 21, fontWeight: 700, color: C.ink, lineHeight: 1.1 }}>{n}</div>
      <div style={{ fontFamily: F.mono, fontSize: 10, letterSpacing: "0.08em", color: C.faint, textTransform: "uppercase", marginTop: 3 }}>{label}</div>
    </div>
  );

  return (
    <div>
      <div className="flex items-start justify-between gap-3" style={{ flexWrap: "wrap" }}>
        <div style={{ minWidth: 260, flex: 1 }}>
          <h2 style={{ fontFamily: F.display, fontSize: 22, fontWeight: 700, margin: "0 0 4px" }}>
            Real ICP personas
          </h2>
          <p style={{ fontSize: 13, color: C.muted, margin: 0, maxWidth: 640, lineHeight: 1.55 }}>
            Built from customers who actually converted, with their own words. The Personas tab infers
            archetypes from call transcripts; this one starts from signed clients and matches the call
            library back onto them.
          </p>
        </div>
        <div className="flex gap-1.5" style={{ flexShrink: 0 }}>
          <button
            className="fcd-btn-ghost"
            onClick={() => downloadBlob(realIcpToCsv(icps), "text/csv;charset=utf-8", "Finexer-Real-ICP-Personas.csv")}
          >
            <Download size={13} /> Excel (CSV)
          </button>
          <button
            className="fcd-btn-ghost"
            onClick={() => downloadBlob(realIcpToText(icps), "text/plain;charset=utf-8", "Finexer-Real-ICP-Personas.txt")}
          >
            <Download size={13} /> Text
          </button>
        </div>
      </div>

      <div className="flex items-center" style={{ marginTop: 18, flexWrap: "wrap", rowGap: 12 }}>
        <Stat n={stats.icps || 0} label="Real ICPs" />
        <Stat n={stats.clients || 0} label="Converted clients" />
        <Stat n={stats.callsClassified || 0} label="Calls classified" />
        <div>
          <div style={{ fontFamily: F.display, fontSize: 21, fontWeight: 700, color: C.ink, lineHeight: 1.1 }}>
            {icps.reduce((n, i) => n + (i.matches || []).length, 0)}
          </div>
          <div style={{ fontFamily: F.mono, fontSize: 10, letterSpacing: "0.08em", color: C.faint, textTransform: "uppercase", marginTop: 3 }}>
            Pipeline matches
          </div>
        </div>
      </div>

      {stats.unclassified ? (
        <div style={{
          marginTop: 16, background: C.amberSoft, border: "1px solid #E7D5A8",
          borderRadius: 10, padding: "10px 13px", fontSize: 12.5, color: C.amber, lineHeight: 1.5,
        }}>
          {stats.unclassified} decoded call{stats.unclassified === 1 ? " is" : "s are"} not classified yet, so
          {stats.unclassified === 1 ? " it is" : " they are"} missing from the matches below. Open the Personas
          tab and click Build / Update personas to include {stats.unclassified === 1 ? "it" : "them"}.
        </div>
      ) : null}

      <div style={{ marginTop: 22, display: "grid", gap: 14 }}>
        {icps.map((icp) => {
          const isOpen = open === icp.id;
          const withStory = (icp.clients || []).filter((c) => c.evidence !== "profile").length;
          return (
            <div key={icp.id} style={{
              background: C.surface, border: "1px solid " + C.line, borderRadius: 14, overflow: "hidden",
            }}>
              <button
                onClick={() => setOpen(isOpen ? null : icp.id)}
                style={{
                  width: "100%", textAlign: "left", padding: "15px 17px", background: "none",
                  border: "none", cursor: "pointer", display: "block",
                }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div className="flex items-center gap-2" style={{ flexWrap: "wrap" }}>
                      <span style={{
                        width: 7, height: 7, borderRadius: 999, background: GRAD, flexShrink: 0,
                      }} />
                      <span style={{ fontFamily: F.display, fontSize: 16, fontWeight: 700, color: C.ink }}>
                        {icp.name}
                      </span>
                      <span style={{
                        fontFamily: F.mono, fontSize: 10.5, color: C.accent, background: C.accentSoft,
                        border: "1px solid " + C.accentLine, borderRadius: 999, padding: "1px 8px",
                      }}>
                        {(icp.clients || []).length} client{(icp.clients || []).length === 1 ? "" : "s"}
                      </span>
                      {(icp.matches || []).length ? (
                        <span style={{
                          fontFamily: F.mono, fontSize: 10.5, color: C.muted, background: "#F3F5F9",
                          border: "1px solid " + C.line, borderRadius: 999, padding: "1px 8px",
                        }}>
                          {(icp.matches || []).length} in pipeline
                        </span>
                      ) : null}
                    </div>
                    <p style={{ fontSize: 12.8, color: C.muted, margin: "7px 0 0", lineHeight: 1.55, paddingLeft: 15 }}>
                      {icp.summary}
                    </p>
                    <div className="flex gap-1.5" style={{ flexWrap: "wrap", marginTop: 9, paddingLeft: 15 }}>
                      {(icp.clients || []).map((c) => (
                        <span key={c.name} style={{
                          fontFamily: F.mono, fontSize: 11,
                          color: c.evidence === "profile" ? C.faint : C.ink,
                          background: c.evidence === "profile" ? "#F8F9FC" : "#F3F5F9",
                          border: "1px solid " + C.line, borderRadius: 999, padding: "2px 9px",
                        }}>{c.name}</span>
                      ))}
                    </div>
                  </div>
                  <span style={{ fontSize: 11, color: C.faint, fontFamily: F.mono, flexShrink: 0, paddingTop: 3 }}>
                    {isOpen ? "Hide" : "Open"}
                  </span>
                </div>
              </button>

              {isOpen ? (
                <div style={{ borderTop: "1px solid " + C.line, padding: "16px 17px", background: "#FCFDFF" }}>

                  {/* clients */}
                  <SubHead>Real clients, real problems</SubHead>
                  <div style={{ display: "grid", gap: 11 }}>
                    {(icp.clients || []).map((c) => (
                      <div key={c.name} style={{
                        background: C.surface, border: "1px solid " + C.line, borderRadius: 11, padding: "12px 14px",
                      }}>
                        <div className="flex items-center gap-2" style={{ flexWrap: "wrap" }}>
                          <span style={{ fontWeight: 700, fontSize: 14, color: C.ink }}>{c.name}</span>
                          <span style={{ fontSize: 12, color: C.faint }}>{c.sector}</span>
                          <EvidencePill kind={c.evidence} />
                        </div>
                        <Field label="Uses">{c.uses}</Field>
                        {c.problem ? <Field label="Problem">{c.problem}</Field> : null}
                        {c.sought ? <Field label="Wanted">{c.sought}</Field> : null}
                        {c.whyFinexer ? <Field label="Why us">{c.whyFinexer}</Field> : null}
                        {(c.quotes || []).map((qt, i) => (
                          <div key={i} style={{
                            marginTop: 9, background: C.quoteBg, borderLeft: "3px solid " + C.accentLine,
                            borderRadius: "0 8px 8px 0", padding: "9px 12px",
                          }}>
                            <div style={{ fontSize: 13, color: C.ink, lineHeight: 1.55, fontStyle: "italic" }}>
                              "{qt.text}"
                            </div>
                            <div style={{ fontFamily: F.mono, fontSize: 10.5, color: C.faint, marginTop: 5 }}>
                              {qt.who} · {qt.title}
                            </div>
                          </div>
                        ))}
                        {c.note ? (
                          <div style={{
                            marginTop: 9, fontSize: 12, color: C.amber, background: C.amberSoft,
                            border: "1px solid #E7D5A8", borderRadius: 8, padding: "7px 10px", lineHeight: 1.5,
                          }}>{c.note}</div>
                        ) : null}
                        {c.compliance ? (
                          <div style={{
                            marginTop: 7, fontSize: 12, color: C.red, background: C.redSoft,
                            border: "1px solid #F0CFC9", borderRadius: 8, padding: "7px 10px", lineHeight: 1.5,
                          }}>
                            <strong>Compliance:</strong> {c.compliance}
                          </div>
                        ) : null}
                        {c.source ? (
                          <a href={c.source} target="_blank" rel="noopener noreferrer" style={{
                            display: "inline-block", marginTop: 8, fontFamily: F.mono, fontSize: 10.5,
                            color: C.accent, textDecoration: "none", borderBottom: "1px solid " + C.accentLine,
                          }}>Customer story</a>
                        ) : null}
                      </div>
                    ))}
                  </div>

                  {/* roles */}
                  <SubHead>Who actually searches for Open Banking here</SubHead>
                  <div style={{ display: "grid", gap: 7 }}>
                    {(icp.roles || []).map((r) => (
                      <div key={r.title} className="flex gap-3" style={{
                        background: C.surface, border: "1px solid " + C.line, borderRadius: 10,
                        padding: "9px 12px", flexWrap: "wrap",
                      }}>
                        <span style={{ fontWeight: 600, fontSize: 12.8, color: C.ink, minWidth: 210, flexShrink: 0 }}>
                          {r.title}
                        </span>
                        <span style={{ fontSize: 12.5, color: C.muted, flex: 1, minWidth: 220, lineHeight: 1.5 }}>
                          {r.searches}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* content angle */}
                  <SubHead>Content angle</SubHead>
                  <div style={{ display: "grid", gap: 9 }}>
                    <AngleCard tag="Named" text={icp.contentAngle.named} />
                    <AngleCard tag="Anonymised" text={icp.contentAngle.anonymised} />
                  </div>

                  {/* matches */}
                  <SubHead>
                    Pipeline matching this ICP{" "}
                    <span style={{ fontFamily: F.mono, fontSize: 10.5, color: C.faint, fontWeight: 400 }}>
                      ({(icp.matches || []).length} call{(icp.matches || []).length === 1 ? "" : "s"} at {stats.matchFloor || 55}% or above)
                    </span>
                  </SubHead>
                  {(icp.matches || []).length ? (
                    <div style={{ display: "grid", gap: 5 }}>
                      {(icp.matches || []).map((m) => (
                        <button
                          key={m.id}
                          onClick={() => onOpenCall && onOpenCall(m.id)}
                          style={{
                            display: "flex", alignItems: "center", gap: 12, width: "100%", textAlign: "left",
                            background: C.surface, border: "1px solid " + C.line, borderRadius: 10,
                            padding: "9px 12px", cursor: "pointer", flexWrap: "wrap",
                          }}
                        >
                          <AccuracyBar score={m.score} />
                          <span style={{ fontWeight: 600, fontSize: 13, color: C.ink, minWidth: 130 }}>{m.name}</span>
                          <span style={{ fontFamily: F.mono, fontSize: 11, color: C.faint, flex: 1, minWidth: 180 }}>
                            {m.why}
                          </span>
                          {m.status ? (
                            <span style={{
                              fontFamily: F.mono, fontSize: 10, color: C.muted, background: "#F3F5F9",
                              border: "1px solid " + C.line, borderRadius: 999, padding: "1px 7px",
                            }}>{m.status}</span>
                          ) : null}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p style={{ fontSize: 12.5, color: C.faint, margin: 0 }}>
                      No decoded call matches this ICP yet.
                    </p>
                  )}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function SubHead({ children }) {
  return (
    <div style={{
      fontFamily: F.mono, fontSize: 10.5, letterSpacing: "0.09em", color: C.faint,
      textTransform: "uppercase", margin: "18px 0 9px",
    }}>{children}</div>
  );
}

function Field({ label, children }) {
  return (
    <div className="flex gap-2.5" style={{ marginTop: 7, alignItems: "baseline", flexWrap: "wrap" }}>
      <span style={{
        fontFamily: F.mono, fontSize: 10, letterSpacing: "0.08em", color: C.faint,
        textTransform: "uppercase", width: 58, flexShrink: 0,
      }}>{label}</span>
      <span style={{ fontSize: 12.8, color: C.muted, flex: 1, minWidth: 200, lineHeight: 1.55 }}>{children}</span>
    </div>
  );
}

function AngleCard({ tag, text }) {
  const [copied, setCopied] = useState(false);
  return (
    <div style={{
      background: C.surface, border: "1px solid " + C.line, borderRadius: 10, padding: "10px 12px",
    }}>
      <div className="flex items-center justify-between gap-2">
        <span style={{
          fontFamily: F.mono, fontSize: 10, letterSpacing: "0.08em", color: C.accent,
          background: C.accentSoft, border: "1px solid " + C.accentLine, borderRadius: 999,
          padding: "1px 8px", textTransform: "uppercase",
        }}>{tag}</span>
        <button
          className="fcd-btn-ghost"
          style={{ padding: "3px 8px", fontSize: 11 }}
          onClick={async () => {
            const ok = await copyToClipboard(text);
            if (ok) { setCopied(true); setTimeout(() => setCopied(false), 1400); }
          }}
        >
          {copied ? <Check size={12} /> : <Copy size={12} />} {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <p style={{ fontSize: 12.8, color: C.ink, margin: "8px 0 0", lineHeight: 1.6 }}>{text}</p>
    </div>
  );
}

function IntelligencePanel({ api, showNotice, canEdit, onOpenCall }) {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [copiedIntel, setCopiedIntel] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const d = await api("/.netlify/functions/intelligence");
        if (d && d.report) setReport(d.report);
      } catch (e) {
        if (e.status !== 401) showNotice(e.message);
      }
      setLoading(false);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const generate = async () => {
    setBusy(true);
    try {
      const d = await api("/.netlify/functions/intelligence", {
        method: "POST",
        body: { action: "generate" },
      });
      setReport(d.report);
      const r = d.report;
      const bits = [];
      if (r.analyzedNow) bits.push(r.analyzedNow + " new call" + (r.analyzedNow > 1 ? "s" : "") + " analysed.");
      if (r.fromCache) bits.push(r.fromCache + " served from cache, no AI cost.");
      if (r.pendingNew) bits.push(r.pendingNew + " more new call" + (r.pendingNew > 1 ? "s" : "") + " left. Click Update report again to include them.");
      showNotice(bits.length ? bits.join(" ") : "Report is up to date. Nothing new to analyse, no AI calls used.");
    } catch (e) {
      showNotice(e.message);
    }
    setBusy(false);
  };

  const Chip = ({ children, bg, fg, border }) => (
    <span style={{
      fontFamily: F.mono, fontSize: 11, fontWeight: 500, color: fg, background: bg,
      borderRadius: 999, padding: "3px 10px", border: border || "none", whiteSpace: "nowrap",
    }}>
      {children}
    </span>
  );

  const NewBadge = () => (
    <span style={{
      fontFamily: F.mono, fontSize: 10, fontWeight: 700, color: "#0D7A3E",
      background: "#E6F7EE", border: "1px solid #A8DFC0",
      borderRadius: 999, padding: "1px 7px", letterSpacing: "0.04em",
    }}>NEW</span>
  );

  const maxProduct = report ? Math.max(1, ...(report.products || []).map((p) => p.count)) : 1;

  return (
    <div>
      <h2 style={{ fontFamily: F.display, fontSize: 22, fontWeight: 700, margin: "0 0 4px" }}>
        Sales Intelligence
      </h2>
      <p style={{ fontSize: 13.5, color: C.muted, margin: "0 0 16px", lineHeight: 1.55 }}>
        What clients keep struggling with, which alternatives they come from and
        why Finexer wins, which industries they belong to, and where each deal
        stands. Built from decoded calls and cached: updating only analyses NEW
        calls, everything already analysed costs no AI calls.
      </p>

      <div className="flex items-center gap-2 mb-5" style={{ flexWrap: "wrap" }}>
        {canEdit && (
          <button
            className="fcd-btn flex items-center gap-2"
            style={{ ...btnPrimary, opacity: busy ? 0.75 : 1 }}
            disabled={busy}
            onClick={generate}
          >
            {busy ? <Loader2 size={14} className="animate-spin" /> : <BarChart3 size={14} />}
            {report ? "Update report" : "Generate report"}
          </button>
        )}
        {report && (
          <>
            <button
              className="fcd-btn flex items-center gap-2"
              style={btnGhost}
              onClick={() =>
                downloadBlob(intelToWordHtml(report), "application/msword", "Finexer-Sales-Intelligence.doc")
              }
            >
              <Download size={13} /> Word
            </button>
            <button
              className="fcd-btn flex items-center gap-2"
              style={btnGhost}
              onClick={() =>
                downloadBlob(intelToCsv(report), "text/csv;charset=utf-8", "Finexer-Sales-Intelligence.csv")
              }
            >
              <Download size={13} /> Excel (CSV)
            </button>
            <button
              className="fcd-btn flex items-center gap-2"
              style={btnGhost}
              onClick={async () => {
                const ok = await copyToClipboard(intelToText(report));
                if (ok) { setCopiedIntel(true); setTimeout(() => setCopiedIntel(false), 2000); }
                else showNotice("Copy failed in this browser.");
              }}
            >
              {copiedIntel ? <Check size={13} /> : <Copy size={13} />}
              {copiedIntel ? "Copied" : "Copy"}
            </button>
          </>
        )}
      </div>

      {(loading || (busy && !report)) && (
        <div className="flex items-center gap-2" style={{ color: C.muted, fontSize: 13.5 }}>
          <Loader2 size={14} className="animate-spin" />
          {loading ? "Loading the saved report" : "Analysing new calls, this takes a few seconds"}
        </div>
      )}

      {!loading && !busy && !report && (
        <div className="rounded-xl text-center"
          style={{ border: "1px dashed #C3CBDC", background: C.surface, padding: "36px 24px" }}>
          <BarChart3 size={24} style={{ color: C.faint, margin: "0 auto 10px", display: "block" }} />
          <p style={{ margin: 0, fontSize: 13.5, color: C.muted, lineHeight: 1.6 }}>
            {canEdit
              ? "No report yet. Click Generate report once, it will be saved for the whole team."
              : "No report yet. Ask a writer or admin to generate it."}
          </p>
        </div>
      )}

      {report && (
        <div className="flex flex-col gap-4">
          <div style={{ fontFamily: F.mono, fontSize: 11.5, color: C.faint, lineHeight: 1.6 }}>
            Built from {report.totalCalls} decoded calls &#183; {report.analyzedCalls} analysed
            &#183; updated {fmtDate(report.generatedAt)}
            {report.provider === "groq" ? " · last batch via Groq fallback" : ""}
          </div>

          {report.pendingNew > 0 && canEdit && (
            <div className="rounded-xl p-4 flex items-center gap-2"
              style={{ background: C.amberSoft, border: "1px solid #EAD9B8", color: C.amber, fontSize: 13 }}>
              <AlertTriangle size={14} />
              {report.pendingNew} new call{report.pendingNew > 1 ? "s are" : " is"} not in this report yet.
              Click Update report again to include {report.pendingNew > 1 ? "them" : "it"}.
            </div>
          )}

          {/* overview */}
          <SectionCard icon={BarChart3} title="Overview">
            <div className="flex gap-2 mb-4" style={{ flexWrap: "wrap" }}>
              {Object.entries(report.statusCounts || {}).map(([k, n]) => {
                const base = k.replace(" (guess)", "");
                const s = DEAL_STYLE[base] || DEAL_STYLE.open;
                return (
                  <Chip key={k} bg={s.bg} fg={s.fg}
                    border={k.includes("(guess)") ? "1px dashed " + s.fg + "66" : "1px solid " + s.fg + "33"}>
                    {k}: {n}
                  </Chip>
                );
              })}
            </div>
            <div style={{ fontFamily: F.mono, fontSize: 11, color: C.faint, marginBottom: 6 }}>
              PRODUCT INTEREST ACROSS CALLS
            </div>
            <div className="flex flex-col gap-2">
              {(report.products || []).map((p) => (
                <div key={p.name} className="flex items-center gap-2">
                  <span style={{ fontSize: 12.5, color: C.ink, width: 165, flexShrink: 0 }}>{p.name}</span>
                  <div style={{ flex: 1, height: 8, borderRadius: 999, background: "#E8ECF4", overflow: "hidden" }}>
                    <div style={{ height: "100%", width: Math.round((p.count / maxProduct) * 100) + "%", background: GRAD, borderRadius: 999 }} />
                  </div>
                  <span style={{ fontFamily: F.mono, fontSize: 11.5, color: C.muted, width: 26, textAlign: "right" }}>{p.count}</span>
                </div>
              ))}
            </div>
            <p style={{ margin: "12px 0 0", fontSize: 11.5, color: C.faint, lineHeight: 1.6 }}>
              Statuses with a dashed border and &ldquo;?&rdquo; are guessed from the call
              (buying signals, next steps, objections). Set the real status on any
              call page and it overrides the guess everywhere.
            </p>
          </SectionCard>

          {/* top issues */}
          <SectionCard icon={AlertTriangle} title={"Top issues clients talk about (" + (report.issues || []).length + ")"}>
            {(report.issues || []).length === 0 && (
              <p style={{ fontSize: 13.5, color: C.muted, margin: 0 }}>No issue themes yet.</p>
            )}
            <div className="flex flex-col">
              {(report.issues || []).map((t, ti) => (
                <div key={ti} style={{ padding: "12px 0", borderTop: ti ? "1px solid " + C.line : "none" }}>
                  <div className="flex items-center gap-2" style={{ flexWrap: "wrap" }}>
                    <span style={{
                      fontFamily: F.mono, fontSize: 11, fontWeight: 600, color: C.accent,
                      background: C.accentSoft, border: "1px solid " + C.accentLine,
                      borderRadius: 6, padding: "2px 7px", flexShrink: 0,
                    }}>
                      {t.count}
                    </span>
                    <span style={{ fontSize: 14, fontWeight: 600, color: C.ink }}>{t.theme}</span>
                  </div>
                  <div className="flex gap-2 mt-2" style={{ flexWrap: "wrap" }}>
                    {t.clients.map((c, ci) => (
                      <button
                        key={ci}
                        className="fcd-btn flex items-center gap-1"
                        onClick={() => onOpenCall && onOpenCall(c.id)}
                        title="Open this call"
                        style={{
                          background: C.surface, border: "1px solid " + C.line, borderRadius: 999,
                          padding: "3px 4px 3px 10px", fontSize: 12, color: C.ink, cursor: "pointer",
                        }}
                      >
                        {c.label}
                        {c.isNew && <NewBadge />}
                        <DealChip status={c.status} manual={c.manual} />
                      </button>
                    ))}
                  </div>
                  {t.examples && t.examples.length > 0 && (
                    <p style={{ margin: "7px 0 0", fontSize: 12.5, color: C.muted, fontStyle: "italic", lineHeight: 1.55 }}>
                      e.g. {t.examples.join(" · ")}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </SectionCard>

          {/* alternatives */}
          <div style={{ fontFamily: F.mono, fontSize: 11, letterSpacing: "0.12em", color: C.accent, fontWeight: 600, marginTop: 6 }}>
            ALTERNATIVES AND WHY FINEXER
          </div>
          {(report.alternatives || []).length === 0 && (
            <p style={{ fontSize: 13.5, color: C.muted, margin: 0 }}>
              No competitor or alternative providers mentioned in the decoded calls yet.
            </p>
          )}
          {(report.alternatives || []).map((comp, ci) => (
            <SectionCard key={ci} icon={Repeat} title={comp.name + " (" + comp.clients.length + ")"}>
              <div className="flex flex-col">
                {comp.clients.map((cl, li) => {
                  const rs = REL_STYLE[cl.relationship] || REL_STYLE.mentioned;
                  return (
                    <div key={li} style={{ padding: "10px 0", borderTop: li ? "1px solid " + C.line : "none" }}>
                      <div className="flex items-center gap-2" style={{ flexWrap: "wrap" }}>
                        <button
                          className="fcd-btn"
                          onClick={() => onOpenCall && onOpenCall(cl.id)}
                          title="Open this call"
                          style={{ background: "none", border: "none", padding: 0, cursor: "pointer", fontSize: 14, fontWeight: 600, color: C.ink }}
                        >
                          {cl.label}
                        </button>
                        {cl.isNew && <NewBadge />}
                        <span style={{
                          fontFamily: F.mono, fontSize: 10.5, fontWeight: 500,
                          color: rs.fg, background: rs.bg, borderRadius: 999, padding: "2px 8px",
                        }}>
                          {cl.relationship}
                        </span>
                        <DealChip status={cl.status} manual={cl.manual} />
                        <span style={{ fontFamily: F.mono, fontSize: 10.5, color: C.faint }}>{cl.industry}</span>
                        {(cl.products || []).length > 0 && (
                          <span style={{ fontFamily: F.mono, fontSize: 10.5, color: C.accent, background: C.accentSoft, borderRadius: 999, padding: "2px 8px" }}>
                            {cl.products.join(", ")}
                          </span>
                        )}
                      </div>
                      {cl.why_alternative && (
                        <p style={{ margin: "5px 0 0", fontSize: 13, lineHeight: 1.55, color: C.ink }}>
                          <span style={{ fontFamily: F.mono, fontSize: 10.5, color: C.faint }}>WHY THE ALTERNATIVE </span>
                          {cl.why_alternative}
                        </p>
                      )}
                      {cl.why_finexer && (
                        <p style={{ margin: "4px 0 0", fontSize: 13, lineHeight: 1.55, color: C.accentDark, fontWeight: 500 }}>
                          <span style={{ fontFamily: F.mono, fontSize: 10.5, color: C.accent }}>WHY FINEXER </span>
                          {cl.why_finexer}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </SectionCard>
          ))}

          {/* ICP snapshot */}
          {(() => {
            const allClients = (report.issues || []).flatMap((t) => t.clients);
            const seen = new Set();
            const unique = allClients.filter((c) => { if (seen.has(c.id)) return false; seen.add(c.id); return true; });
            const newClients = unique.filter((c) => c.isNew);
            const oldClients = unique.filter((c) => !c.isNew);
            if (!unique.length) return null;
            return (
              <SectionCard icon={Target} title={"ICP Snapshot (" + unique.length + " clients)"}>
                {newClients.length > 0 && (
                  <div style={{ marginBottom: 12 }}>
                    <div style={{ fontFamily: F.mono, fontSize: 10.5, letterSpacing: "0.1em", color: "#0D7A3E", fontWeight: 700, marginBottom: 6 }}>
                      NEW CLIENTS (last 30 days) · {newClients.length}
                    </div>
                    <div className="flex gap-2" style={{ flexWrap: "wrap" }}>
                      {newClients.map((c, i) => (
                        <button
                          key={i}
                          className="fcd-btn flex items-center gap-1"
                          onClick={() => onOpenCall && onOpenCall(c.id)}
                          style={{
                            background: "#F0FAF4", border: "1px solid #A8DFC0", borderRadius: 999,
                            padding: "4px 10px", fontSize: 12.5, color: C.ink, cursor: "pointer", fontWeight: 500,
                          }}
                        >
                          {c.label}
                          <span style={{ fontFamily: F.mono, fontSize: 10, color: C.muted }}>{c.industry}</span>
                          <DealChip status={c.status} manual={c.manual} />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {oldClients.length > 0 && (
                  <div>
                    <div style={{ fontFamily: F.mono, fontSize: 10.5, letterSpacing: "0.1em", color: C.faint, fontWeight: 700, marginBottom: 6 }}>
                      EXISTING CLIENTS · {oldClients.length}
                    </div>
                    <div className="flex gap-2" style={{ flexWrap: "wrap" }}>
                      {oldClients.map((c, i) => (
                        <button
                          key={i}
                          className="fcd-btn flex items-center gap-1"
                          onClick={() => onOpenCall && onOpenCall(c.id)}
                          style={{
                            background: C.surface, border: "1px solid " + C.line, borderRadius: 999,
                            padding: "4px 10px", fontSize: 12.5, color: C.ink, cursor: "pointer",
                          }}
                        >
                          {c.label}
                          <span style={{ fontFamily: F.mono, fontSize: 10, color: C.muted }}>{c.industry}</span>
                          <DealChip status={c.status} manual={c.manual} />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </SectionCard>
            );
          })()}

          {/* industries */}
          <SectionCard icon={Building2} title="Industries on these calls">
            <div className="flex flex-col">
              {(report.industries || []).map((ind, ii) => (
                <div key={ii} className="flex items-start gap-3"
                  style={{ padding: "9px 0", borderTop: ii ? "1px solid " + C.line : "none" }}>
                  <span style={{
                    fontFamily: F.mono, fontSize: 11, fontWeight: 600, color: C.accent,
                    background: C.accentSoft, border: "1px solid " + C.accentLine,
                    borderRadius: 6, padding: "2px 7px", flexShrink: 0, marginTop: 1,
                  }}>
                    {ind.count}
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 13.5, fontWeight: 600, color: C.ink }}>{ind.name}</div>
                    {ind.top_issues.length > 0 && (
                      <div style={{ fontSize: 12.5, color: C.muted, marginTop: 2, lineHeight: 1.5 }}>
                        Top issues: {ind.top_issues.join(" · ")}
                      </div>
                    )}
                    <div style={{ fontSize: 11.5, color: C.faint, marginTop: 2, lineHeight: 1.5 }}>
                      {ind.clients.join(", ")}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </SectionCard>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Main app                                                            */
/* ------------------------------------------------------------------ */

export default function App() {
  const [auth, setAuth] = useState(loadAuth);
  const [authChecked, setAuthChecked] = useState(false);
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState(null);

  const [calls, setCalls] = useState([]);
  const [listLoaded, setListLoaded] = useState(false);
  const [detailCache, setDetailCache] = useState({});
  const [detailLoading, setDetailLoading] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [view, setView] = useState("library");
  const [passOpen, setPassOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const [notice, setNotice] = useState(null);
  const [confirmingId, setConfirmingId] = useState(null);
  const [copied, setCopied] = useState(false);
  const [showTranscript, setShowTranscript] = useState(false);
  /* Everything uploaded after this moment is flagged NEW in the library.
     Frozen for the whole session so the badges do not vanish mid-read. */
  const [lastSeen, setLastSeen] = useState(loadLastSeen);

  const fileInputRef = useRef(null);
  const authRef = useRef(auth);
  authRef.current = auth;
  const callsRef = useRef(calls);
  callsRef.current = calls;
  const processingRef = useRef(false);
  const noticeTimer = useRef(null);
  const confirmTimer = useRef(null);

  const me = auth ? auth.user : null;
  const canEdit = me && (me.role === "admin" || me.role === "writer");

  /* ---------------- notices ---------------- */
  const showNotice = (msg) => {
    setNotice(msg);
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(null), 6000);
  };

  /* ---------------- api ---------------- */
  const doLogout = (message) => {
    setAuth(null);
    try { localStorage.removeItem(AUTH_KEY); } catch (e) { /* ignore */ }
    setCalls([]);
    setDetailCache({});
    setSelectedId(null);
    setView("library");
    setListLoaded(false);
    if (message) setLoginError(message);
  };

  const api = async (url, opts = {}) => {
    const t = authRef.current ? authRef.current.token : null;
    const res = await fetch(url, {
      method: opts.method || "GET",
      headers: {
        "Content-Type": "application/json",
        ...(t ? { Authorization: "Bearer " + t } : {}),
      },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) {
      doLogout(data.error || "Session expired. Sign in again.");
      const e = new Error(data.error || "Session expired.");
      e.status = 401;
      throw e;
    }
    if (!res.ok) {
      const e = new Error(data.error || "Request failed (" + res.status + ").");
      e.status = res.status;
      throw e;
    }
    return data;
  };

  /* ---------------- auth flows ---------------- */
  const doLogin = async (email, password) => {
    setLoginBusy(true);
    setLoginError(null);
    try {
      const res = await fetch("/.netlify/functions/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "login", email, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Login failed.");
      const next = { token: data.token, user: data.user };
      setAuth(next);
      try { localStorage.setItem(AUTH_KEY, JSON.stringify(next)); } catch (e) { /* ignore */ }
    } catch (e) {
      setLoginError(e.message);
    }
    setLoginBusy(false);
  };

  // Validate saved session once on load.
  useEffect(() => {
    (async () => {
      if (!authRef.current) { setAuthChecked(true); return; }
      try {
        const d = await api("/.netlify/functions/auth", {
          method: "POST",
          body: { action: "me" },
        });
        setAuth((a) => (a ? { ...a, user: d.user } : a));
      } catch (e) { /* doLogout already handled 401 */ }
      setAuthChecked(true);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------------- calls: list + queue ---------------- */
  const updateLocal = (id, patch) =>
    setCalls((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));

  const applyFullCall = (call) => {
    const i = call.insights || {};
    updateLocal(call.id, {
      status: call.status,
      errorMsg: call.errorMsg || null,
      processedAt: call.processedAt || null,
      client_name: i.client_name || null,
      company_or_project: i.company_or_project || null,
      one_liner: i.one_liner || null,
    });
    setDetailCache((prev) => ({ ...prev, [call.id]: call }));
  };

  const fetchCalls = async () => {
    try {
      const d = await api("/.netlify/functions/calls");
      setCalls(d.calls || []);
      setListLoaded(true);
    } catch (e) {
      if (e.status !== 401) showNotice(e.message);
      setListLoaded(true);
    }
  };

  useEffect(() => {
    if (auth && authChecked) fetchCalls();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth ? auth.token : null, authChecked]);

  const analyzeCall = async (id) => {
    for (let attempt = 1; attempt <= 5; attempt++) {
      try {
        return await api("/.netlify/functions/analyze", { method: "POST", body: { id } });
      } catch (e) {
        if (e.status === 409) { e.skip = true; throw e; }
        if (e.status === 401) throw e;
        const retriable = e.status === 429 || (e.status >= 500 && e.status < 600);
        if (attempt < 5 && retriable) {
          await sleep(e.status === 429 ? 21000 : Math.min(6000 * attempt, 25000));
          continue;
        }
        throw e;
      }
    }
  };

  const runQueue = async () => {
    if (processingRef.current || !canEdit) return;
    processingRef.current = true;
    const handled = new Set();
    let touched = false;
    while (true) {
      const next = callsRef.current.find(
        (c) => c.status === "queued" && !handled.has(c.id)
      );
      if (!next) break;
      handled.add(next.id);
      touched = true;
      updateLocal(next.id, { status: "processing", errorMsg: null });
      try {
        const d = await analyzeCall(next.id);
        if (d && d.call) applyFullCall(d.call);
      } catch (e) {
        if (e.status === 401) break;
        if (e.skip) {
          /* someone else is analyzing it, leave as processing */
        } else {
          updateLocal(next.id, { status: "error", errorMsg: e.message });
        }
      }
      await sleep(QUEUE_DELAY_MS);
    }
    processingRef.current = false;
    if (touched && authRef.current) fetchCalls();
  };

  useEffect(() => {
    if (!listLoaded) return;
    if (calls.some((c) => c.status === "queued")) runQueue();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [calls, listLoaded]);

  /* ---------------- uploads ---------------- */
  const handleFiles = async (fileList) => {
    if (!canEdit) {
      showNotice("Your role is view only. Ask the admin for writer access to upload.");
      return;
    }
    const all = Array.from(fileList || []);
    const txt = all.filter(
      (f) => f.name.toLowerCase().endsWith(".txt") || f.type === "text/plain"
    );
    const skippedType = all.length - txt.length;
    const existing = new Set(callsRef.current.map((c) => c.filename));
    let dupes = 0;
    let added = 0;

    for (const f of txt) {
      if (existing.has(f.name)) { dupes++; continue; }
      try {
        const text = await f.text();
        if (!text.trim()) continue;
        const d = await api("/.netlify/functions/calls", {
          method: "POST",
          body: { action: "create", filename: f.name, transcript: text.slice(0, 200000) },
        });
        setCalls((prev) => [...prev, d.call]);
        existing.add(f.name);
        added++;
      } catch (e) {
        if (e.status === 401) return;
        showNotice("Could not upload " + f.name + ": " + e.message);
      }
    }

    const notes = [];
    if (added) notes.push(added + " transcript" + (added > 1 ? "s" : "") + " added to the shared library.");
    if (dupes) notes.push(dupes + " skipped, already in the library.");
    if (skippedType) notes.push(skippedType + " skipped, only .txt files are supported.");
    if (notes.length) showNotice(notes.join(" "));
  };

  /* ---------------- delete / retry ---------------- */
  const askDelete = (id) => {
    setConfirmingId(id);
    if (confirmTimer.current) clearTimeout(confirmTimer.current);
    confirmTimer.current = setTimeout(() => setConfirmingId(null), 3000);
  };

  const doDelete = async (id) => {
    setConfirmingId(null);
    try {
      await api("/.netlify/functions/calls", { method: "POST", body: { action: "delete", id } });
      setCalls((prev) => prev.filter((c) => c.id !== id));
      setDetailCache((prev) => { const n = { ...prev }; delete n[id]; return n; });
      if (selectedId === id) setSelectedId(null);
    } catch (e) {
      if (e.status !== 401) showNotice(e.message);
    }
  };

  const retryCall = async (id) => {
    try {
      const d = await api("/.netlify/functions/calls", { method: "POST", body: { action: "requeue", id } });
      updateLocal(id, { status: "queued", errorMsg: null });
      if (d && d.call) updateLocal(id, d.call);
    } catch (e) {
      if (e.status !== 401) showNotice(e.message);
    }
  };

  const setDealStatus = async (id, status) => {
    try {
      const d = await api("/.netlify/functions/intelligence", {
        method: "POST",
        body: { action: "set_status", id, status },
      });
      if (d && d.call) {
        updateLocal(id, { dealStatus: d.call.dealStatus || null });
        setDetailCache((prev) =>
          prev[id] ? { ...prev, [id]: { ...prev[id], dealStatus: d.call.dealStatus || null } } : prev
        );
      }
    } catch (e) {
      if (e.status !== 401) showNotice(e.message);
    }
  };

  const canDeleteCall = (c) =>
    me && (me.role === "admin" || (me.role === "writer" && c.uploadedBy === me.email));

  /* ---------------- derived ---------------- */
  const doneCount = calls.filter((c) => c.status === "done").length;
  const pendingCount = calls.filter(
    (c) => c.status === "queued" || c.status === "processing"
  ).length;
  const current = calls.find((c) => c.status === "processing");
  const progress = calls.length > 0 ? (calls.length - pendingCount) / calls.length : 0;

  const q = query.trim().toLowerCase();
  const visible = q
    ? calls.filter((c) =>
        [c.filename, displayName(c), c.client_name, c.company_or_project, c.one_liner]
          .filter(Boolean)
          .some((s) => s.toLowerCase().includes(q))
      )
    : calls;

  const newSinceLastVisit = calls.filter(
    (c) => c.uploadedAt && c.uploadedAt > lastSeen
  ).length;

  const markLibrarySeen = () => {
    const newest = calls.reduce((m, c) => Math.max(m, c.uploadedAt || 0), 0);
    const ts = Math.max(newest, Date.now());
    saveLastSeen(ts);
    setLastSeen(ts);
  };

  const selectedLight = calls.find((c) => c.id === selectedId) || null;
  const selectedFull = selectedId ? detailCache[selectedId] : null;
  const selectedIndex = selectedLight ? calls.indexOf(selectedLight) : -1;

  useEffect(() => {
    setShowTranscript(false);
    setCopied(false);
    if (!selectedId) return;
    if (detailCache[selectedId]) return;
    (async () => {
      setDetailLoading(true);
      try {
        const d = await api("/.netlify/functions/calls?id=" + encodeURIComponent(selectedId));
        setDetailCache((prev) => ({ ...prev, [selectedId]: d.call }));
      } catch (e) {
        if (e.status !== 401) showNotice(e.message);
      }
      setDetailLoading(false);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  /* ---------------- render ---------------- */
  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center"
        style={{ background: C.bg, fontFamily: F.body, color: C.muted }}>
        <style>{APP_CSS}</style>
        <div className="flex items-center gap-2" style={{ fontSize: 14 }}>
          <Loader2 size={16} className="animate-spin" /> Loading
        </div>
      </div>
    );
  }

  if (!auth) {
    return (
      <>
        <style>{APP_CSS}</style>
        <LoginScreen onLogin={doLogin} busy={loginBusy} error={loginError} />
      </>
    );
  }

  const insights = selectedFull ? selectedFull.insights : null;

  return (
    <div className="min-h-screen" style={{ background: C.bg, fontFamily: F.body, color: C.ink }}>
      <style>{APP_CSS}</style>

      {/* top bar */}
      <div style={{ background: C.surface, borderBottom: "1px solid " + C.line }}>
        <div style={{ height: 3, background: GRAD }} />
        <div className="max-w-3xl mx-auto px-5 flex items-center gap-3" style={{ height: 56 }}>
          <button
            className="fcd-btn flex items-center gap-2"
            onClick={() => { setView("library"); setSelectedId(null); }}
            style={{ background: "none", border: "none", cursor: "pointer", padding: 0 }}
          >
            <Logo size={26} />
            <span style={{ fontFamily: F.display, fontSize: 16.5, fontWeight: 700, color: C.ink }}>
              Call Decoder
            </span>
          </button>
          <div style={{ flex: 1 }} />
          <span className="hidden md:inline" style={{ fontFamily: F.mono, fontSize: 11.5, color: C.muted }}>
            {me.name || me.email}
          </span>
          <RoleBadge role={me.role} />
          <button
            className="fcd-btn"
            title="Change password"
            style={{ ...btnGhost, padding: "6px 9px" }}
            onClick={() => setPassOpen((v) => !v)}
          >
            <KeyRound size={13} />
          </button>
          <button
            className="fcd-btn"
            title="Sign out"
            style={{ ...btnGhost, padding: "6px 9px" }}
            onClick={() => doLogout()}
          >
            <LogOut size={13} />
          </button>
        </div>
        <div className="max-w-3xl mx-auto px-5 flex items-center" style={{ gap: 2, overflowX: "auto" }}>
          {[
            { id: "library", label: "Library", icon: Inbox },
            { id: "faq", label: "Sales FAQ", icon: BookOpen },
            { id: "intel", label: "Intelligence", icon: BarChart3 },
            { id: "personas", label: "Personas", icon: UserSquare2 },
            { id: "realicp", label: "Real ICP", icon: BadgeCheck },
            ...(me.role === "admin" ? [{ id: "team", label: "Team", icon: Users }] : []),
          ].map((t) => {
            const active = view === t.id;
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                className="fcd-btn flex items-center gap-2"
                onClick={() => { setView(t.id); setSelectedId(null); }}
                style={{
                  background: "none", border: "none", cursor: "pointer",
                  padding: "10px 12px", fontSize: 13, fontFamily: F.body,
                  fontWeight: active ? 600 : 500,
                  color: active ? C.accent : C.muted,
                  borderBottom: "2px solid " + (active ? C.accent : "transparent"),
                  marginBottom: -1, whiteSpace: "nowrap",
                }}
              >
                <Icon size={14} /> {t.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-5 py-8">
        {passOpen && (
          <PasswordPanel api={api} showNotice={showNotice} onClose={() => setPassOpen(false)} />
        )}

        {view === "team" && me.role === "admin" ? (
          <AdminPanel api={api} me={me} showNotice={showNotice} />
        ) : view === "faq" ? (
          <FaqPanel api={api} showNotice={showNotice} canEdit={canEdit} />
        ) : view === "intel" ? (
          <IntelligencePanel api={api} showNotice={showNotice} canEdit={canEdit}
            onOpenCall={(id) => { setView("library"); setSelectedId(id); }} />
        ) : view === "personas" ? (
          <PersonasPanel api={api} showNotice={showNotice} canEdit={canEdit}
            onOpenCall={(id) => { setView("library"); setSelectedId(id); }} />
        ) : view === "realicp" ? (
          <RealIcpPanel api={api} showNotice={showNotice}
            onOpenCall={(id) => { setView("library"); setSelectedId(id); }} />
        ) : selectedLight ? (
          /* ======================= DETAIL VIEW ======================= */
          <div>
            <button
              className="fcd-btn flex items-center gap-2 mb-6"
              onClick={() => setSelectedId(null)}
              style={{ background: "none", border: "none", cursor: "pointer", color: C.muted, fontFamily: F.mono, fontSize: 12, padding: 0 }}
            >
              <ArrowLeft size={14} /> Back to library
            </button>

            {/* header card */}
            <div className="rounded-xl p-6 mb-4" style={{ background: C.surface, border: "1px solid " + C.line }}>
              <div className="flex items-center gap-2 mb-2"
                style={{ fontFamily: F.mono, fontSize: 11, color: C.faint, flexWrap: "wrap" }}>
                <span>Call {String(selectedIndex + 1).padStart(2, "0")}</span>
                <span>&#183;</span>
                <span style={{ wordBreak: "break-all" }}>{selectedLight.filename}</span>
                {selectedLight.uploadedBy && (
                  <>
                    <span>&#183;</span>
                    <span>by {selectedLight.uploadedBy}</span>
                  </>
                )}
                {selectedLight.processedAt && (
                  <>
                    <span>&#183;</span>
                    <span>decoded {fmtDate(selectedLight.processedAt)}</span>
                  </>
                )}
              </div>
              <h1 style={{ fontFamily: F.display, fontSize: 26, fontWeight: 700, margin: "0 0 4px", lineHeight: 1.2 }}>
                {displayName(selectedLight)}
              </h1>
              {displaySubtitle(selectedLight) && (
                <div style={{ fontSize: 14, color: C.muted, marginBottom: 6 }}>
                  {displaySubtitle(selectedLight)}
                </div>
              )}
              {insights && insights.client_type && (
                <span style={{
                  display: "inline-block", fontFamily: F.mono, fontSize: 11,
                  color: C.accent, background: C.accentSoft,
                  border: "1px solid " + C.accentLine, borderRadius: 999, padding: "3px 10px",
                }}>
                  {insights.client_type}
                </span>
              )}

              <div className="flex items-center gap-2 mt-3" style={{ flexWrap: "wrap" }}>
                {canEdit ? (
                  <label className="flex items-center gap-2" style={{ fontFamily: F.mono, fontSize: 11, color: C.faint }}>
                    DEAL STATUS
                    <select
                      className="fcd-input"
                      value={selectedLight.dealStatus || ""}
                      onChange={(e) => setDealStatus(selectedLight.id, e.target.value)}
                      style={{ width: "auto", padding: "5px 8px", fontSize: 12.5 }}
                    >
                      <option value="">not set (auto guess)</option>
                      {DEAL_OPTIONS.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </label>
                ) : selectedLight.dealStatus ? (
                  <DealChip status={selectedLight.dealStatus} manual />
                ) : null}
                {insights && insights.decoded_by === "groq" && (
                  <span style={{ fontFamily: F.mono, fontSize: 10.5, color: C.amber, background: C.amberSoft, borderRadius: 999, padding: "3px 9px" }}>
                    decoded via Groq fallback
                  </span>
                )}
              </div>

              {/* actions */}
              <div className="flex items-center gap-2 mt-5" style={{ flexWrap: "wrap" }}>
                {insights && (
                  <button
                    className="fcd-btn flex items-center gap-2"
                    onClick={async () => {
                      const ok = await copyToClipboard(buildCopyText(selectedFull));
                      if (ok) { setCopied(true); setTimeout(() => setCopied(false), 2000); }
                      else showNotice("Copy failed in this browser. Select the text manually.");
                    }}
                    style={btnPrimary}
                  >
                    {copied ? <Check size={14} /> : <Copy size={14} />}
                    {copied ? "Copied" : "Copy insights"}
                  </button>
                )}
                <button
                  className="fcd-btn flex items-center gap-2"
                  onClick={() => setShowTranscript((v) => !v)}
                  style={btnGhost}
                >
                  <FileText size={14} />
                  {showTranscript ? "Hide raw transcript" : "View raw transcript"}
                </button>
                {canDeleteCall(selectedLight) && (
                  confirmingId === selectedLight.id ? (
                    <button
                      className="fcd-btn flex items-center gap-2"
                      onClick={() => doDelete(selectedLight.id)}
                      style={{ ...btnPrimary, background: C.red }}
                    >
                      <Trash2 size={14} /> Confirm delete
                    </button>
                  ) : (
                    <button
                      className="fcd-btn flex items-center gap-2"
                      onClick={() => askDelete(selectedLight.id)}
                      style={{ ...btnGhost, color: C.red }}
                    >
                      <Trash2 size={14} /> Delete
                    </button>
                  )
                )}
              </div>
            </div>

            {/* status states */}
            {selectedLight.status === "processing" && (
              <div className="rounded-xl p-5 flex items-center gap-3 mb-4"
                style={{ background: C.amberSoft, border: "1px solid #EAD9B8", color: C.amber, fontSize: 14 }}>
                <Loader2 size={16} className="animate-spin" />
                Analyzing this call. Insights will appear here shortly.
              </div>
            )}
            {selectedLight.status === "queued" && (
              <div className="rounded-xl p-5 mb-4"
                style={{ background: C.surface, border: "1px solid " + C.line, color: C.muted, fontSize: 14 }}>
                Waiting in the queue.
              </div>
            )}
            {selectedLight.status === "error" && (
              <div className="rounded-xl p-5 mb-4"
                style={{ background: C.redSoft, border: "1px solid #EFC7C0", color: C.red, fontSize: 14 }}>
                <div className="flex items-center gap-2 mb-3">
                  <AlertTriangle size={16} />
                  {selectedLight.errorMsg || "Analysis failed."}
                </div>
                {canEdit && (
                  <button
                    className="fcd-btn flex items-center gap-2"
                    onClick={() => retryCall(selectedLight.id)}
                    style={{ ...btnPrimary, background: C.red, padding: "7px 12px", fontSize: 13 }}
                  >
                    <RefreshCw size={13} /> Retry analysis
                  </button>
                )}
              </div>
            )}
            {detailLoading && !selectedFull && (
              <div className="flex items-center gap-2" style={{ color: C.muted, fontSize: 13.5 }}>
                <Loader2 size={14} className="animate-spin" /> Loading insights
              </div>
            )}

            {/* insights */}
            {insights && (
              <div className="flex flex-col gap-4">
                {(insights.one_liner || insights.intent || insights.use_case) && (
                  <SectionCard icon={Target} title="Who they are and what they want">
                    {insights.one_liner && (
                      <p style={{ margin: "0 0 10px", fontSize: 15, fontWeight: 600, lineHeight: 1.5 }}>
                        {insights.one_liner}
                      </p>
                    )}
                    {insights.intent && (
                      <p style={{ margin: "0 0 10px", fontSize: 14, lineHeight: 1.6, color: C.ink }}>
                        <span style={{ fontFamily: F.mono, fontSize: 11, color: C.faint, display: "block", marginBottom: 2 }}>INTENT</span>
                        {insights.intent}
                      </p>
                    )}
                    {insights.use_case && (
                      <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, color: C.ink }}>
                        <span style={{ fontFamily: F.mono, fontSize: 11, color: C.faint, display: "block", marginBottom: 2 }}>USE CASE</span>
                        {insights.use_case}
                      </p>
                    )}
                  </SectionCard>
                )}

                {insights.pain_points.length > 0 && (
                  <SectionCard icon={AlertTriangle} title="Pain points">
                    <Bullets items={insights.pain_points} />
                  </SectionCard>
                )}

                {insights.verbatim_quotes.length > 0 && (
                  <SectionCard icon={Quote} title="In their own words">
                    <div className="flex flex-col gap-3">
                      {insights.verbatim_quotes.map((qt, i) => (
                        <QuoteCard key={i} q={qt} />
                      ))}
                    </div>
                    <p style={{ margin: "10px 0 0", fontSize: 11.5, color: C.faint }}>
                      Copied exactly as transcribed, including Otter errors. Nothing is reworded.
                    </p>
                  </SectionCard>
                )}

                {insights.content_angles.length > 0 && (
                  <SectionCard icon={Lightbulb} title="Content angles" tone="accent">
                    <Bullets items={insights.content_angles} />
                  </SectionCard>
                )}

                <div className="grid md:grid-cols-2 gap-4">
                  {insights.questions_they_asked.length > 0 && (
                    <SectionCard icon={HelpCircle} title="Questions they asked">
                      <Bullets items={insights.questions_they_asked} />
                    </SectionCard>
                  )}
                  {insights.objections_or_concerns.length > 0 && (
                    <SectionCard icon={ShieldAlert} title="Objections and concerns">
                      <Bullets items={insights.objections_or_concerns} />
                    </SectionCard>
                  )}
                </div>

                {(insights.buying_signals.length > 0 ||
                  insights.timeline_and_scale ||
                  insights.competitors_mentioned.length > 0) && (
                  <SectionCard icon={TrendingUp} title="Deal signals">
                    {insights.buying_signals.length > 0 && <Bullets items={insights.buying_signals} />}
                    {insights.timeline_and_scale && (
                      <p className="flex items-start gap-2" style={{ margin: "10px 0 0", fontSize: 13.5, color: C.ink }}>
                        <Clock size={14} style={{ color: C.accent, marginTop: 2, flexShrink: 0 }} />
                        <span>{insights.timeline_and_scale}</span>
                      </p>
                    )}
                    {insights.competitors_mentioned.length > 0 && (
                      <div className="flex gap-2 mt-3" style={{ flexWrap: "wrap" }}>
                        {insights.competitors_mentioned.map((cm, i) => (
                          <span key={i} style={{
                            fontFamily: F.mono, fontSize: 11, color: C.muted,
                            background: "#ECEFF5", borderRadius: 4, padding: "3px 8px",
                          }}>
                            {cm}
                          </span>
                        ))}
                      </div>
                    )}
                  </SectionCard>
                )}

                {insights.next_steps.length > 0 && (
                  <SectionCard icon={ListChecks} title="Next steps">
                    <Bullets items={insights.next_steps} />
                  </SectionCard>
                )}
              </div>
            )}

            {/* raw transcript */}
            {showTranscript && (
              <div className="rounded-xl p-5 mt-4" style={{ background: C.surface, border: "1px solid " + C.line }}>
                <div className="flex items-center gap-2 mb-3">
                  <FileText size={15} style={{ color: C.accent }} />
                  <h3 style={{ fontFamily: F.display, fontSize: 13, fontWeight: 600, letterSpacing: "0.04em", textTransform: "uppercase", margin: 0 }}>
                    Raw transcript
                  </h3>
                </div>
                <pre style={{
                  fontFamily: F.mono, fontSize: 12, lineHeight: 1.65, color: C.muted,
                  whiteSpace: "pre-wrap", wordBreak: "break-word", maxHeight: 420, overflowY: "auto", margin: 0,
                }}>
                  {selectedFull
                    ? selectedFull.transcript || "Transcript not stored for this call."
                    : "Loading transcript..."}
                </pre>
              </div>
            )}
          </div>
        ) : (
          /* ======================= LIBRARY VIEW ======================= */
          <div>
            <div className="mb-7">
              <div style={{ fontFamily: F.mono, fontSize: 11, letterSpacing: "0.14em", color: C.accent, fontWeight: 500, marginBottom: 6 }}>
                FINEXER &#183; INTERNAL
              </div>
              <h1 style={{ fontFamily: F.display, fontSize: 30, fontWeight: 700, margin: "0 0 6px", lineHeight: 1.1 }}>
                Shared call library
              </h1>
              <p style={{ margin: 0, fontSize: 14.5, color: C.muted, lineHeight: 1.55 }}>
                Every decoded call is visible to the whole team: intent, pain points,
                exact quotes, and content angles.
              </p>
              <div className="flex items-center gap-3" style={{ marginTop: 10 }}>
                {calls.length > 0 && (
                  <span style={{ fontFamily: F.mono, fontSize: 12, color: C.faint }}>
                    {doneCount} decoded
                    {pendingCount > 0 ? " \u00B7 " + pendingCount + " in queue" : ""}
                  </span>
                )}
                <button
                  className="fcd-btn flex items-center gap-1"
                  title="Refresh library"
                  onClick={fetchCalls}
                  style={{ background: "none", border: "none", cursor: "pointer", color: C.faint, fontFamily: F.mono, fontSize: 11.5, padding: 0 }}
                >
                  <RefreshCw size={11} /> refresh
                </button>
              </div>
            </div>

            {/* dropzone */}
            {canEdit && (
              <div
                role="button"
                tabIndex={0}
                className="fcd-row rounded-xl mb-4"
                onClick={() => fileInputRef.current && fileInputRef.current.click()}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    fileInputRef.current && fileInputRef.current.click();
                  }
                }}
                onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => { e.preventDefault(); setDragOver(false); handleFiles(e.dataTransfer.files); }}
                style={{
                  border: "1.5px dashed " + (dragOver ? C.accent : "#C3CBDC"),
                  background: dragOver ? C.accentSoft : C.surface,
                  padding: "26px 20px",
                  textAlign: "center",
                  cursor: "pointer",
                }}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".txt,text/plain"
                  multiple
                  style={{ display: "none" }}
                  onChange={(e) => { handleFiles(e.target.files); e.target.value = ""; }}
                />
                <FileUp size={22} style={{ color: C.accent, margin: "0 auto 8px", display: "block" }} />
                <div style={{ fontSize: 14.5, fontWeight: 600, marginBottom: 3 }}>
                  Drop .txt transcripts here, or click to browse
                </div>
                <div style={{ fontSize: 12.5, color: C.faint }}>
                  Batches of 20 to 25 files work fine. Calls are decoded one by one, in
                  order, and saved for the whole team.
                </div>
              </div>
            )}

            {/* progress strip */}
            {pendingCount > 0 && (
              <div className="rounded-xl p-4 mb-4" style={{ background: C.surface, border: "1px solid " + C.line }}>
                <div className="flex items-center gap-2 mb-2" style={{ fontSize: 13, color: C.ink }}>
                  <Loader2 size={14} className="animate-spin" style={{ color: C.amber }} />
                  <span style={{ fontWeight: 600 }}>
                    {current ? "Analyzing " + current.filename : "Queue pending"}
                  </span>
                  <span style={{ color: C.faint, fontFamily: F.mono, fontSize: 11.5 }}>
                    {pendingCount} remaining
                    {pendingCount >= 3
                      ? " \u00B7 about " + Math.max(1, Math.ceil((pendingCount * 18) / 60)) + " min"
                      : ""}
                  </span>
                </div>
                <div style={{ height: 4, borderRadius: 999, background: "#E8ECF4", overflow: "hidden" }}>
                  <div style={{
                    height: "100%", width: Math.round(progress * 100) + "%",
                    background: GRAD, borderRadius: 999, transition: "width 400ms ease",
                  }} />
                </div>
              </div>
            )}

            {/* search */}
            {calls.length > 5 && (
              <div className="flex items-center gap-2 rounded-lg mb-3"
                style={{ background: C.surface, border: "1px solid " + C.line, padding: "8px 12px" }}>
                <Search size={14} style={{ color: C.faint }} />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search by client, company, or filename"
                  style={{
                    border: "none", outline: "none", background: "transparent",
                    fontSize: 13.5, width: "100%", color: C.ink, fontFamily: F.body,
                  }}
                />
              </div>
            )}

            {newSinceLastVisit > 0 && (
              <div className="rounded-xl flex items-center gap-3 mb-4"
                style={{ background: "#F0FAF4", border: "1px solid #A8DFC0", padding: "12px 14px" }}>
                <NewPill label={String(newSinceLastVisit)} />
                <span style={{ fontSize: 13.5, color: C.ink, flex: 1, lineHeight: 1.5 }}>
                  {newSinceLastVisit === 1
                    ? "1 new call has landed since you were last here."
                    : newSinceLastVisit + " new calls have landed since you were last here."}
                </span>
                <button
                  className="fcd-btn"
                  onClick={markLibrarySeen}
                  style={{ ...btnGhost, flexShrink: 0, padding: "6px 11px", fontSize: 12.5 }}
                >
                  Mark as read
                </button>
              </div>
            )}

            {/* list */}
            {!listLoaded ? (
              <div className="flex items-center gap-2" style={{ color: C.muted, fontSize: 13.5, padding: "18px 4px" }}>
                <Loader2 size={14} className="animate-spin" /> Loading the shared library
              </div>
            ) : calls.length === 0 ? (
              <div className="rounded-xl text-center"
                style={{ border: "1px solid " + C.line, background: C.surface, padding: "44px 24px" }}>
                <Inbox size={26} style={{ color: C.faint, margin: "0 auto 10px", display: "block" }} />
                <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 4 }}>
                  No calls decoded yet
                </div>
                <p style={{ margin: 0, fontSize: 13.5, color: C.muted, lineHeight: 1.6 }}>
                  {canEdit
                    ? "Upload Otter transcripts above. Each call becomes a card with the client's intent, pain points, verbatim quotes, and content angles, visible to the whole team."
                    : "Nothing here yet. A writer or admin will add calls soon."}
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {visible.length === 0 && (
                  <div style={{ fontSize: 13.5, color: C.muted, padding: "14px 4px" }}>
                    No calls match &ldquo;{query}&rdquo;.
                  </div>
                )}
                {visible.map((c, vi) => {
                  const prev = vi > 0 ? visible[vi - 1] : null;
                  const showDay =
                    !prev || startOfDay(prev.uploadedAt || 0) !== startOfDay(c.uploadedAt || 0);
                  const isNew = c.uploadedAt && c.uploadedAt > lastSeen;
                  return (
                    <React.Fragment key={c.id}>
                    {showDay && (
                      <div className="flex items-center gap-2" style={{ marginTop: vi ? 10 : 0, padding: "0 4px" }}>
                        <span style={{
                          fontFamily: F.mono, fontSize: 10.5, letterSpacing: "0.12em",
                          color: C.accent, fontWeight: 600, textTransform: "uppercase",
                        }}>
                          {dayLabel(c.uploadedAt)}
                        </span>
                        <span style={{ flex: 1, height: 1, background: C.line }} />
                      </div>
                    )}
                    <div
                      role="button"
                      tabIndex={0}
                      className="fcd-row rounded-xl flex items-center gap-3"
                      title={c.uploadedBy ? "Uploaded by " + c.uploadedBy : undefined}
                      onClick={() => setSelectedId(c.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelectedId(c.id);
                        }
                      }}
                      style={{
                        background: C.surface,
                        border: "1px solid " + C.line,
                        padding: "14px 16px",
                        cursor: "pointer",
                      }}
                    >
                      <span
                        aria-hidden="true"
                        style={{
                          width: 34, height: 34, borderRadius: 10, flexShrink: 0,
                          display: "flex", alignItems: "center", justifyContent: "center",
                          fontFamily: F.mono, fontSize: 12, fontWeight: 600, letterSpacing: "0.02em",
                          color: c.status === "done" ? "#fff" : C.muted,
                          background: c.status === "done" ? GRAD : "#EDF0F6",
                          border: c.status === "done" ? "none" : "1px solid " + C.line,
                        }}
                      >
                        {initialsOf(displayName(c))}
                      </span>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div className="flex items-baseline gap-2" style={{ minWidth: 0 }}>
                          <span style={{
                            fontSize: 15, fontWeight: 600, color: C.ink,
                            whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
                          }}>
                            {displayName(c)}
                          </span>
                          {displaySubtitle(c) && (
                            <span style={{
                              fontSize: 12.5, color: C.muted, flexShrink: 1, minWidth: 0,
                              whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
                            }}>
                              {displaySubtitle(c)}
                            </span>
                          )}
                        </div>
                        <div style={{
                          fontSize: 12.5, color: C.muted,
                          whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", marginTop: 2,
                        }}>
                          {c.one_liner
                            ? c.one_liner
                            : c.status === "error"
                            ? c.errorMsg || "Analysis failed"
                            : c.status === "processing"
                            ? "Decoding now"
                            : c.status === "queued"
                            ? "Queued for decoding"
                            : c.filename}
                        </div>
                      </div>
                      <span style={{
                        fontFamily: F.mono, fontSize: 11, color: C.faint,
                        flexShrink: 0, whiteSpace: "nowrap",
                      }}>
                        {fmtTime(c.uploadedAt)}
                      </span>
                      {isNew && <NewPill />}
                      <StatusChip status={c.status} />
                      {c.dealStatus && <DealChip status={c.dealStatus} manual />}
                      {c.status === "error" && canEdit && (
                        <button
                          className="fcd-btn"
                          title="Retry analysis"
                          onClick={(e) => { e.stopPropagation(); retryCall(c.id); }}
                          style={{
                            background: "none", border: "1px solid " + C.line,
                            borderRadius: 6, color: C.muted, cursor: "pointer", padding: 5, flexShrink: 0,
                          }}
                        >
                          <RefreshCw size={13} />
                        </button>
                      )}
                      {canDeleteCall(c) && (
                        confirmingId === c.id ? (
                          <button
                            className="fcd-btn"
                            title="Confirm delete"
                            onClick={(e) => { e.stopPropagation(); doDelete(c.id); }}
                            style={{
                              background: C.red, border: "none", borderRadius: 6,
                              color: "#fff", cursor: "pointer", padding: 5, flexShrink: 0,
                            }}
                          >
                            <Check size={13} />
                          </button>
                        ) : (
                          <button
                            className="fcd-btn"
                            title="Delete this call"
                            onClick={(e) => { e.stopPropagation(); askDelete(c.id); }}
                            style={{ background: "none", border: "none", color: C.faint, cursor: "pointer", padding: 5, flexShrink: 0 }}
                          >
                            <Trash2 size={14} />
                          </button>
                        )
                      )}
                    </div>
                    </React.Fragment>
                  );
                })}
              </div>
            )}

            <p style={{ fontSize: 11.5, color: C.faint, marginTop: 24, lineHeight: 1.6 }}>
              Insights are AI-generated from the transcript, in English. Quotes are
              copied verbatim and never reworded. The library is shared: everyone with
              access sees the same calls.
            </p>
          </div>
        )}
      </div>

      {/* toast */}
      {notice && (
        <div
          className="rounded-lg flex items-center gap-3"
          style={{
            position: "fixed", bottom: 20, left: "50%", transform: "translateX(-50%)",
            maxWidth: 520, width: "calc(100% - 32px)", background: C.ink, color: "#F3F6FC",
            fontSize: 13, padding: "11px 14px", boxShadow: "0 6px 20px rgba(16,27,51,0.28)", zIndex: 50,
          }}
        >
          <span style={{ flex: 1 }}>{notice}</span>
          <button
            className="fcd-btn"
            onClick={() => setNotice(null)}
            style={{ background: "none", border: "none", cursor: "pointer", color: "#9FACC6", padding: 2, flexShrink: 0 }}
          >
            <X size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
