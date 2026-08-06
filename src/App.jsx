import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import {
  LayoutDashboard, GitBranch, FolderKanban, Rocket, CalendarClock, BarChart3,
  Search, Sun, Moon, Plus, ChevronRight, ChevronDown, Clock, Flame, Trophy,
  X, ExternalLink, Trash2, Check, Timer, Play, Pause, RotateCcw, Zap,
  Download, Upload, Link as LinkIcon, BookOpen, Pencil, Star, Target, ArrowLeft
} from "lucide-react";
import {
  ResponsiveContainer, BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, Tooltip, CartesianGrid, Legend
} from "recharts";

/* ================================================================
   ML Learning OS — a lifelong machine-learning roadmap tracker
   Single-file build. State lives in one store object, persisted to
   window.storage (swap persist() / hydrate() to point at Firebase
   or Supabase later — the rest of the app never touches storage).
   ================================================================ */

/* ----------------------------- constants ----------------------------- */

const STATUSES = [
  { id: "not_started", label: "Not started", weight: 0 },
  { id: "learning", label: "Learning", weight: 0.25 },
  { id: "practicing", label: "Practicing", weight: 0.5 },
  { id: "nearly", label: "Nearly mastered", weight: 0.75 },
  { id: "mastered", label: "Mastered", weight: 1 },
];
const STATUS_BY_ID = Object.fromEntries(STATUSES.map((s) => [s.id, s]));
const STATUS_XP = { not_started: 0, learning: 10, practicing: 20, nearly: 35, mastered: 60 };

const DIFFICULTIES = ["Beginner", "Intermediate", "Advanced", "Expert"];
const RESOURCE_TYPES = ["Video", "Book", "Course", "Blog", "GitHub", "Paper", "Docs", "Practice"];
const RESOURCE_STATES = ["Bookmarked", "In progress", "Completed"];
const REVISION_INTERVALS = [1, 3, 7, 14, 30, 90];
const TECH_PRIORITIES = ["Low", "Medium", "High", "Critical"];
const PROJECT_STATUSES = ["Planned", "In progress", "Shipped"];

/* ------------------------------- utils ------------------------------- */

