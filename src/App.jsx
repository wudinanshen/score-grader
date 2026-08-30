import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Check,
  Eye,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  UploadCloud,
} from "lucide-react";

const DEFAULT_CONFIG = {
  thresholds: { A: 90, B: 75, C: 60 },
  qrUrl: null,
  updatedAt: null,
};

const SUBJECTS = [
  { key: "chinese", label: "语文" },
  { key: "math", label: "数学" },
  { key: "english", label: "英语" },
];

const DEV_CONFIG_KEY = "score-grader-dev-config";

function readDevConfig() {
  if (!import.meta.env.DEV) return DEFAULT_CONFIG;
  try {
    return { ...DEFAULT_CONFIG, ...JSON.parse(localStorage.getItem(DEV_CONFIG_KEY) || "{}") };
  } catch {
    return DEFAULT_CONFIG;
  }
}

async function getPublicConfig() {
  if (import.meta.env.DEV) return readDevConfig();
  const response = await fetch("/api/config", { headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error("评分规则加载失败");
  return response.json();
}

async function adminRequest(path, passcode, options = {}) {
  if (import.meta.env.DEV) {
    if (!passcode.trim()) throw new Error("请输入管理口令");
    if (path === "/api/admin/config" && (!options.method || options.method === "GET")) {
      return readDevConfig();
    }
    if (path === "/api/admin/config" && options.method === "PUT") {
      const next = { ...readDevConfig(), ...JSON.parse(options.body), updatedAt: new Date().toISOString() };
      localStorage.setItem(DEV_CONFIG_KEY, JSON.stringify(next));
      return next;
    }
    if (path === "/api/admin/qr" && options.method === "POST") {
      const file = options.body;
      const qrUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error("二维码读取失败"));
        reader.readAsDataURL(file);
      });
      const next = { ...readDevConfig(), qrUrl, updatedAt: new Date().toISOString() };
      localStorage.setItem(DEV_CONFIG_KEY, JSON.stringify(next));
      return next;
    }
    if (path === "/api/admin/qr" && options.method === "DELETE") {
      const next = { ...readDevConfig(), qrUrl: null, updatedAt: new Date().toISOString() };
      localStorage.setItem(DEV_CONFIG_KEY, JSON.stringify(next));
      return next;
    }
  }

  const response = await fetch(path, {
    ...options,
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${passcode}`,
      ...options.headers,
    },
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || "操作失败，请稍后重试");
  return payload;
}

function gradeFor(score, thresholds) {
  if (score >= thresholds.A) return "A";
  if (score >= thresholds.B) return "B";
  if (score >= thresholds.C) return "C";
  return "D";
}

function Header({ qrUrl, admin = false }) {
  return (
    <header className="hero" aria-label="校鹏网校成绩折算">
      {qrUrl && <img className="custom-qr" src={qrUrl} alt="学校详情二维码" />}
      <a className="admin-entry" href={admin ? "/" : "/admin"} aria-label={admin ? "返回成绩查询" : "进入管理端"}>
        {admin ? <ArrowLeft size={18} /> : <Settings size={18} />}
      </a>
    </header>
  );
}

function ScoreInput({ label, value, onChange, invalid }) {
  return (
    <label className={`score-field ${invalid ? "is-invalid" : ""}`}>
      <span>{label}</span>
      <input
        type="number"
        min="0"
        max="100"
        step="0.5"
        inputMode="decimal"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="请输入"
        aria-invalid={invalid}
      />
      <span className="score-unit">分</span>
    </label>
  );
}

function ResultPanel({ result, onReset }) {
  return (
    <section className="result-panel" aria-live="polite">
      <div className="result-heading">
        <div>
          <span className="eyebrow">评级结果</span>
          <h2>本次三科平均评级为 <strong>{result.overallGrade}</strong></h2>
        </div>
        <button className="text-button" type="button" onClick={onReset}>
          <RefreshCw size={16} /> 重新计算
        </button>
      </div>
      <div className="result-grid">
        {result.subjects.map((subject) => (
          <article className="result-item" key={subject.key}>
            <div>
              <span>{subject.label}</span>
              <b>{subject.score}<small> 分</small></b>
            </div>
            <em data-grade={subject.grade}>{subject.grade}</em>
          </article>
        ))}
        <article className="result-item average">
          <div>
            <span>三科平均</span>
            <b>{result.average}<small> 分</small></b>
          </div>
          <em data-grade={result.overallGrade}>{result.overallGrade}</em>
        </article>
      </div>
      <p className="result-note"><Check size={15} /> 评级依据当前学校设置的分数标准自动生成。</p>
    </section>
  );
}

function ScorePage() {
  const [config, setConfig] = useState(DEFAULT_CONFIG);
  const [scores, setScores] = useState({ chinese: "", math: "", english: "" });
  const [submitted, setSubmitted] = useState(false);
  const [result, setResult] = useState(null);

  useEffect(() => {
    getPublicConfig().then(setConfig).catch(() => setConfig(DEFAULT_CONFIG));
  }, []);

  const invalid = useMemo(() => Object.fromEntries(SUBJECTS.map(({ key }) => {
    const numeric = Number(scores[key]);
    return [key, submitted && (scores[key] === "" || Number.isNaN(numeric) || numeric < 0 || numeric > 100)];
  })), [scores, submitted]);

  function calculate(event) {
    event.preventDefault();
    setSubmitted(true);
    if (Object.values(invalid).some(Boolean) || Object.values(scores).some((value) => value === "")) return;
    const subjects = SUBJECTS.map((subject) => {
      const score = Number(scores[subject.key]);
      return { ...subject, score, grade: gradeFor(score, config.thresholds) };
    });
    const average = Number((subjects.reduce((sum, subject) => sum + subject.score, 0) / subjects.length).toFixed(1));
    setResult({ subjects, average, overallGrade: gradeFor(average, config.thresholds) });
    requestAnimationFrame(() => document.querySelector(".result-panel")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  function reset() {
    setScores({ chinese: "", math: "", english: "" });
    setSubmitted(false);
    setResult(null);
    document.querySelector("input")?.focus();
  }

  return (
    <div className="app-shell">
      <Header qrUrl={config.qrUrl} />
      <main className="content">
        <div className="intro">
          <h1>单招会考成绩快速折算</h1>
          <p>按顺序输入语文、数学、英语三科会考成绩，点击查询即可生成对应等级。扫描上方二维码可获得更详细院校推荐。</p>
        </div>
        <form onSubmit={calculate} noValidate>
          <div className="score-card">
            {SUBJECTS.map((subject) => (
              <ScoreInput
                key={subject.key}
                label={`${subject.label}会考成绩`}
                value={scores[subject.key]}
                invalid={invalid[subject.key]}
                onChange={(value) => setScores((current) => ({ ...current, [subject.key]: value }))}
              />
            ))}
          </div>
          {submitted && Object.values(invalid).some(Boolean) && <p className="form-error">请输入 0—100 之间的有效分数。</p>}
          <button className="primary-button" type="submit"><Search size={18} /> 查询评级</button>
        </form>
        {result && <ResultPanel result={result} onReset={reset} />}
      </main>
      <footer><img className="support-mark" src="/assets/feishu-support.svg" alt="" /> 飞书多维表格&nbsp; 提供技术支持</footer>
    </div>
  );
}

function LoginCard({ onLogin, busy, error }) {
  const [passcode, setPasscode] = useState("");
  return (
    <form className="admin-card login-card" onSubmit={(event) => { event.preventDefault(); onLogin(passcode); }}>
      <div className="admin-icon"><ShieldCheck size={27} /></div>
      <span className="eyebrow">管理端</span>
      <h1>验证管理口令</h1>
      <p>通过验证后可修改评分标准，并替换用户端右上角的二维码。</p>
      <label className="admin-label">
        <span>管理口令</span>
        <input type="password" value={passcode} onChange={(event) => setPasscode(event.target.value)} placeholder="请输入管理口令" autoComplete="current-password" />
      </label>
      {error && <p className="admin-error">{error}</p>}
      <button className="primary-button" disabled={busy || !passcode.trim()} type="submit">{busy ? "正在验证…" : "进入管理端"}</button>
    </form>
  );
}

function AdminDashboard({ passcode, initialConfig, onLogout }) {
  const [config, setConfig] = useState(initialConfig);
  const [thresholds, setThresholds] = useState(initialConfig.thresholds);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const thresholdsValid = thresholds.A > thresholds.B && thresholds.B > thresholds.C && thresholds.C >= 0 && thresholds.A <= 100;

  async function saveThresholds(event) {
    event.preventDefault();
    setMessage(""); setError("");
    if (!thresholdsValid) { setError("请确保 A > B > C，且所有分数都在 0—100 之间。"); return; }
    setBusy(true);
    try {
      const next = await adminRequest("/api/admin/config", passcode, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ thresholds }),
      });
      setConfig(next); setMessage("评分标准已保存，用户端会自动使用新规则。");
    } catch (caught) { setError(caught.message); }
    finally { setBusy(false); }
  }

  async function uploadQr(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setMessage(""); setError("");
    if (!file.type.startsWith("image/")) { setError("请选择 PNG、JPG 或 WebP 图片。"); return; }
    if (file.size > 3 * 1024 * 1024) { setError("二维码图片不能超过 3MB。"); return; }
    setBusy(true);
    try {
      const next = await adminRequest("/api/admin/qr", passcode, {
        method: "POST",
        headers: { "Content-Type": file.type },
        body: file,
      });
      setConfig(next); setMessage("二维码已替换，刷新用户端即可看到。");
    } catch (caught) { setError(caught.message); }
    finally { setBusy(false); event.target.value = ""; }
  }

  async function restoreDefaultQr() {
    setMessage(""); setError(""); setBusy(true);
    try {
      const next = await adminRequest("/api/admin/qr", passcode, { method: "DELETE" });
      setConfig(next); setMessage("已恢复参考页默认二维码。");
    } catch (caught) { setError(caught.message); }
    finally { setBusy(false); }
  }

  return (
    <div className="admin-dashboard">
      <div className="admin-topline">
        <div><span className="eyebrow">管理端</span><h1>评级规则与二维码</h1></div>
        <button className="text-button" onClick={onLogout} type="button">退出管理</button>
      </div>
      <div className="admin-grid">
        <form className="admin-card" onSubmit={saveThresholds}>
          <div className="card-title"><div><h2>评分标准</h2><p>分数达到对应下限时，自动返回该等级。</p></div><Settings size={21} /></div>
          <div className="threshold-list">
            {["A", "B", "C"].map((grade) => (
              <label className="threshold-row" key={grade}>
                <b data-grade={grade}>{grade}</b>
                <span>等级下限</span>
                <input type="number" min="0" max="100" value={thresholds[grade]} onChange={(event) => setThresholds((current) => ({ ...current, [grade]: Number(event.target.value) }))} />
                <small>分及以上</small>
              </label>
            ))}
            <div className="threshold-row disabled-row"><b data-grade="D">D</b><span>等级范围</span><strong>低于 {thresholds.C} 分</strong></div>
          </div>
          <button className="primary-button" disabled={busy} type="submit">{busy ? "正在保存…" : "保存评分标准"}</button>
        </form>
        <section className="admin-card">
          <div className="card-title"><div><h2>页面二维码</h2><p>替换后会覆盖用户端右上角原有二维码。</p></div><UploadCloud size={22} /></div>
          <div className="qr-preview">
            {config.qrUrl ? <img src={config.qrUrl} alt="当前二维码" /> : <div className="qr-placeholder"><Eye size={24} /><span>当前使用参考页默认二维码</span></div>}
          </div>
          <label className="upload-button">
            <UploadCloud size={18} /> 选择新的二维码图片
            <input type="file" accept="image/png,image/jpeg,image/webp" onChange={uploadQr} disabled={busy} />
          </label>
          {config.qrUrl && <button className="text-button restore-qr" type="button" onClick={restoreDefaultQr} disabled={busy}>恢复默认二维码</button>}
          <p className="upload-tip">支持 PNG、JPG、WebP，建议使用正方形清晰图片，最大 3MB。</p>
        </section>
      </div>
      {(message || error) && <div className={`toast ${error ? "is-error" : ""}`}>{error || message}</div>}
    </div>
  );
}

function AdminPage() {
  const [passcode, setPasscode] = useState(() => sessionStorage.getItem("score-admin-key") || "");
  const [config, setConfig] = useState(null);
  const [busy, setBusy] = useState(Boolean(passcode));
  const [error, setError] = useState("");

  async function login(nextPasscode) {
    setBusy(true); setError("");
    try {
      const next = await adminRequest("/api/admin/config", nextPasscode);
      sessionStorage.setItem("score-admin-key", nextPasscode);
      setPasscode(nextPasscode); setConfig(next);
    } catch (caught) { setError(caught.message); setPasscode(""); sessionStorage.removeItem("score-admin-key"); }
    finally { setBusy(false); }
  }

  useEffect(() => { if (passcode) login(passcode); }, []);

  return (
    <div className="app-shell admin-shell">
      <Header qrUrl={config?.qrUrl} admin />
      <main className="admin-main">
        {config ? <AdminDashboard passcode={passcode} initialConfig={config} onLogout={() => { sessionStorage.removeItem("score-admin-key"); setPasscode(""); setConfig(null); }} /> : <LoginCard onLogin={login} busy={busy} error={error} />}
      </main>
    </div>
  );
}

export function App() {
  return window.location.pathname.startsWith("/admin") ? <AdminPage /> : <ScorePage />;
}