let uidCounter = 0;
const uid = () => `${Date.now().toString(36)}-${(uidCounter++).toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

const dayKey = (d = new Date()) => {
  const dt = d instanceof Date ? d : new Date(d);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
};
const addDays = (date, n) => { const d = new Date(date); d.setDate(d.getDate() + n); return d; };
const fmtDate = (key) => {
  if (!key) return "—";
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
};
const fmtHours = (min) => (min >= 60 ? `${(min / 60).toFixed(1)}h` : `${Math.round(min)}m`);

/* ------------------------------ seed data ---------------------------- */

const SEED_TREE = [
  ["Mathematics", [
    ["Linear Algebra", ["Vectors", "Matrices", "Matrix Multiplication", "Eigenvalues & Eigenvectors", "SVD", "Norms & Projections"]],
    ["Probability", ["Random Variables", "Distributions", "Bayes' Theorem", "Expectation & Variance", "Central Limit Theorem"]],
    ["Statistics", ["Hypothesis Testing", "Confidence Intervals", "Maximum Likelihood", "Correlation vs Causation"]],
    ["Calculus", ["Derivatives", "Partial Derivatives", "Chain Rule", "Gradients", "Jacobian & Hessian"]],
  ]],
  ["Python", ["Variables & Types", "Loops", "Functions", "OOP", "Decorators", "Generators", "Typing", "Error Handling"]],
  ["NumPy", ["Arrays & dtypes", "Broadcasting", "Vectorization", "Linear Algebra Ops"]],
  ["Pandas", ["Series & DataFrames", "Indexing & Selection", "GroupBy", "Merges & Joins", "Time Series"]],
  ["Visualization", ["Matplotlib", "Seaborn", "Plotly"]],
  ["Data Cleaning", ["Missing Values", "Outliers", "Categorical Encoding", "Scaling & Normalization"]],
  ["Feature Engineering", ["Feature Selection", "Feature Extraction", "Dimensionality Reduction"]],
  ["Supervised Learning", ["Linear Regression", "Logistic Regression", "Decision Trees", "Random Forests", "Gradient Boosting", "SVM", "KNN", "Model Evaluation & Metrics"]],
  ["Unsupervised Learning", ["K-Means", "Hierarchical Clustering", "DBSCAN", "PCA", "t-SNE & UMAP"]],
  ["Deep Learning", ["Neural Network Basics", "Backpropagation", "Optimizers", "Regularization", "CNNs", "RNNs & LSTMs", "Transformers"]],
  ["NLP", ["Text Preprocessing", "Word Embeddings", "Seq2Seq", "Attention", "Fine-tuning for NLP"]],
  ["Computer Vision", ["Image Fundamentals", "CNN Architectures", "Object Detection", "Segmentation"]],
  ["LLMs", ["Transformer Architecture", "Tokenization", "Prompt Engineering", "RAG", "Fine-tuning & LoRA", "Evaluation (incl. NDCG)", "Agents"]],
  ["MLOps", ["Experiment Tracking", "Model Registry", "CI/CD for ML", "Monitoring & Drift", "Feature Stores"]],
  ["Deployment", ["FastAPI Serving", "Docker", "Kubernetes", "Quantization", "vLLM & Inference Optimization"]],
  ["Research Papers", ["Attention Is All You Need", "BERT", "GPT Series", "LoRA", "RLHF"]],
];

function buildSeedTopics() {
  const topics = {};
  let order = 0;
  const make = (title, parentId, hasKids) => {
    const id = uid();
    topics[id] = {
      id, parentId, title, order: order++,
      status: "not_started", difficulty: hasKids ? null : "Intermediate",
      estHours: hasKids ? null : 4, timeSpent: 0, tags: [],
      description: "", objectives: "", prereqs: "", notes: "",
      questions: "", mistakes: "",
      resources: [], revisions: [],
      createdAt: dayKey(), completedAt: null,
    };
    return id;
  };
  const walk = (node, parentId) => {
    if (typeof node === "string") { make(node, parentId, false); return; }
    const [title, kids] = node;
    const id = make(title, parentId, true);
    kids.forEach((k) => walk(k, id));
  };
  SEED_TREE.forEach((n) => walk(n, null));
  return topics;
}

function seedState() {
  const techId = uid(), projId = uid();
  return {
    version: 1,
    topics: buildSeedTopics(),
    techs: {
      [techId]: { id: techId, name: "vLLM", category: "Library", status: "learning", priority: "High", link: "https://docs.vllm.ai", released: "", notes: "PagedAttention, continuous batching — relevant for serving work.", createdAt: dayKey() },
    },
    projects: {
      [projId]: { id: projId, name: "ShopGraph", description: "End-to-end product discovery engine over the Amazon Reviews 2023 Electronics dataset.", difficulty: "Advanced", stack: "Python, FAISS, FastAPI", github: "", demo: "", status: "In progress", hours: 0, lessons: "", topics: "LLMs, RAG, Deployment", createdAt: dayKey() },
    },
    sessions: {},          // { 'YYYY-MM-DD': minutes }
    journal: {},           // { 'YYYY-MM-DD': text }
    focusTopicId: null,
    settings: { theme: "dark", dailyGoalMin: 60, weeklyGoalMin: 300 },
    lastUpdated: Date.now(),
  };
}

/* --------------------------- persistence ----------------------------- */

const STORAGE_KEY = "ml-learning-os-v1";

async function hydrate() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) { /* first run or corrupted data — fall through to seed */ }
  return seedState();
}

async function persist(state) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
  catch (e) { console.error("Save failed", e); }
}

/* --------------------------- derived data ---------------------------- */

function useDerived(state) {
  return useMemo(() => {
    if (!state) return null;
    const topics = Object.values(state.topics);
    const children = {};
    topics.forEach((t) => {
      const p = t.parentId || "__root__";
      (children[p] = children[p] || []).push(t);
    });
    Object.values(children).forEach((arr) => arr.sort((a, b) => a.order - b.order));

    const progressCache = {};
    const progressOf = (id) => {
      if (progressCache[id] != null) return progressCache[id];
      const kids = children[id];
      let val;
      if (!kids || kids.length === 0) val = STATUS_BY_ID[state.topics[id].status].weight;
      else val = kids.reduce((s, k) => s + progressOf(k.id), 0) / kids.length;
      progressCache[id] = val;
      return val;
    };
    topics.forEach((t) => progressOf(t.id));

    const leaves = topics.filter((t) => !children[t.id]);
    const mastered = leaves.filter((t) => t.status === "mastered");
    const overall = leaves.length
      ? leaves.reduce((s, t) => s + STATUS_BY_ID[t.status].weight, 0) / leaves.length
      : 0;

    const totalMinutes = Object.values(state.sessions).reduce((a, b) => a + b, 0);

    // learning streak: consecutive days with logged time, ending today or yesterday
    let streak = 0;
    let cursor = new Date();
    if (!state.sessions[dayKey(cursor)]) cursor = addDays(cursor, -1);
    while (state.sessions[dayKey(cursor)] > 0) { streak++; cursor = addDays(cursor, -1); }

    // revisions
    const today = dayKey();
    const dueRevisions = [];
    let revisionsDone = 0;
    topics.forEach((t) => (t.revisions || []).forEach((r) => {
      if (r.done) revisionsDone++;
      else if (r.due <= today) dueRevisions.push({ ...r, topic: t });
    }));
    dueRevisions.sort((a, b) => a.due.localeCompare(b.due));

    // XP + level
    let xp = 0;
    leaves.forEach((t) => (xp += STATUS_XP[t.status] || 0));
    xp += revisionsDone * 15;
    xp += Math.floor(totalMinutes / 10);
    Object.values(state.projects).forEach((p) => { if (p.status === "Shipped") xp += 150; });
    const level = Math.floor(Math.sqrt(xp / 40)) + 1;
    const levelFloor = 40 * Math.pow(level - 1, 2);
    const levelCeil = 40 * Math.pow(level, 2);
    const levelPct = levelCeil === levelFloor ? 0 : (xp - levelFloor) / (levelCeil - levelFloor);

    const achievements = [
      { id: "first", label: "First step", desc: "Mark any topic beyond Not started", earned: leaves.some((t) => t.status !== "not_started") },
      { id: "m5", label: "Five mastered", desc: "Master 5 topics", earned: mastered.length >= 5 },
      { id: "m25", label: "Quarter century", desc: "Master 25 topics", earned: mastered.length >= 25 },
      { id: "streak7", label: "One week streak", desc: "Study 7 days in a row", earned: streak >= 7 },
      { id: "streak30", label: "Iron month", desc: "Study 30 days in a row", earned: streak >= 30 },
      { id: "h50", label: "50 hours in", desc: "Log 50 hours of study", earned: totalMinutes >= 3000 },
      { id: "rev10", label: "Spaced out", desc: "Complete 10 revisions", earned: revisionsDone >= 10 },
      { id: "ship", label: "Shipped it", desc: "Mark a project as Shipped", earned: Object.values(state.projects).some((p) => p.status === "Shipped") },
    ];

    return {
      children, progressOf, leaves,
      completedCount: mastered.length,
      remainingCount: leaves.length - mastered.length,
      overall, totalMinutes, streak, dueRevisions, revisionsDone,
      xp, level, levelPct, achievements,
    };
  }, [state]);
}

/* -------------------------- tiny UI pieces --------------------------- */

// Signature element: a "mastery dial" — the five statuses rendered as a
// filling ring, used everywhere status appears so progress reads at a glance.
function MasteryGlyph({ status, size = 18, onClick, title }) {
  const w = STATUS_BY_ID[status]?.weight ?? 0;
  const r = (size - 4) / 2, c = size / 2, circ = 2 * Math.PI * r;
  const colors = { not_started: "var(--muted)", learning: "#5B8DEF", practicing: "#9B7CFF", nearly: "#E8A33C", mastered: "#33C481" };
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} onClick={onClick} title={title}
      style={{ cursor: onClick ? "pointer" : "default", flexShrink: 0 }} className="mastery-glyph">
      <circle cx={c} cy={c} r={r} fill="none" stroke="var(--ring-track)" strokeWidth="2.5" />
      {w > 0 && (
        <circle cx={c} cy={c} r={r} fill="none" stroke={colors[status]} strokeWidth="2.5"
          strokeDasharray={`${circ * w} ${circ}`} strokeLinecap="round"
          transform={`rotate(-90 ${c} ${c})`} style={{ transition: "stroke-dasharray .35s ease" }} />
      )}
      {status === "mastered" && (
        <path d={`M ${size * 0.3} ${size * 0.52} L ${size * 0.45} ${size * 0.66} L ${size * 0.72} ${size * 0.36}`}
          fill="none" stroke={colors.mastered} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      )}
    </svg>
  );
}

function ProgressBar({ value, height = 6 }) {
  return (
    <div className="pbar" style={{ height }}>
      <div className="pbar-fill" style={{ width: `${Math.round(value * 100)}%` }} />
    </div>
  );
}

function StatCard({ icon: Icon, label, value, sub }) {
  return (
    <div className="card stat-card">
      <div className="stat-icon"><Icon size={16} /></div>
      <div>
        <div className="stat-value">{value}</div>
        <div className="stat-label">{label}{sub ? <span className="stat-sub"> · {sub}</span> : null}</div>
      </div>
    </div>
  );
}

function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const h = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`modal ${wide ? "modal-wide" : ""}`}>
        <div className="modal-head">
          <h3>{title}</h3>
          <button className="icon-btn" onClick={onClose}><X size={16} /></button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

/* ----------------------- mini markdown renderer ---------------------- */

function escapeHtml(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function inlineMd(s) {
  return s
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>")
    .replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>');
}
function renderMarkdown(src) {
  if (!src) return "";
  const lines = escapeHtml(src).split("\n");
  const out = [];
  let inCode = false, codeBuf = [], listOpen = false;
  const closeList = () => { if (listOpen) { out.push("</ul>"); listOpen = false; } };
  for (const line of lines) {
    if (line.trim().startsWith("```")) {
      if (inCode) { out.push(`<pre><code>${codeBuf.join("\n")}</code></pre>`); codeBuf = []; inCode = false; }
      else { closeList(); inCode = true; }
      continue;
    }
    if (inCode) { codeBuf.push(line); continue; }
    if (/^###\s/.test(line)) { closeList(); out.push(`<h4>${inlineMd(line.slice(4))}</h4>`); }
    else if (/^##\s/.test(line)) { closeList(); out.push(`<h3>${inlineMd(line.slice(3))}</h3>`); }
    else if (/^#\s/.test(line)) { closeList(); out.push(`<h2>${inlineMd(line.slice(2))}</h2>`); }
    else if (/^\s*-\s\[( |x)\]\s/.test(line)) {
      if (!listOpen) { out.push('<ul class="md-list">'); listOpen = true; }
      const checked = /\[x\]/.test(line);
      out.push(`<li class="md-check">${checked ? "☑" : "☐"} ${inlineMd(line.replace(/^\s*-\s\[( |x)\]\s/, ""))}</li>`);
    }
    else if (/^\s*-\s/.test(line)) {
      if (!listOpen) { out.push('<ul class="md-list">'); listOpen = true; }
      out.push(`<li>${inlineMd(line.replace(/^\s*-\s/, ""))}</li>`);
    }
    else if (line.trim() === "") { closeList(); out.push('<div class="md-gap"></div>'); }
    else { closeList(); out.push(`<p>${inlineMd(line)}</p>`); }
  }
  if (inCode) out.push(`<pre><code>${codeBuf.join("\n")}</code></pre>`);
  closeList();
  return out.join("");
}
function Markdown({ src }) {
  return <div className="md" dangerouslySetInnerHTML={{ __html: renderMarkdown(src) }} />;
}

/* ------------------------------ heatmap ------------------------------ */

function Heatmap({ sessions }) {
  const weeks = 26;
  const today = new Date();
  const cells = [];
  // align so the last column ends on today
  const start = addDays(today, -(weeks * 7 - 1) - today.getDay());
  for (let w = 0; w <= weeks; w++) {
    const col = [];
    for (let d = 0; d < 7; d++) {
      const date = addDays(start, w * 7 + d);
      if (date > today) { col.push(null); continue; }
      col.push({ key: dayKey(date), min: sessions[dayKey(date)] || 0 });
    }
    cells.push(col);
  }
  const bucket = (m) => (m === 0 ? 0 : m < 30 ? 1 : m < 60 ? 2 : m < 120 ? 3 : 4);
  return (
    <div className="heatmap">
      {cells.map((col, i) => (
        <div key={i} className="heat-col">
          {col.map((c, j) =>
            c === null ? <div key={j} className="heat-cell empty" /> :
              <div key={j} className={`heat-cell h${bucket(c.min)}`} title={`${fmtDate(c.key)} — ${fmtHours(c.min)}`} />
          )}
        </div>
      ))}
    </div>
  );
}

/* ----------------------------- dashboard ----------------------------- */

function Dashboard({ state, derived, update, openTopic }) {
  const today = dayKey();
  const weekly = useMemo(() => {
    const out = [];
    for (let i = 6; i >= 0; i--) {
      const d = addDays(new Date(), -i);
      out.push({ day: d.toLocaleDateString(undefined, { weekday: "short" }), hours: +((state.sessions[dayKey(d)] || 0) / 60).toFixed(1) });
    }
    return out;
  }, [state.sessions]);

  const monthly = useMemo(() => {
    const out = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const prefix = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const completed = Object.values(state.topics).filter((t) => t.completedAt && t.completedAt.startsWith(prefix)).length;
      out.push({ month: d.toLocaleDateString(undefined, { month: "short" }), completed });
    }
    return out;
  }, [state.topics]);

  const nextTopic = useMemo(
    () => derived.leaves.find((t) => t.status === "not_started") || derived.leaves.find((t) => t.status !== "mastered"),
    [derived]
  );
  const focus = state.focusTopicId ? state.topics[state.focusTopicId] : null;
  const todayMin = state.sessions[today] || 0;

  return (
    <div className="page">
      <div className="page-head">
        <h1>Dashboard</h1>
        <span className="muted small">Last updated {new Date(state.lastUpdated).toLocaleString()}</span>
      </div>

      <div className="stat-grid">
        <StatCard icon={Target} label="Overall progress" value={`${Math.round(derived.overall * 100)}%`} />
        <StatCard icon={Check} label="Topics mastered" value={derived.completedCount} sub={`${derived.remainingCount} remaining`} />
        <StatCard icon={Clock} label="Hours studied" value={(derived.totalMinutes / 60).toFixed(1)} />
        <StatCard icon={Flame} label="Streak" value={`${derived.streak}d`} sub={`today ${fmtHours(todayMin)} / ${fmtHours(state.settings.dailyGoalMin)}`} />
        <StatCard icon={FolderKanban} label="Projects" value={Object.keys(state.projects).length} />
        <StatCard icon={CalendarClock} label="Revisions done" value={derived.revisionsDone} sub={`${derived.dueRevisions.length} due`} />
        <StatCard icon={Zap} label="Level" value={derived.level} sub={`${derived.xp} XP`} />
        <div className="card stat-card">
          <div className="stat-icon"><Trophy size={16} /></div>
          <div style={{ flex: 1 }}>
            <div className="stat-value">{derived.achievements.filter((a) => a.earned).length}/{derived.achievements.length}</div>
            <div className="stat-label">Achievements</div>
            <div style={{ marginTop: 6 }}><ProgressBar value={derived.levelPct} height={4} /></div>
          </div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-title">Hours this week</div>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={weekly} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
              <CartesianGrid stroke="var(--grid)" vertical={false} />
              <XAxis dataKey="day" tick={{ fill: "var(--muted)", fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: "var(--muted)", fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ background: "var(--panel)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }} />
              <Bar dataKey="hours" fill="var(--accent)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="card">
          <div className="card-title">Topics mastered by month</div>
          <ResponsiveContainer width="100%" height={180}>
            <LineChart data={monthly} margin={{ top: 4, right: 8, left: -24, bottom: 0 }}>
              <CartesianGrid stroke="var(--grid)" vertical={false} />
              <XAxis dataKey="month" tick={{ fill: "var(--muted)", fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fill: "var(--muted)", fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ background: "var(--panel)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }} />
              <Line type="monotone" dataKey="completed" stroke="#33C481" strokeWidth={2} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="card">
        <div className="card-title">Study activity — last 6 months</div>
        <Heatmap sessions={state.sessions} />
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-title">Today</div>
          {focus ? (
            <div className="row-item clickable" onClick={() => openTopic(focus.id)}>
              <Star size={14} style={{ color: "#E8A33C" }} />
              <span>Focus: <strong>{focus.title}</strong></span>
            </div>
          ) : <div className="muted small" style={{ padding: "4px 0" }}>No focus topic set — open any topic and pin it as today's focus.</div>}
          {nextTopic && (
            <div className="row-item clickable" onClick={() => openTopic(nextTopic.id)}>
              <ChevronRight size={14} />
              <span>Recommended next: <strong>{nextTopic.title}</strong></span>
            </div>
          )}
          {derived.dueRevisions.slice(0, 4).map((r) => (
            <div key={r.id} className="row-item clickable" onClick={() => openTopic(r.topic.id)}>
              <CalendarClock size={14} style={{ color: "#5B8DEF" }} />
              <span>Revise: <strong>{r.topic.title}</strong> <span className="muted">(due {fmtDate(r.due)})</span></span>
            </div>
          ))}
        </div>
        <div className="card">
          <div className="card-title">Daily journal — {fmtDate(today)}</div>
          <textarea
            className="input" rows={5} placeholder="What did you learn today? What clicked, what didn't?"
            value={state.journal[today] || ""}
            onChange={(e) => update((s) => { s.journal[today] = e.target.value; })}
          />
        </div>
      </div>

      <div className="card">
        <div className="card-title">Achievements</div>
        <div className="badge-row">
          {derived.achievements.map((a) => (
            <div key={a.id} className={`badge ${a.earned ? "earned" : ""}`} title={a.desc}>
              <Trophy size={12} /> {a.label}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------ roadmap ------------------------------ */

function cycleStatus(s) {
  const i = STATUSES.findIndex((x) => x.id === s);
  return STATUSES[(i + 1) % STATUSES.length].id;
}

function TreeNode({ topic, derived, state, update, openTopic, depth, expanded, toggle }) {
  const kids = derived.children[topic.id] || [];
  const isLeaf = kids.length === 0;
  const prog = derived.progressOf(topic.id);
  const isOpen = expanded.has(topic.id);
  const displayStatus = isLeaf ? topic.status
    : prog >= 1 ? "mastered" : prog >= 0.75 ? "nearly" : prog >= 0.5 ? "practicing" : prog > 0 ? "learning" : "not_started";

  return (
    <div className="tree-node" style={{ marginLeft: depth === 0 ? 0 : 18 }}>
      <div className={`tree-row ${depth === 0 ? "tree-root" : ""}`}>
        <button className="twisty" onClick={() => !isLeaf && toggle(topic.id)} style={{ visibility: isLeaf ? "hidden" : "visible" }}>
          {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        </button>
        <MasteryGlyph
          status={displayStatus} size={depth === 0 ? 20 : 17}
          title={isLeaf ? `${STATUS_BY_ID[topic.status].label} — click to advance` : `${Math.round(prog * 100)}% complete`}
          onClick={isLeaf ? () => update((s) => {
            const t = s.topics[topic.id];
            t.status = cycleStatus(t.status);
            t.completedAt = t.status === "mastered" ? dayKey() : null;
          }) : undefined}
        />
        <span className={`tree-title ${depth === 0 ? "tree-title-root" : ""}`} onClick={() => openTopic(topic.id)}>
          {topic.title}
        </span>
        {!isLeaf && (
          <>
            <div className="tree-prog"><ProgressBar value={prog} height={4} /></div>
            <span className="muted tiny">{Math.round(prog * 100)}%</span>
          </>
        )}
        {isLeaf && topic.timeSpent > 0 && <span className="muted tiny">{fmtHours(topic.timeSpent)}</span>}
      </div>
      {isOpen && kids.map((k) => (
        <TreeNode key={k.id} topic={k} derived={derived} state={state} update={update}
          openTopic={openTopic} depth={depth + 1} expanded={expanded} toggle={toggle} />
      ))}
    </div>
  );
}

function RoadmapView({ state, derived, update, openTopic, onAdd }) {
  const roots = derived.children["__root__"] || [];
  const [expanded, setExpanded] = useState(() => new Set());
  const toggle = (id) => setExpanded((prev) => {
    const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n;
  });
  const expandAll = () => setExpanded(new Set(Object.keys(state.topics)));
  return (
    <div className="page">
      <div className="page-head">
        <h1>Roadmap</h1>
        <div className="row-gap">
          <button className="btn ghost" onClick={expandAll}>Expand all</button>
          <button className="btn ghost" onClick={() => setExpanded(new Set())}>Collapse all</button>
          <button className="btn" onClick={onAdd}><Plus size={14} /> Add topic</button>
        </div>
      </div>
      <div className="card" style={{ paddingTop: 10 }}>
        <div className="row-gap" style={{ marginBottom: 10 }}>
          <span className="muted small">Overall</span>
          <div style={{ flex: 1 }}><ProgressBar value={derived.overall} /></div>
          <span className="small"><strong>{Math.round(derived.overall * 100)}%</strong></span>
        </div>
        {roots.map((t) => (
          <TreeNode key={t.id} topic={t} derived={derived} state={state} update={update}
            openTopic={openTopic} depth={0} expanded={expanded} toggle={toggle} />
        ))}
      </div>
      <div className="muted small">Tip: click a mastery ring to advance a topic's status in place. Click a title to open its page.</div>
    </div>
  );
}

/* ---------------------------- topic detail --------------------------- */

function Field({ label, children }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
    </label>
  );
}

function TopicDetail({ topicId, state, derived, update, openTopic, goBack, onAddChild }) {
  const topic = state.topics[topicId];
  const [tab, setTab] = useState("notes");
  const [logMin, setLogMin] = useState(30);
  const [preview, setPreview] = useState(false);
  const [res, setRes] = useState({ title: "", url: "", type: "Video" });
  if (!topic) return <div className="page"><button className="btn ghost" onClick={goBack}><ArrowLeft size={14} /> Back</button><p className="muted">Topic not found.</p></div>;

  const kids = derived.children[topicId] || [];
  const isLeaf = kids.length === 0;
  const prog = derived.progressOf(topicId);
  const crumbs = [];
  let p = topic.parentId;
  while (p) { crumbs.unshift(state.topics[p]); p = state.topics[p]?.parentId; }

  const set = (patch) => update((s) => Object.assign(s.topics[topicId], patch));

  const logTime = () => {
    const m = Math.max(1, Number(logMin) || 0);
    update((s) => {
      s.topics[topicId].timeSpent += m;
      s.sessions[dayKey()] = (s.sessions[dayKey()] || 0) + m;
    });
  };

  const scheduleRevision = (days) => update((s) => {
    s.topics[topicId].revisions.push({ id: uid(), due: dayKey(addDays(new Date(), days)), interval: days, done: false });
  });

  const tabs = [
    ["notes", "Notes"], ["resources", `Resources (${topic.resources.length})`],
    ["revision", `Revision (${topic.revisions.filter((r) => !r.done).length})`],
    ["interview", "Interview prep"], ...(isLeaf ? [] : [["concepts", `Concepts (${kids.length})`]]),
  ];

  return (
    <div className="page">
      <div className="row-gap small muted" style={{ flexWrap: "wrap" }}>
        <button className="btn ghost" onClick={goBack}><ArrowLeft size={14} /> Back</button>
        {crumbs.map((c) => (
          <span key={c.id}>
            <span className="crumb" onClick={() => openTopic(c.id)}>{c.title}</span>
            <ChevronRight size={12} style={{ verticalAlign: "-2px", margin: "0 2px" }} />
          </span>
        ))}
      </div>

      <div className="card">
        <div className="row-gap" style={{ alignItems: "flex-start" }}>
          <MasteryGlyph status={isLeaf ? topic.status : prog >= 1 ? "mastered" : prog > 0 ? "practicing" : "not_started"} size={28} />
          <div style={{ flex: 1 }}>
            <input className="input title-input" value={topic.title} onChange={(e) => set({ title: e.target.value })} />
            <div className="row-gap small muted" style={{ marginTop: 4, flexWrap: "wrap" }}>
              <span>{isLeaf ? STATUS_BY_ID[topic.status].label : `${Math.round(prog * 100)}% complete`}</span>
              {topic.completedAt && <span>· mastered {fmtDate(topic.completedAt)}</span>}
              <span>· {fmtHours(topic.timeSpent)} logged</span>
              {topic.tags.length > 0 && topic.tags.map((t) => <span key={t} className="chip">{t}</span>)}
            </div>
          </div>
          <button className={`btn ghost ${state.focusTopicId === topicId ? "active" : ""}`}
            onClick={() => update((s) => { s.focusTopicId = s.focusTopicId === topicId ? null : topicId; })}>
            <Star size={14} /> {state.focusTopicId === topicId ? "Focused" : "Set focus"}
          </button>
        </div>

        {isLeaf && (
          <div className="status-row">
            {STATUSES.map((s) => (
              <button key={s.id} className={`status-btn ${topic.status === s.id ? "active" : ""}`}
                onClick={() => set({ status: s.id, completedAt: s.id === "mastered" ? dayKey() : null })}>
                <MasteryGlyph status={s.id} size={14} /> {s.label}
              </button>
            ))}
          </div>
        )}

        <div className="meta-grid">
          <Field label="Difficulty">
            <select className="input" value={topic.difficulty || ""} onChange={(e) => set({ difficulty: e.target.value })}>
              <option value="">—</option>
              {DIFFICULTIES.map((d) => <option key={d}>{d}</option>)}
            </select>
          </Field>
          <Field label="Estimated hours">
            <input className="input" type="number" min="0" value={topic.estHours ?? ""} onChange={(e) => set({ estHours: e.target.value === "" ? null : +e.target.value })} />
          </Field>
          <Field label="Log study time (min)">
            <div className="row-gap">
              <input className="input" type="number" min="1" value={logMin} onChange={(e) => setLogMin(e.target.value)} style={{ width: 80 }} />
              <button className="btn" onClick={logTime}><Clock size={14} /> Log</button>
            </div>
          </Field>
          <Field label="Tags (comma separated)">
            <input className="input" value={topic.tags.join(", ")}
              onChange={(e) => set({ tags: e.target.value.split(",").map((x) => x.trim()).filter(Boolean) })} />
          </Field>
        </div>

        <div className="meta-grid">
          <Field label="Description"><textarea className="input" rows={2} value={topic.description} onChange={(e) => set({ description: e.target.value })} /></Field>
          <Field label="Learning objectives"><textarea className="input" rows={2} value={topic.objectives} onChange={(e) => set({ objectives: e.target.value })} /></Field>
          <Field label="Prerequisites"><textarea className="input" rows={2} value={topic.prereqs} onChange={(e) => set({ prereqs: e.target.value })} /></Field>
        </div>
      </div>

      <div className="tabs">
        {tabs.map(([id, label]) => (
          <button key={id} className={`tab ${tab === id ? "active" : ""}`} onClick={() => setTab(id)}>{label}</button>
        ))}
      </div>

      {tab === "notes" && (
        <div className="card">
          <div className="row-gap" style={{ justifyContent: "space-between" }}>
            <div className="card-title" style={{ margin: 0 }}>Notes <span className="muted small">— markdown: # headings, **bold**, `code`, ``` blocks, - [ ] checkboxes, links</span></div>
            <button className="btn ghost" onClick={() => setPreview(!preview)}><Pencil size={14} /> {preview ? "Edit" : "Preview"}</button>
          </div>
          {preview ? <Markdown src={topic.notes || "*Nothing here yet.*"} /> :
            <textarea className="input mono" rows={14} value={topic.notes} placeholder={"## Key ideas\n\n- [ ] ...\n\n```python\n# snippets live here\n```"}
              onChange={(e) => set({ notes: e.target.value })} />}
        </div>
      )}

      {tab === "resources" && (
        <div className="card">
          <div className="row-gap" style={{ flexWrap: "wrap" }}>
            <input className="input" placeholder="Title" value={res.title} onChange={(e) => setRes({ ...res, title: e.target.value })} style={{ flex: 2, minWidth: 140 }} />
            <input className="input" placeholder="https://…" value={res.url} onChange={(e) => setRes({ ...res, url: e.target.value })} style={{ flex: 3, minWidth: 160 }} />
            <select className="input" value={res.type} onChange={(e) => setRes({ ...res, type: e.target.value })} style={{ width: 110 }}>
              {RESOURCE_TYPES.map((t) => <option key={t}>{t}</option>)}
            </select>
            <button className="btn" disabled={!res.title.trim()} onClick={() => {
              update((s) => s.topics[topicId].resources.push({ id: uid(), ...res, state: "Bookmarked" }));
              setRes({ title: "", url: "", type: res.type });
            }}><Plus size={14} /> Add</button>
          </div>
          <div style={{ marginTop: 10 }}>
            {topic.resources.length === 0 && <div className="muted small">No resources yet — save videos, books, repos, and papers here.</div>}
            {topic.resources.map((r) => (
              <div key={r.id} className="row-item">
                <span className="chip">{r.type}</span>
                {r.url ? <a href={r.url} target="_blank" rel="noreferrer" className="res-link">{r.title} <ExternalLink size={11} /></a> : <span>{r.title}</span>}
                <span style={{ flex: 1 }} />
                <select className="input tiny-select" value={r.state} onChange={(e) =>
                  update((s) => { s.topics[topicId].resources.find((x) => x.id === r.id).state = e.target.value; })}>
                  {RESOURCE_STATES.map((st) => <option key={st}>{st}</option>)}
                </select>
                <button className="icon-btn" onClick={() => update((s) => {
                  s.topics[topicId].resources = s.topics[topicId].resources.filter((x) => x.id !== r.id);
                })}><Trash2 size={13} /></button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "revision" && (
        <div className="card">
          <div className="card-title">Schedule spaced repetition</div>
          <div className="row-gap" style={{ flexWrap: "wrap" }}>
            {REVISION_INTERVALS.map((d) => (
              <button key={d} className="btn ghost" onClick={() => scheduleRevision(d)}>+{d}d</button>
            ))}
          </div>
          <div style={{ marginTop: 12 }}>
            {topic.revisions.length === 0 && <div className="muted small">Nothing scheduled. A good default after finishing a topic: 1d → 3d → 7d → 14d → 30d → 90d.</div>}
            {[...topic.revisions].sort((a, b) => a.due.localeCompare(b.due)).map((r) => (
              <div key={r.id} className={`row-item ${r.done ? "done" : ""}`}>
                <button className="icon-btn" onClick={() => update((s) => {
                  const rev = s.topics[topicId].revisions.find((x) => x.id === r.id); rev.done = !rev.done;
                })}>{r.done ? <Check size={14} style={{ color: "#33C481" }} /> : <CalendarClock size={14} />}</button>
                <span>{fmtDate(r.due)} <span className="muted">· {r.interval}-day interval</span></span>
                <span style={{ flex: 1 }} />
                <button className="icon-btn" onClick={() => update((s) => {
                  s.topics[topicId].revisions = s.topics[topicId].revisions.filter((x) => x.id !== r.id);
                })}><Trash2 size={13} /></button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "interview" && (
        <div className="grid-2">
          <div className="card">
            <div className="card-title">Common interview questions</div>
            <textarea className="input" rows={10} value={topic.questions} placeholder={"- Explain the bias-variance tradeoff\n- When would you prefer…"} onChange={(e) => set({ questions: e.target.value })} />
          </div>
          <div className="card">
            <div className="card-title">Common mistakes &amp; gotchas</div>
            <textarea className="input" rows={10} value={topic.mistakes} placeholder={"- Forgetting to scale features before…"} onChange={(e) => set({ mistakes: e.target.value })} />
          </div>
        </div>
      )}

      {tab === "concepts" && !isLeaf && (
        <div className="card">
          <div className="card-title">Sub-concepts <span className="muted small">— parent progress is the average of these</span></div>
          {kids.map((k) => (
            <div key={k.id} className="row-item">
              <MasteryGlyph status={derived.children[k.id] ? "practicing" : k.status} size={16}
                onClick={!derived.children[k.id] ? () => update((s) => {
                  const t = s.topics[k.id]; t.status = cycleStatus(t.status);
                  t.completedAt = t.status === "mastered" ? dayKey() : null;
                }) : undefined} />
              <span className="clickable" onClick={() => openTopic(k.id)}>{k.title}</span>
              <span style={{ flex: 1 }} />
              <span className="muted tiny">{Math.round(derived.progressOf(k.id) * 100)}%</span>
            </div>
          ))}
          <QuickAdd onAdd={(title) => onAddChild(topicId, title)} placeholder="Quick-add a concept and press Enter…" />
        </div>
      )}

      <div className="row-gap" style={{ justifyContent: "flex-end" }}>
        <DeleteButton label={`Delete topic${kids.length ? " + subtopics" : ""}`} onDelete={() => {
          update((s) => {
            const toDelete = [topicId];
            for (let i = 0; i < toDelete.length; i++)
              Object.values(s.topics).forEach((t) => { if (t.parentId === toDelete[i]) toDelete.push(t.id); });
            toDelete.forEach((id) => delete s.topics[id]);
            if (toDelete.includes(s.focusTopicId)) s.focusTopicId = null;
          });
          goBack();
        }} />
      </div>
    </div>
  );
}

function DeleteButton({ label, onDelete }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <button className="btn danger ghost" onClick={() => (armed ? onDelete() : setArmed(true))}>
      <Trash2 size={14} /> {armed ? "Click again to confirm" : label}
    </button>
  );
}

function QuickAdd({ onAdd, placeholder }) {
  const [v, setV] = useState("");
  return (
    <input className="input" style={{ marginTop: 8 }} placeholder={placeholder} value={v}
      onChange={(e) => setV(e.target.value)}
      onKeyDown={(e) => { if (e.key === "Enter" && v.trim()) { onAdd(v.trim()); setV(""); } }} />
  );
}

/* --------------------- projects / tech / revisions -------------------- */

function ProjectsView({ state, update }) {
  const [editing, setEditing] = useState(null); // project id or "new"
  const blank = { name: "", description: "", difficulty: "Intermediate", stack: "", github: "", demo: "", status: "Planned", hours: 0, lessons: "", topics: "" };
  const [form, setForm] = useState(blank);
  const open = (p) => { setForm(p ? { ...p } : blank); setEditing(p ? p.id : "new"); };
  const save = () => {
    update((s) => {
      const id = editing === "new" ? uid() : editing;
      s.projects[id] = { ...(s.projects[id] || { id, createdAt: dayKey() }), ...form, id };
    });
    setEditing(null);
  };
  const projects = Object.values(state.projects);
  return (
    <div className="page">
      <div className="page-head">
        <h1>Projects</h1>
        <button className="btn" onClick={() => open(null)}><Plus size={14} /> New project</button>
      </div>
      {projects.length === 0 && <div className="card muted">No projects yet. Ship something small.</div>}
      <div className="proj-grid">
        {projects.map((p) => (
          <div key={p.id} className="card clickable" onClick={() => open(p)}>
            <div className="row-gap" style={{ justifyContent: "space-between" }}>
              <strong>{p.name}</strong>
              <span className={`chip status-${p.status.replace(" ", "-").toLowerCase()}`}>{p.status}</span>
            </div>
            <p className="muted small" style={{ margin: "6px 0" }}>{p.description || "No description"}</p>
            <div className="row-gap small muted" style={{ flexWrap: "wrap" }}>
              {p.stack && <span className="chip">{p.stack}</span>}
              <span>{p.hours || 0}h</span>
              {p.github && <a href={p.github} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="res-link"><LinkIcon size={11} /> repo</a>}
              {p.demo && <a href={p.demo} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="res-link"><ExternalLink size={11} /> demo</a>}
            </div>
          </div>
        ))}
      </div>
      {editing && (
        <Modal title={editing === "new" ? "New project" : "Edit project"} onClose={() => setEditing(null)} wide>
          <div className="meta-grid">
            <Field label="Name"><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            <Field label="Status">
              <select className="input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                {PROJECT_STATUSES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </Field>
            <Field label="Difficulty">
              <select className="input" value={form.difficulty} onChange={(e) => setForm({ ...form, difficulty: e.target.value })}>
                {DIFFICULTIES.map((d) => <option key={d}>{d}</option>)}
              </select>
            </Field>
            <Field label="Hours spent"><input className="input" type="number" min="0" value={form.hours} onChange={(e) => setForm({ ...form, hours: +e.target.value })} /></Field>
            <Field label="Tech stack"><input className="input" value={form.stack} onChange={(e) => setForm({ ...form, stack: e.target.value })} /></Field>
            <Field label="Related roadmap topics"><input className="input" value={form.topics} onChange={(e) => setForm({ ...form, topics: e.target.value })} /></Field>
            <Field label="GitHub link"><input className="input" value={form.github} onChange={(e) => setForm({ ...form, github: e.target.value })} /></Field>
            <Field label="Demo link"><input className="input" value={form.demo} onChange={(e) => setForm({ ...form, demo: e.target.value })} /></Field>
          </div>
          <Field label="Description"><textarea className="input" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
          <Field label="Lessons learned"><textarea className="input" rows={3} value={form.lessons} onChange={(e) => setForm({ ...form, lessons: e.target.value })} /></Field>
          <div className="row-gap" style={{ justifyContent: "space-between", marginTop: 8 }}>
            {editing !== "new" ? (
              <button className="btn danger ghost" onClick={() => { update((s) => delete s.projects[editing]); setEditing(null); }}>
                <Trash2 size={14} /> Delete
              </button>
            ) : <span />}
            <button className="btn" disabled={!form.name.trim()} onClick={save}><Check size={14} /> Save</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function TechView({ state, update }) {
  const [editing, setEditing] = useState(null);
  const blank = { name: "", category: "Framework", status: "not_started", priority: "Medium", link: "", released: "", notes: "" };
  const [form, setForm] = useState(blank);
  const cats = ["Framework", "Model", "Research", "Tool", "Library", "Course", "API"];
  const open = (t) => { setForm(t ? { ...t } : blank); setEditing(t ? t.id : "new"); };
  const save = () => {
    update((s) => {
      const id = editing === "new" ? uid() : editing;
      s.techs[id] = { ...(s.techs[id] || { id, createdAt: dayKey() }), ...form, id };
    });
    setEditing(null);
  };
  const prColor = { Low: "var(--muted)", Medium: "#5B8DEF", High: "#E8A33C", Critical: "#E85C5C" };
  const techs = Object.values(state.techs).sort((a, b) => TECH_PRIORITIES.indexOf(b.priority) - TECH_PRIORITIES.indexOf(a.priority));
  return (
    <div className="page">
      <div className="page-head">
        <h1>Emerging technologies</h1>
        <button className="btn" onClick={() => open(null)}><Plus size={14} /> Track something new</button>
      </div>
      <p className="muted small" style={{ marginTop: -6 }}>The field moves fast. Log new frameworks, models, papers, and tools here before they earn a spot on the roadmap.</p>
      {techs.length === 0 && <div className="card muted">Nothing tracked yet.</div>}
      {techs.map((t) => (
        <div key={t.id} className="card clickable" onClick={() => open(t)} style={{ padding: "12px 16px" }}>
          <div className="row-gap" style={{ flexWrap: "wrap" }}>
            <MasteryGlyph status={t.status} size={16} />
            <strong>{t.name}</strong>
            <span className="chip">{t.category}</span>
            <span className="chip" style={{ color: prColor[t.priority], borderColor: prColor[t.priority] }}>{t.priority}</span>
            {t.released && <span className="muted tiny">released {t.released}</span>}
            <span style={{ flex: 1 }} />
            {t.link && <a href={t.link} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="res-link"><BookOpen size={12} /> docs</a>}
          </div>
          {t.notes && <p className="muted small" style={{ margin: "6px 0 0 26px" }}>{t.notes}</p>}
        </div>
      ))}
      {editing && (
        <Modal title={editing === "new" ? "Track a technology" : form.name} onClose={() => setEditing(null)}>
          <div className="meta-grid">
            <Field label="Name"><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. DSPy, MCP, CrewAI…" /></Field>
            <Field label="Category">
              <select className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {cats.map((c) => <option key={c}>{c}</option>)}
              </select>
            </Field>
            <Field label="Learning status">
              <select className="input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                {STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
            </Field>
            <Field label="Priority">
              <select className="input" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                {TECH_PRIORITIES.map((p) => <option key={p}>{p}</option>)}
              </select>
            </Field>
            <Field label="Documentation link"><input className="input" value={form.link} onChange={(e) => setForm({ ...form, link: e.target.value })} /></Field>
            <Field label="Release date"><input className="input" value={form.released} onChange={(e) => setForm({ ...form, released: e.target.value })} placeholder="e.g. 2025-11" /></Field>
          </div>
          <Field label="Notes"><textarea className="input" rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
          <div className="row-gap" style={{ justifyContent: "space-between", marginTop: 8 }}>
            {editing !== "new" ? (
              <button className="btn danger ghost" onClick={() => { update((s) => delete s.techs[editing]); setEditing(null); }}><Trash2 size={14} /> Delete</button>
            ) : <span />}
            <button className="btn" disabled={!form.name.trim()} onClick={save}><Check size={14} /> Save</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function RevisionsView({ state, derived, update, openTopic }) {
  const today = dayKey();
  const upcoming = [];
  Object.values(state.topics).forEach((t) => (t.revisions || []).forEach((r) => {
    if (!r.done && r.due > today) upcoming.push({ ...r, topic: t });
  }));
  upcoming.sort((a, b) => a.due.localeCompare(b.due));
  const markDone = (topicIdX, revId) => update((s) => {
    s.topics[topicIdX].revisions.find((r) => r.id === revId).done = true;
  });
  return (
    <div className="page">
      <div className="page-head"><h1>Revisions</h1></div>
      <div className="card">
        <div className="card-title">Due today {derived.dueRevisions.length > 0 && <span className="chip" style={{ marginLeft: 6 }}>{derived.dueRevisions.length}</span>}</div>
        {derived.dueRevisions.length === 0 && <div className="muted small">All clear — nothing due. Schedule intervals from any topic's Revision tab.</div>}
        {derived.dueRevisions.map((r) => (
          <div key={r.id} className="row-item">
            <button className="btn ghost" onClick={() => markDone(r.topic.id, r.id)}><Check size={14} /> Done</button>
            <span className="clickable" onClick={() => openTopic(r.topic.id)}><strong>{r.topic.title}</strong></span>
            <span className="muted small">due {fmtDate(r.due)}{r.due < today ? " · overdue" : ""}</span>
          </div>
        ))}
      </div>
      <div className="card">
        <div className="card-title">Upcoming</div>
        {upcoming.length === 0 && <div className="muted small">Nothing scheduled ahead.</div>}
        {upcoming.slice(0, 20).map((r) => (
          <div key={r.id} className="row-item">
            <CalendarClock size={14} className="muted" />
            <span className="clickable" onClick={() => openTopic(r.topic.id)}>{r.topic.title}</span>
            <span style={{ flex: 1 }} />
            <span className="muted small">{fmtDate(r.due)} · {r.interval}d</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ----------------------------- analytics ----------------------------- */

function AnalyticsView({ state, derived }) {
  const mastery = useMemo(() => STATUSES.map((s) => ({
    name: s.label, value: derived.leaves.filter((t) => t.status === s.id).length,
  })).filter((d) => d.value > 0), [derived]);
  const PIE_COLORS = { "Not started": "#59627A", Learning: "#5B8DEF", Practicing: "#9B7CFF", "Nearly mastered": "#E8A33C", Mastered: "#33C481" };

  const byCategory = useMemo(() => (derived.children["__root__"] || []).map((t) => ({
    name: t.title.length > 14 ? t.title.slice(0, 13) + "…" : t.title,
    pct: Math.round(derived.progressOf(t.id) * 100),
  })), [derived]);

  const topTime = useMemo(() => Object.values(state.topics)
    .filter((t) => t.timeSpent > 0).sort((a, b) => b.timeSpent - a.timeSpent).slice(0, 10)
    .map((t) => ({ name: t.title.length > 16 ? t.title.slice(0, 15) + "…" : t.title, hours: +(t.timeSpent / 60).toFixed(1) })), [state.topics]);

  const weeklyHours = useMemo(() => {
    const out = [];
    for (let w = 7; w >= 0; w--) {
      const end = addDays(new Date(), -w * 7);
      let min = 0;
      for (let d = 0; d < 7; d++) min += state.sessions[dayKey(addDays(end, -d))] || 0;
      out.push({ week: end.toLocaleDateString(undefined, { month: "short", day: "numeric" }), hours: +(min / 60).toFixed(1) });
    }
    return out;
  }, [state.sessions]);

  const tooltipStyle = { background: "var(--panel)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 };

  return (
    <div className="page">
      <div className="page-head"><h1>Analytics</h1></div>
      <div className="grid-2">
        <div className="card">
          <div className="card-title">Hours studied — last 8 weeks</div>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={weeklyHours} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
              <CartesianGrid stroke="var(--grid)" vertical={false} />
              <XAxis dataKey="week" tick={{ fill: "var(--muted)", fontSize: 10 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: "var(--muted)", fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={tooltipStyle} />
              <Bar dataKey="hours" fill="var(--accent)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="card">
          <div className="card-title">Mastery distribution</div>
          <ResponsiveContainer width="100%" height={200}>
            <PieChart>
              <Pie data={mastery} dataKey="value" nameKey="name" innerRadius={45} outerRadius={70} paddingAngle={2}>
                {mastery.map((d) => <Cell key={d.name} fill={PIE_COLORS[d.name]} stroke="none" />)}
              </Pie>
              <Tooltip contentStyle={tooltipStyle} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>
      <div className="card">
        <div className="card-title">Progress by category</div>
        <ResponsiveContainer width="100%" height={Math.max(220, byCategory.length * 24)}>
          <BarChart data={byCategory} layout="vertical" margin={{ top: 0, right: 24, left: 30, bottom: 0 }}>
            <CartesianGrid stroke="var(--grid)" horizontal={false} />
            <XAxis type="number" domain={[0, 100]} tick={{ fill: "var(--muted)", fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis type="category" dataKey="name" width={110} tick={{ fill: "var(--muted)", fontSize: 11 }} axisLine={false} tickLine={false} />
            <Tooltip contentStyle={tooltipStyle} formatter={(v) => [`${v}%`, "progress"]} />
            <Bar dataKey="pct" fill="#9B7CFF" radius={[0, 4, 4, 0]} barSize={12} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      {topTime.length > 0 && (
        <div className="card">
          <div className="card-title">Time spent per topic — top 10</div>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={topTime} margin={{ top: 4, right: 4, left: -24, bottom: 24 }}>
              <CartesianGrid stroke="var(--grid)" vertical={false} />
              <XAxis dataKey="name" tick={{ fill: "var(--muted)", fontSize: 10 }} angle={-25} textAnchor="end" axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: "var(--muted)", fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={tooltipStyle} />
              <Bar dataKey="hours" fill="#5B8DEF" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

/* --------------------------- search overlay -------------------------- */

function SearchOverlay({ state, onClose, openTopic, setView }) {
  const [q, setQ] = useState("");
  const inputRef = useRef(null);
  useEffect(() => { inputRef.current?.focus(); }, []);
  const results = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return [];
    const out = [];
    Object.values(state.topics).forEach((t) => {
      const inTitle = t.title.toLowerCase().includes(needle);
      const inNotes = (t.notes || "").toLowerCase().includes(needle);
      const inRes = t.resources.some((r) => r.title.toLowerCase().includes(needle));
      if (inTitle || inNotes || inRes)
        out.push({ kind: "Topic", label: t.title, hint: inNotes ? "in notes" : inRes ? "in resources" : "", act: () => { openTopic(t.id); onClose(); } });
    });
    Object.values(state.techs).forEach((t) => {
      if (t.name.toLowerCase().includes(needle) || (t.notes || "").toLowerCase().includes(needle))
        out.push({ kind: "Tech", label: t.name, hint: t.category, act: () => { setView("tech"); onClose(); } });
    });
    Object.values(state.projects).forEach((p) => {
      if (p.name.toLowerCase().includes(needle) || (p.description || "").toLowerCase().includes(needle))
        out.push({ kind: "Project", label: p.name, hint: p.status, act: () => { setView("projects"); onClose(); } });
    });
    return out.slice(0, 12);
  }, [q, state]);
  return (
    <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal search-modal">
        <div className="search-box">
          <Search size={16} className="muted" />
          <input ref={inputRef} className="search-input" placeholder="Search topics, notes, tech, projects…"
            value={q} onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Escape") onClose(); if (e.key === "Enter" && results[0]) results[0].act(); }} />
          <kbd>esc</kbd>
        </div>
        <div className="search-results">
          {q && results.length === 0 && <div className="muted small" style={{ padding: 12 }}>No matches for "{q}".</div>}
          {results.map((r, i) => (
            <div key={i} className="search-result" onClick={r.act}>
              <span className="chip">{r.kind}</span>
              <span>{r.label}</span>
              {r.hint && <span className="muted tiny" style={{ marginLeft: "auto" }}>{r.hint}</span>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* --------------------------- add topic modal ------------------------- */

function AddTopicModal({ state, derived, onClose, update, defaultParent }) {
  const [form, setForm] = useState({ title: "", parentId: defaultParent || "", difficulty: "Intermediate", estHours: 4, tags: "" });
  // flat list with depth for the parent selector
  const options = useMemo(() => {
    const out = [];
    const walk = (pid, depth) => (derived.children[pid] || []).forEach((t) => {
      out.push({ id: t.id, label: `${"\u2003".repeat(depth)}${t.title}` });
      walk(t.id, depth + 1);
    });
    walk("__root__", 0);
    return out;
  }, [derived]);
  const save = () => {
    update((s) => {
      const id = uid();
      const siblings = Object.values(s.topics).filter((t) => (t.parentId || "") === form.parentId);
      s.topics[id] = {
        id, parentId: form.parentId || null, title: form.title.trim(),
        order: Math.max(0, ...siblings.map((t) => t.order + 1), Object.keys(s.topics).length),
        status: "not_started", difficulty: form.difficulty, estHours: +form.estHours || null,
        timeSpent: 0, tags: form.tags.split(",").map((x) => x.trim()).filter(Boolean),
        description: "", objectives: "", prereqs: "", notes: "", questions: "", mistakes: "",
        resources: [], revisions: [], createdAt: dayKey(), completedAt: null,
      };
    });
    onClose();
  };
  return (
    <Modal title="Add topic" onClose={onClose}>
      <Field label="Title"><input className="input" autoFocus value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter" && form.title.trim()) save(); }} /></Field>
      <Field label="Parent topic (leave empty for a new top-level branch)">
        <select className="input" value={form.parentId} onChange={(e) => setForm({ ...form, parentId: e.target.value })}>
          <option value="">— Top level —</option>
          {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
        </select>
      </Field>
      <div className="meta-grid">
        <Field label="Difficulty">
          <select className="input" value={form.difficulty} onChange={(e) => setForm({ ...form, difficulty: e.target.value })}>
            {DIFFICULTIES.map((d) => <option key={d}>{d}</option>)}
          </select>
        </Field>
        <Field label="Estimated hours"><input className="input" type="number" min="0" value={form.estHours} onChange={(e) => setForm({ ...form, estHours: e.target.value })} /></Field>
      </div>
      <Field label="Tags (comma separated)"><input className="input" value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} placeholder="math, interview, core" /></Field>
      <div className="row-gap" style={{ justifyContent: "flex-end", marginTop: 8 }}>
        <button className="btn" disabled={!form.title.trim()} onClick={save}><Plus size={14} /> Add to roadmap</button>
      </div>
    </Modal>
  );
}

/* ------------------------------ pomodoro ----------------------------- */

function Pomodoro({ update, onClose }) {
  const WORK = 25 * 60;
  const [left, setLeft] = useState(WORK);
  const [running, setRunning] = useState(false);
  const doneRef = useRef(false);
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setLeft((l) => Math.max(0, l - 1)), 1000);
    return () => clearInterval(t);
  }, [running]);
  useEffect(() => {
    if (left === 0 && !doneRef.current) {
      doneRef.current = true;
      setRunning(false);
      update((s) => { s.sessions[dayKey()] = (s.sessions[dayKey()] || 0) + 25; });
    }
  }, [left, update]);
  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");
  return (
    <div className="pomodoro card">
      <div className="row-gap" style={{ justifyContent: "space-between" }}>
        <span className="small muted">Pomodoro</span>
        <button className="icon-btn" onClick={onClose}><X size={13} /></button>
      </div>
      <div className="pomo-time">{mm}:{ss}</div>
      {left === 0 && <div className="small" style={{ color: "#33C481", textAlign: "center" }}>Session logged: +25 min ✓</div>}
      <div className="row-gap" style={{ justifyContent: "center" }}>
        <button className="btn ghost" onClick={() => setRunning(!running)}>{running ? <Pause size={14} /> : <Play size={14} />}</button>
        <button className="btn ghost" onClick={() => { setLeft(WORK); setRunning(false); doneRef.current = false; }}><RotateCcw size={14} /></button>
      </div>
    </div>
  );
}

/* ------------------------------ app shell ---------------------------- */

const NAV = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "roadmap", label: "Roadmap", icon: GitBranch },
  { id: "revisions", label: "Revisions", icon: CalendarClock },
  { id: "projects", label: "Projects", icon: FolderKanban },
  { id: "tech", label: "Emerging tech", icon: Rocket },
  { id: "analytics", label: "Analytics", icon: BarChart3 },
];

export default function App() {
  const [state, setState] = useState(null);
  const [view, setView] = useState("dashboard");
  const [topicId, setTopicId] = useState(null);
  const [showSearch, setShowSearch] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [showPomo, setShowPomo] = useState(false);
  const [saveState, setSaveState] = useState("saved");
  const saveTimer = useRef(null);
  const fileRef = useRef(null);

  useEffect(() => { hydrate().then(setState); }, []);

  // update() takes a mutator fn, applies it to a structural clone, stamps
  // lastUpdated, and schedules a debounced persist. Swap persist() for a
  // Firebase/Supabase writer later without touching any component.
  const update = useCallback((fn) => {
    setState((prev) => {
      const next = JSON.parse(JSON.stringify(prev));
      fn(next);
      next.lastUpdated = Date.now();
      setSaveState("saving");
      clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => persist(next).then(() => setSaveState("saved")), 600);
      return next;
    });
  }, []);

  const derived = useDerived(state);

  const openTopic = useCallback((id) => { setTopicId(id); setView("topic"); }, []);
  const addChildConcept = (parentId, title) => update((s) => {
    const id = uid();
    const siblings = Object.values(s.topics).filter((t) => t.parentId === parentId);
    s.topics[id] = {
      id, parentId, title, order: Math.max(0, ...siblings.map((t) => t.order + 1)),
      status: "not_started", difficulty: "Intermediate", estHours: 1, timeSpent: 0, tags: [],
      description: "", objectives: "", prereqs: "", notes: "", questions: "", mistakes: "",
      resources: [], revisions: [], createdAt: dayKey(), completedAt: null,
    };
  });

  // keyboard shortcuts: ⌘K search, N add topic, T theme
  useEffect(() => {
    const h = (e) => {
      const typing = ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName);
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setShowSearch((v) => !v); }
      else if (!typing && !e.metaKey && !e.ctrlKey) {
        if (e.key === "n") setShowAdd(true);
        if (e.key === "t") update((s) => { s.settings.theme = s.settings.theme === "dark" ? "light" : "dark"; });
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [update]);

  if (!state || !derived) return <div className="boot">Loading your roadmap…</div>;

  const theme = state.settings.theme;

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `ml-learning-os-backup-${dayKey()}.json`;
    a.click();
  };
  const exportCsv = () => {
    const rows = [["Title", "Parent", "Status", "Difficulty", "Est. hours", "Minutes logged", "Completed", "Tags"]];
    Object.values(state.topics).forEach((t) => rows.push([
      t.title, t.parentId ? state.topics[t.parentId]?.title || "" : "",
      STATUS_BY_ID[t.status].label, t.difficulty || "", t.estHours ?? "", t.timeSpent,
      t.completedAt || "", t.tags.join("; "),
    ]));
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = `ml-progress-${dayKey()}.csv`;
    a.click();
  };
  const importJson = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        if (!data.topics) throw new Error("Not a valid backup");
        setState(data);
        persist(data);
      } catch (err) {
        setSaveState("import-failed");
        setTimeout(() => setSaveState("saved"), 4000);
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  return (
    <div className="app" data-theme={theme}>
      <StyleSheet />
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark"><Zap size={15} /></div>
          <div>
            <div className="brand-name">ML Learning OS</div>
            <div className="brand-sub">Lv {derived.level} · {derived.xp} XP</div>
          </div>
        </div>
        <nav>
          {NAV.map((n) => (
            <button key={n.id} className={`nav-item ${view === n.id || (view === "topic" && n.id === "roadmap") ? "active" : ""}`}
              onClick={() => { setView(n.id); setTopicId(null); }}>
              <n.icon size={15} /> {n.label}
              {n.id === "revisions" && derived.dueRevisions.length > 0 && <span className="nav-badge">{derived.dueRevisions.length}</span>}
            </button>
          ))}
        </nav>
        <div className="sidebar-foot">
          <button className="nav-item" onClick={() => setShowPomo((v) => !v)}><Timer size={15} /> Pomodoro</button>
          <button className="nav-item" onClick={exportJson}><Download size={15} /> Backup JSON</button>
          <button className="nav-item" onClick={exportCsv}><Download size={15} /> Export CSV</button>
          <button className="nav-item" onClick={() => fileRef.current?.click()}><Upload size={15} /> Import backup</button>
          <input ref={fileRef} type="file" accept=".json" style={{ display: "none" }} onChange={importJson} />
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <button className="searchbar" onClick={() => setShowSearch(true)}>
            <Search size={14} /> <span>Search everything…</span> <kbd>⌘K</kbd>
          </button>
          <div className="row-gap">
            <span className="muted tiny" style={saveState === "import-failed" ? { color: "#E85C5C" } : undefined}>
              {saveState === "saving" ? "Saving…" : saveState === "import-failed" ? "Import failed — not a valid backup" : "Saved"}
            </span>
            <span className="streak-pill"><Flame size={13} /> {derived.streak}</span>
            <button className="icon-btn" title="Toggle theme (T)" onClick={() => update((s) => { s.settings.theme = theme === "dark" ? "light" : "dark"; })}>
              {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
            </button>
            <button className="btn" onClick={() => setShowAdd(true)}><Plus size={14} /> Add topic</button>
          </div>
        </header>

        {view === "dashboard" && <Dashboard state={state} derived={derived} update={update} openTopic={openTopic} />}
        {view === "roadmap" && <RoadmapView state={state} derived={derived} update={update} openTopic={openTopic} onAdd={() => setShowAdd(true)} />}
        {view === "topic" && <TopicDetail topicId={topicId} state={state} derived={derived} update={update} openTopic={openTopic} goBack={() => setView("roadmap")} onAddChild={addChildConcept} />}
        {view === "projects" && <ProjectsView state={state} update={update} />}
        {view === "tech" && <TechView state={state} update={update} />}
        {view === "revisions" && <RevisionsView state={state} derived={derived} update={update} openTopic={openTopic} />}
        {view === "analytics" && <AnalyticsView state={state} derived={derived} />}
      </main>

      {showSearch && <SearchOverlay state={state} onClose={() => setShowSearch(false)} openTopic={openTopic} setView={setView} />}
      {showAdd && <AddTopicModal state={state} derived={derived} update={update} onClose={() => setShowAdd(false)} defaultParent={view === "topic" ? topicId : ""} />}
      {showPomo && <Pomodoro update={update} onClose={() => setShowPomo(false)} />}
    </div>
  );
}

/* ------------------------------- styles ------------------------------ */

function StyleSheet() {
  return <style>{`
  .app { --font: 'Inter', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif;
         --mono: ui-monospace, 'SF Mono', 'Cascadia Code', Menlo, monospace; }
  .app[data-theme="dark"] {
    --bg: #0C0F16; --bg2: #10141E; --panel: #151A26; --surface: rgba(255,255,255,.035);
    --border: rgba(255,255,255,.08); --text: #E7EAF2; --muted: #8B94A8;
    --accent: #8B7CFF; --accent-soft: rgba(139,124,255,.14);
    --grid: rgba(255,255,255,.05); --ring-track: rgba(255,255,255,.12);
    --glass: rgba(21,26,38,.72);
  }
  .app[data-theme="light"] {
    --bg: #F4F5F9; --bg2: #FFFFFF; --panel: #FFFFFF; --surface: rgba(15,20,40,.03);
    --border: rgba(15,20,40,.1); --text: #1A1F2E; --muted: #6B7284;
    --accent: #6A5AE0; --accent-soft: rgba(106,90,224,.1);
    --grid: rgba(15,20,40,.06); --ring-track: rgba(15,20,40,.12);
    --glass: rgba(255,255,255,.8);
  }
  .app { display: flex; min-height: 100vh; background: var(--bg); color: var(--text);
         font-family: var(--font); font-size: 14px; line-height: 1.5;
         background-image: radial-gradient(1000px 500px at 80% -10%, var(--accent-soft), transparent 60%); }
  .app *, .app *::before, .app *::after { box-sizing: border-box; }
  .boot { display:flex; align-items:center; justify-content:center; min-height:100vh; color:#8B94A8;
          font-family: ui-sans-serif, system-ui; background:#0C0F16; }
  @media (prefers-reduced-motion: reduce) { .app * { transition: none !important; animation: none !important; } }

  /* sidebar */
  .sidebar { width: 212px; flex-shrink: 0; padding: 16px 10px; display: flex; flex-direction: column; gap: 14px;
             border-right: 1px solid var(--border); background: var(--glass); backdrop-filter: blur(14px);
             position: sticky; top: 0; height: 100vh; overflow-y: auto; }
  .brand { display: flex; gap: 10px; align-items: center; padding: 4px 8px; }
  .brand-mark { width: 30px; height: 30px; border-radius: 9px; display: flex; align-items: center; justify-content: center;
                background: linear-gradient(135deg, var(--accent), #5B8DEF); color: white; }
  .brand-name { font-weight: 650; font-size: 13.5px; letter-spacing: -.01em; }
  .brand-sub { font-size: 11px; color: var(--muted); }
  nav { display: flex; flex-direction: column; gap: 2px; }
  .nav-item { position: relative; display: flex; align-items: center; gap: 9px; width: 100%; padding: 8px 10px; border: 0; border-radius: 8px;
              background: transparent; color: var(--muted); font: inherit; font-size: 13px; cursor: pointer; text-align: left;
              transition: background .15s, color .15s; }
  .nav-item:hover { background: var(--surface); color: var(--text); }
  .nav-item.active { background: var(--accent-soft); color: var(--text); font-weight: 550; }
  .nav-badge { margin-left: auto; background: var(--accent); color: white; border-radius: 99px; font-size: 10.5px;
               padding: 1px 7px; font-weight: 600; }
  .sidebar-foot { margin-top: auto; display: flex; flex-direction: column; gap: 2px; border-top: 1px solid var(--border); padding-top: 10px; }

  /* topbar + main */
  .main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .topbar { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 12px 22px;
            position: sticky; top: 0; z-index: 20; background: var(--glass); backdrop-filter: blur(14px);
            border-bottom: 1px solid var(--border); }
  .searchbar { display: flex; align-items: center; gap: 8px; padding: 7px 12px; border-radius: 9px; min-width: 220px;
               border: 1px solid var(--border); background: var(--surface); color: var(--muted); font: inherit;
               font-size: 13px; cursor: pointer; }
  .searchbar:hover { border-color: var(--accent); }
  kbd { font-family: var(--mono); font-size: 10.5px; background: var(--surface); border: 1px solid var(--border);
        border-radius: 5px; padding: 1px 5px; color: var(--muted); margin-left: auto; }

  /* pages + cards */
  .page { padding: 20px 22px 60px; display: flex; flex-direction: column; gap: 14px; max-width: 1080px; width: 100%; margin: 0 auto;
          animation: pageIn .25s ease; }
  @keyframes pageIn { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }
  .page-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
  .page-head h1 { margin: 0; font-size: 20px; font-weight: 650; letter-spacing: -.02em; }
  .card { background: var(--panel); border: 1px solid var(--border); border-radius: 14px; padding: 16px;
          box-shadow: 0 1px 2px rgba(0,0,0,.06); }
  .card-title { font-size: 13px; font-weight: 600; color: var(--muted); margin-bottom: 10px; text-transform: uppercase;
                letter-spacing: .04em; font-size: 11.5px; }
  .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
  .stat-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
  .stat-card { display: flex; gap: 12px; align-items: center; padding: 14px; }
  .stat-icon { width: 32px; height: 32px; border-radius: 9px; background: var(--accent-soft); color: var(--accent);
               display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
  .stat-value { font-size: 19px; font-weight: 650; letter-spacing: -.02em; line-height: 1.15; }
  .stat-label { font-size: 11.5px; color: var(--muted); }
  .stat-sub { opacity: .85; }
  .proj-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }

  /* controls */
  .btn { display: inline-flex; align-items: center; gap: 6px; padding: 7px 13px; border-radius: 9px; border: 1px solid var(--accent);
         background: var(--accent); color: white; font: inherit; font-size: 13px; font-weight: 550; cursor: pointer;
         transition: filter .15s, transform .1s; }
  .btn:hover { filter: brightness(1.08); }
  .btn:active { transform: scale(.98); }
  .btn:disabled { opacity: .45; cursor: default; }
  .btn.ghost { background: transparent; color: var(--text); border-color: var(--border); font-weight: 500; }
  .btn.ghost:hover { border-color: var(--accent); }
  .btn.ghost.active { border-color: #E8A33C; color: #E8A33C; }
  .btn.danger { color: #E85C5C; }
  .btn.danger:hover { border-color: #E85C5C; }
  .icon-btn { display: inline-flex; padding: 6px; border-radius: 7px; border: 0; background: transparent; color: var(--muted);
              cursor: pointer; }
  .icon-btn:hover { background: var(--surface); color: var(--text); }
  .input { width: 100%; padding: 8px 10px; border-radius: 9px; border: 1px solid var(--border); background: var(--surface);
           color: var(--text); font: inherit; font-size: 13px; outline: none; transition: border-color .15s; }
  .input:focus { border-color: var(--accent); }
  .input.mono { font-family: var(--mono); font-size: 12.5px; line-height: 1.6; }
  textarea.input { resize: vertical; }
  select.input { appearance: auto; }
  .tiny-select { width: auto; padding: 4px 6px; font-size: 12px; }
  .title-input { font-size: 17px; font-weight: 650; background: transparent; border-color: transparent; padding: 4px 8px; }
  .title-input:hover { border-color: var(--border); }
  .field { display: flex; flex-direction: column; gap: 4px; margin-bottom: 10px; }
  .field-label { font-size: 11.5px; color: var(--muted); font-weight: 550; }
  .meta-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 0 14px; margin-top: 12px; }
  .chip { font-size: 11px; padding: 2px 8px; border-radius: 99px; border: 1px solid var(--border); color: var(--muted);
          background: var(--surface); white-space: nowrap; }
  .chip.status-shipped { color: #33C481; border-color: #33C481; }
  .chip.status-in-progress { color: #5B8DEF; border-color: #5B8DEF; }
  .row-gap { display: flex; align-items: center; gap: 8px; }
  .row-item { display: flex; align-items: center; gap: 9px; padding: 7px 8px; border-radius: 8px; font-size: 13px; }
  .row-item:hover { background: var(--surface); }
  .row-item.done { opacity: .5; text-decoration: line-through; }
  .clickable { cursor: pointer; }
  .clickable:hover { color: var(--accent); }
  .muted { color: var(--muted); } .small { font-size: 12.5px; } .tiny { font-size: 11px; }
  .crumb { cursor: pointer; } .crumb:hover { color: var(--accent); }
  .res-link { color: var(--accent); text-decoration: none; display: inline-flex; align-items: center; gap: 4px; }
  .res-link:hover { text-decoration: underline; }

  /* progress + tree */
  .pbar { background: var(--ring-track); border-radius: 99px; overflow: hidden; width: 100%; }
  .pbar-fill { height: 100%; border-radius: 99px; background: linear-gradient(90deg, #5B8DEF, var(--accent), #33C481);
               transition: width .4s ease; }
  .tree-row { display: flex; align-items: center; gap: 7px; padding: 5px 6px; border-radius: 8px; }
  .tree-row:hover { background: var(--surface); }
  .tree-root { margin-top: 6px; }
  .twisty { border: 0; background: transparent; color: var(--muted); padding: 2px; cursor: pointer; display: flex; }
  .tree-title { cursor: pointer; flex-shrink: 0; }
  .tree-title:hover { color: var(--accent); }
  .tree-title-root { font-weight: 600; font-size: 14.5px; }
  .tree-prog { width: 110px; margin-left: auto; }
  .tree-node { border-left: 1px solid transparent; }
  .tree-node .tree-node { border-left-color: var(--border); padding-left: 4px; }

  /* status picker + tabs */
  .status-row { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 14px; }
  .status-btn { display: inline-flex; align-items: center; gap: 6px; font: inherit; font-size: 12.5px; padding: 6px 11px;
                border-radius: 99px; border: 1px solid var(--border); background: var(--surface); color: var(--muted); cursor: pointer; }
  .status-btn:hover { color: var(--text); }
  .status-btn.active { border-color: var(--accent); color: var(--text); background: var(--accent-soft); font-weight: 550; }
  .tabs { display: flex; gap: 4px; border-bottom: 1px solid var(--border); padding-bottom: 0; flex-wrap: wrap; }
  .tab { font: inherit; font-size: 13px; padding: 8px 13px; background: transparent; border: 0; border-bottom: 2px solid transparent;
         color: var(--muted); cursor: pointer; margin-bottom: -1px; }
  .tab:hover { color: var(--text); }
  .tab.active { color: var(--text); border-bottom-color: var(--accent); font-weight: 550; }

  /* heatmap */
  .heatmap { display: flex; gap: 3px; overflow-x: auto; padding-bottom: 4px; }
  .heat-col { display: flex; flex-direction: column; gap: 3px; }
  .heat-cell { width: 11px; height: 11px; border-radius: 3px; background: var(--surface); border: 1px solid var(--border); }
  .heat-cell.empty { visibility: hidden; }
  .heat-cell.h1 { background: rgba(139,124,255,.28); border-color: transparent; }
  .heat-cell.h2 { background: rgba(139,124,255,.5); border-color: transparent; }
  .heat-cell.h3 { background: rgba(139,124,255,.75); border-color: transparent; }
  .heat-cell.h4 { background: var(--accent); border-color: transparent; }

  /* badges + streak */
  .badge-row { display: flex; gap: 8px; flex-wrap: wrap; }
  .badge { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; padding: 5px 11px; border-radius: 99px;
           border: 1px dashed var(--border); color: var(--muted); opacity: .6; }
  .badge.earned { border-style: solid; border-color: #E8A33C; color: #E8A33C; opacity: 1; background: rgba(232,163,60,.08); }
  .streak-pill { display: inline-flex; align-items: center; gap: 4px; font-size: 12px; font-weight: 600; color: #E8A33C;
                 background: rgba(232,163,60,.1); border: 1px solid rgba(232,163,60,.3); border-radius: 99px; padding: 3px 10px; }

  /* modals + search */
  .modal-backdrop { position: fixed; inset: 0; background: rgba(5,8,15,.55); backdrop-filter: blur(3px); z-index: 50;
                    display: flex; align-items: flex-start; justify-content: center; padding: 8vh 16px; animation: fadeIn .15s ease; }
  @keyframes fadeIn { from { opacity: 0; } }
  .modal { background: var(--panel); border: 1px solid var(--border); border-radius: 16px; width: 100%; max-width: 480px;
           max-height: 82vh; overflow-y: auto; box-shadow: 0 18px 50px rgba(0,0,0,.4); animation: pop .18s ease;
           color: var(--text); font-family: var(--font); font-size: 14px; }
  .modal-wide { max-width: 640px; }
  @keyframes pop { from { opacity: 0; transform: translateY(8px) scale(.985); } }
  .modal-head { display: flex; align-items: center; justify-content: space-between; padding: 14px 18px 0; }
  .modal-head h3 { margin: 0; font-size: 15px; font-weight: 650; }
  .modal-body { padding: 12px 18px 18px; }
  .search-modal { max-width: 540px; padding: 0; }
  .search-box { display: flex; align-items: center; gap: 10px; padding: 13px 16px; border-bottom: 1px solid var(--border); }
  .search-input { flex: 1; border: 0; background: transparent; color: var(--text); font: inherit; font-size: 14px; outline: none; }
  .search-results { max-height: 50vh; overflow-y: auto; padding: 6px; }
  .search-result { display: flex; align-items: center; gap: 10px; padding: 9px 11px; border-radius: 9px; cursor: pointer; font-size: 13px; }
  .search-result:hover { background: var(--accent-soft); }

  /* markdown */
  .md { font-size: 13.5px; }
  .md h2, .md h3, .md h4 { margin: 12px 0 4px; letter-spacing: -.01em; }
  .md p { margin: 4px 0; } .md .md-gap { height: 6px; }
  .md ul { margin: 4px 0; padding-left: 20px; }
  .md code { font-family: var(--mono); font-size: 12px; background: var(--surface); border: 1px solid var(--border);
             border-radius: 5px; padding: 1px 5px; }
  .md pre { background: var(--bg); border: 1px solid var(--border); border-radius: 10px; padding: 12px; overflow-x: auto; }
  .md pre code { border: 0; background: transparent; padding: 0; }
  .md a { color: var(--accent); }
  .md .md-check { list-style: none; margin-left: -18px; }

  /* pomodoro */
  .pomodoro { position: fixed; bottom: 20px; right: 20px; width: 190px; z-index: 40; box-shadow: 0 12px 34px rgba(0,0,0,.35); }
  .pomo-time { font-family: var(--mono); font-size: 34px; font-weight: 600; text-align: center; letter-spacing: .02em;
               margin: 6px 0; font-variant-numeric: tabular-nums; }

  /* responsive */
  @media (max-width: 900px) {
    .stat-grid { grid-template-columns: 1fr 1fr; }
    .grid-2, .proj-grid { grid-template-columns: 1fr; }
    .sidebar { width: 60px; padding: 12px 6px; }
    .sidebar .brand-name, .sidebar .brand-sub, .sidebar .nav-item span { display: none; }
    .nav-item { justify-content: center; font-size: 0; gap: 0; }
    .nav-item svg { width: 17px; height: 17px; }
    .nav-badge { position: absolute; transform: translate(12px, -10px); }
    .brand { justify-content: center; padding: 0; }
    .brand > div:last-child { display: none; }
    .searchbar { min-width: 0; flex: 1; }
    .searchbar span, .searchbar kbd { display: none; }
    .tree-prog { width: 60px; }
  }
  `}</style>;
}
