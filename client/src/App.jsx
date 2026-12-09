import React, { useEffect, useMemo, useState } from "react";
import { io } from "socket.io-client";
import {
  Activity, AlertTriangle, Bell, Check, CheckCircle2, ChevronDown, CircleHelp,
  Cpu, Gauge, LayoutDashboard, Menu, Plus, Radio, RefreshCw, Search, Settings2,
  ShieldCheck, Thermometer, Trash2, Wifi, WifiOff, X, Zap
} from "lucide-react";
import {
  Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis
} from "recharts";
import { get, post, patch, del } from "./api";

const API_SOCKET = import.meta.env.VITE_SOCKET_URL || "http://localhost:5000";
const metrics = {
  temperature: { label: "Temperature", unit: "°C", color: "#60a5fa", icon: Thermometer },
  humidity: { label: "Humidity", unit: "%", color: "#34d399", icon: Activity },
  pressure: { label: "Pressure", unit: "hPa", color: "#c084fc", icon: Gauge },
  voltage: { label: "Voltage", unit: "V", color: "#fbbf24", icon: Zap }
};
const fmt = value => Number(value ?? 0).toFixed(1);
const time = value => new Date(value).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });

function App() {
  const [tab, setTab] = useState("Overview");
  const [devices, setDevices] = useState([]);
  const [telemetry, setTelemetry] = useState([]);
  const [rules, setRules] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [summary, setSummary] = useState({ devices: 0, online: 0, readings: 0, openAlerts: 0, activeRules: 0 });
  const [connected, setConnected] = useState(false);
  const [metric, setMetric] = useState("temperature");
  const [search, setSearch] = useState("");
  const [modal, setModal] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function refresh() {
    setBusy(true); setError("");
    try {
      const [d, t, r, a, s] = await Promise.all([
        get("/devices"), get("/telemetry?limit=120"), get("/rules"), get("/alerts"), get("/analytics/summary")
      ]);
      setDevices(d);
      setTelemetry(t.reverse());
      setRules(r);
      setAlerts(a);
      setSummary(s);
    } catch (e) { setError(e.response?.data?.message || "Cannot reach the API. Check that the server and MongoDB are running."); }
    finally { setBusy(false); }
  }

  useEffect(() => {
    refresh();
    const socket = io(API_SOCKET, { reconnection: true, reconnectionAttempts: Infinity });
    socket.on("connect", () => setConnected(true));
    socket.on("disconnect", () => setConnected(false));
    socket.on("telemetry:new", item => setTelemetry(old => [...old, item].slice(-180)));
    socket.on("alert:new", item => { setAlerts(old => [item, ...old].slice(0, 200)); setSummary(s => ({ ...s, openAlerts: s.openAlerts + 1 })); });
    socket.on("device:updated", item => setDevices(old => old.map(d => d._id === item._id ? item : d)));
    return () => socket.disconnect();
  }, []);

  const latest = telemetry.at(-1);
  const chart = useMemo(() => telemetry.slice(-45).map((item, i) => ({
    time: time(item.recordedAt || item.createdAt), value: Number(item[metric] || 0), key: `${item._id || "live"}-${i}`
  })), [telemetry, metric]);
  const visibleDevices = devices.filter(d => `${d.name} ${d.deviceCode} ${d.location}`.toLowerCase().includes(search.toLowerCase()));

  async function action(fn) {
    try { await fn(); setError(""); await refresh(); }
    catch (e) { setError(e.response?.data?.message || "Action failed. Please try again."); }
  }

  async function saveDevice(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await action(async () => {
      await post("/devices", Object.fromEntries(form.entries()));
      setModal("");
    });
  }
  async function saveRule(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const data = Object.fromEntries(form.entries());
    data.threshold = Number(data.threshold); data.cooldownSeconds = Number(data.cooldownSeconds);
    await action(async () => { await post("/rules", data); setModal(""); });
  }

  const nav = [
    ["Overview", LayoutDashboard], ["Devices", Cpu], ["Telemetry", Activity],
    ["Rules", ShieldCheck], ["Alerts", Bell]
  ];

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-icon"><Activity size={22}/></div><div><b>NEXUS<span>FLOW</span></b><small>IoT COMMAND CENTER</small></div></div>
      <div className="workspace-label">WORKSPACE</div>
      <div className="workspace"><div className="workspace-avatar">NF</div><div><b>Demo Facility</b><small>Industrial monitoring</small></div><ChevronDown size={15}/></div>
      <div className="nav-label">OPERATIONS</div>
      <nav>{nav.map(([name, Icon]) => <button key={name} className={`nav-item ${tab === name ? "active" : ""}`} onClick={() => setTab(name)}><Icon size={18}/><span>{name}</span>{name === "Alerts" && summary.openAlerts > 0 && <em>{summary.openAlerts}</em>}</button>)}</nav>
      <div className="sidebar-bottom"><div className="connection-card"><span className={`pulse ${connected ? "on" : ""}`}/><div><b>{connected ? "Live connection" : "Connecting…"}</b><small>Realtime event stream</small></div></div><div className="user-card"><div className="user-avatar">NF</div><div><b>NexusFlow Admin</b><small>Demo workspace</small></div><Settings2 size={16}/></div></div>
    </aside>

    <main className="main">
      <header className="topbar"><div><div className="eyebrow">INDUSTRIAL INTELLIGENCE / {tab.toUpperCase()}</div><h1>{tab === "Overview" ? "Operations overview" : tab}</h1></div><div className="top-actions"><div className={`connection-pill ${connected ? "connected" : ""}`}>{connected ? <Wifi size={14}/> : <WifiOff size={14}/>} {connected ? "Live" : "Offline"}</div><button className="icon-button" title="Refresh data" onClick={refresh}><RefreshCw size={17} className={busy ? "spin" : ""}/></button><div className="top-avatar">NF</div></div></header>
      {error && <div className="error-banner"><AlertTriangle size={17}/><span>{error}</span><button onClick={() => setError("")}><X size={16}/></button></div>}

      {tab === "Overview" && <>
        <section className="welcome-row"><div><div className="live-label"><span className="pulse on"/> SYSTEM MONITORING ACTIVE</div><h2>Good to see you, Operator.</h2><p>Here's what's happening across your connected environment.</p></div><div className="date-chip">{new Date().toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })}</div></section>
        <section className="stat-grid">
          <Stat icon={Cpu} label="Registered devices" value={summary.devices} note={`${summary.online} currently online`} tone="blue"/>
          <Stat icon={Activity} label="Telemetry readings" value={summary.readings.toLocaleString()} note="Stored sensor events" tone="green"/>
          <Stat icon={Bell} label="Open alerts" value={summary.openAlerts} note="Require attention" tone="orange"/>
          <Stat icon={ShieldCheck} label="Active rules" value={summary.activeRules} note="Automated conditions" tone="purple"/>
        </section>
        <section className="content-grid">
          <div className="panel chart-panel"><div className="panel-heading"><div><h3>Live telemetry</h3><p>Incoming sensor measurements</p></div><select value={metric} onChange={e => setMetric(e.target.value)}>{Object.keys(metrics).map(k => <option key={k} value={k}>{metrics[k].label}</option>)}</select></div>
            <div className="chart-current"><strong>{latest ? fmt(latest[metric]) : "—"}<small>{metrics[metric].unit}</small></strong><span><i/> LIVE STREAM</span></div>
            <div className="chart-wrap"><ResponsiveContainer width="100%" height="100%"><AreaChart data={chart}><defs><linearGradient id="chartFill" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor={metrics[metric].color} stopOpacity={0.28}/><stop offset="95%" stopColor={metrics[metric].color} stopOpacity={0}/></linearGradient></defs><CartesianGrid stroke="#202b40" vertical={false}/><XAxis dataKey="time" tick={{ fill: "#74829a", fontSize: 10 }} axisLine={false} tickLine={false} minTickGap={28}/><YAxis tick={{ fill: "#74829a", fontSize: 10 }} axisLine={false} tickLine={false} width={42}/><Tooltip contentStyle={{ background: "#111a2b", border: "1px solid #29364c", borderRadius: 10, color: "#edf3ff" }}/><Area type="monotone" dataKey="value" stroke={metrics[metric].color} strokeWidth={2.5} fill="url(#chartFill)" isAnimationActive={false}/></AreaChart></ResponsiveContainer></div>
          </div>
          <div className="panel device-panel"><div className="panel-heading"><div><h3>Device status</h3><p>Your connected sensors</p></div><button className="text-link" onClick={() => setTab("Devices")}>View all →</button></div><DeviceList devices={devices.slice(0, 5)}/><div className="panel-footer">Simulator generates readings every 2 seconds.</div></div>
        </section>
        <section className="content-grid lower-grid">
          <div className="panel"><div className="panel-heading"><div><h3>Recent alerts</h3><p>Rule engine notifications</p></div><button className="text-link" onClick={() => setTab("Alerts")}>View all →</button></div><AlertList alerts={alerts.slice(0, 4)} onUpdate={(id, status) => action(() => patch(`/alerts/${id}`, { status }))}/></div>
          <div className="panel"><div className="panel-heading"><div><h3>Active rules</h3><p>Automated monitoring conditions</p></div><button className="text-link" onClick={() => setTab("Rules")}>Manage →</button></div><RuleMini rules={rules.slice(0, 5)}/></div>
        </section>
      </>}

      {tab === "Devices" && <section className="panel page-panel"><div className="panel-heading"><div><h3>Device registry</h3><p>Manage the sensors connected to your workspace.</p></div><button className="primary-button" onClick={() => setModal("device")}><Plus size={16}/> Add device</button></div><div className="toolbar"><div className="search-box"><Search size={16}/><input placeholder="Search devices…" value={search} onChange={e => setSearch(e.target.value)}/></div><span className="muted">{devices.length} registered</span></div><div className="table-wrap"><table><thead><tr><th>DEVICE</th><th>DEVICE CODE</th><th>LOCATION</th><th>TYPE</th><th>STATUS</th><th>ACTION</th></tr></thead><tbody>{visibleDevices.map(d => <tr key={d._id}><td><b>{d.name}</b></td><td><code>{d.deviceCode}</code></td><td>{d.location}</td><td>{d.type}</td><td><Status status={d.status}/></td><td><div className="row-actions"><button className="small-action" onClick={() => action(() => patch(`/devices/${d._id}`, { status: d.status === "online" ? "offline" : "online" }))}>{d.status === "online" ? "Set offline" : "Set online"}</button><button className="danger-icon" title="Delete device" onClick={() => { if (confirm(`Delete ${d.name} and its telemetry?`)) action(() => del(`/devices/${d._id}`)); }}><Trash2 size={15}/></button></div></td></tr>)}</tbody></table>{visibleDevices.length === 0 && <Empty text="No matching devices. Add your first device to begin."/>}</div></section>}

      {tab === "Telemetry" && <section className="panel page-panel"><div className="panel-heading"><div><h3>Telemetry explorer</h3><p>Recent historical readings stored in MongoDB.</p></div><select className="select-control" value={metric} onChange={e => setMetric(e.target.value)}>{Object.keys(metrics).map(k => <option key={k} value={k}>{metrics[k].label}</option>)}</select></div><div className="chart-wrap large-chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={chart}><defs><linearGradient id="telemetryFill" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor={metrics[metric].color} stopOpacity={0.3}/><stop offset="95%" stopColor={metrics[metric].color} stopOpacity={0}/></linearGradient></defs><CartesianGrid stroke="#202b40" vertical={false}/><XAxis dataKey="time" tick={{ fill: "#74829a", fontSize: 10 }}/><YAxis tick={{ fill: "#74829a", fontSize: 10 }}/><Tooltip contentStyle={{ background: "#111a2b", border: "1px solid #29364c", borderRadius: 10 }}/><Area dataKey="value" type="monotone" stroke={metrics[metric].color} fill="url(#telemetryFill)"/></AreaChart></ResponsiveContainer></div><div className="table-wrap"><table><thead><tr><th>TIME</th><th>DEVICE</th><th>TEMPERATURE</th><th>HUMIDITY</th><th>PRESSURE</th><th>VOLTAGE</th></tr></thead><tbody>{[...telemetry].reverse().slice(0, 30).map((t, i) => <tr key={t._id || i}><td>{time(t.recordedAt || t.createdAt)}</td><td>{t.deviceName || t.device?.name || t.deviceCode}</td><td>{fmt(t.temperature)} °C</td><td>{fmt(t.humidity)}%</td><td>{fmt(t.pressure)} hPa</td><td>{fmt(t.voltage)} V</td></tr>)}</tbody></table></div></section>}

      {tab === "Rules" && <section className="panel page-panel"><div className="panel-heading"><div><h3>Automation rules</h3><p>Define conditions that evaluate incoming sensor data.</p></div><button className="primary-button" onClick={() => setModal("rule")}><Plus size={16}/> Create rule</button></div><div className="rule-grid">{rules.map(rule => <div className="rule-card" key={rule._id}><div className="rule-card-top"><span className={`severity-dot ${rule.severity.toLowerCase()}`}/><span className={`severity-text ${rule.severity.toLowerCase()}`}>{rule.severity}</span><span className={`enabled-tag ${rule.enabled ? "yes" : ""}`}>{rule.enabled ? "Enabled" : "Paused"}</span></div><h4>{rule.name}</h4><div className="rule-condition"><code>{rule.metric} {rule.operator} {rule.threshold}</code></div><p>{rule.message || "Trigger an alert when this condition is met."}</p><div className="rule-card-bottom"><small>Cooldown · {rule.cooldownSeconds}s</small><div className="row-actions"><button className="small-action" onClick={() => action(() => patch(`/rules/${rule._id}`, { enabled: !rule.enabled }))}>{rule.enabled ? "Pause" : "Enable"}</button><button className="danger-icon" onClick={() => { if (confirm("Delete this rule?")) action(() => del(`/rules/${rule._id}`)); }}><Trash2 size={15}/></button></div></div></div>)}</div>{rules.length === 0 && <Empty text="No rules yet. Create a threshold rule to automate monitoring."/>}</section>}

      {tab === "Alerts" && <section className="panel page-panel"><div className="panel-heading"><div><h3>Alert center</h3><p>Investigate, acknowledge, and resolve rule engine alerts.</p></div><span className="small-count">{alerts.length} total events</span></div><AlertList alerts={alerts} onUpdate={(id, status) => action(() => patch(`/alerts/${id}`, { status }))} expanded/></section>}

      <footer className="footer"><span> NEXUSFLOW <b>·</b> VISUAL IoT TELEMETRY & RULE ENGINE</span><span><span className={`pulse ${connected ? "on" : ""}`}/> {connected ? "All systems operational" : "API connection pending"}</span></footer>
    </main>

    {modal && <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && setModal("")}><div className="modal"><div className="modal-head"><div><h3>{modal === "device" ? "Register a device" : "Create automation rule"}</h3><p>Enter the configuration details below.</p></div><button className="icon-button" onClick={() => setModal("")}><X size={18}/></button></div>
      {modal === "device" ? <form onSubmit={saveDevice} className="form-grid"><label>Device name<input name="name" required placeholder="e.g. North Wing Sensor"/></label><label>Device code<input name="deviceCode" required placeholder="e.g. NFX-005"/></label><label>Location<input name="location" placeholder="e.g. Warehouse"/></label><label>Device type<input name="type" placeholder="Environmental sensor"/></label><div className="form-actions"><button type="button" className="secondary-button" onClick={() => setModal("")}>Cancel</button><button className="primary-button">Register device</button></div></form>
      : <form onSubmit={saveRule} className="form-grid"><label className="full">Rule name<input name="name" required placeholder="e.g. Critical temperature"/></label><label>Sensor metric<select name="metric">{Object.keys(metrics).map(k => <option value={k} key={k}>{metrics[k].label}</option>)}</select></label><label>Condition<select name="operator">{[">", ">=", "<", "<=", "==", "!="].map(k => <option key={k}>{k}</option>)}</select></label><label>Threshold<input name="threshold" type="number" step="any" required defaultValue="40"/></label><label>Severity<select name="severity"><option>Info</option><option selected>Warning</option><option>Critical</option></select></label><label className="full">Alert message<input name="message" placeholder="Describe what this alert means"/></label><label>Cooldown (seconds)<input name="cooldownSeconds" type="number" min="0" defaultValue="60"/></label><div className="form-actions"><button type="button" className="secondary-button" onClick={() => setModal("")}>Cancel</button><button className="primary-button">Save rule</button></div></form>}
    </div></div>}
  </div>;
}

function Stat({ icon: Icon, label, value, note, tone }) {
  return <div className="stat-card"><div className={`stat-icon ${tone}`}><Icon size={19}/></div><div className="stat-label">{label}</div><div className="stat-value">{value}</div><div className="stat-note">{note}</div></div>;
}
function Status({ status }) { return <span className={`status-pill ${status}`}><i/> {status}</span>; }
function DeviceList({ devices }) {
  return <div className="device-list">{devices.map((d, i) => <div className="device-row" key={d._id}><div className={`device-icon device-${i % 3}`}><Radio size={17}/></div><div className="device-info"><b>{d.name}</b><small>{d.deviceCode} · {d.location}</small></div><Status status={d.status}/></div>)}{devices.length === 0 && <Empty text="No devices registered yet."/>}</div>;
}
function AlertList({ alerts, onUpdate, expanded = false }) {
  if (!alerts.length) return <Empty text="No alerts. Your environment is looking good."/>;
  return <div className="alert-list">{alerts.slice(0, expanded ? 100 : 5).map(a => <div className="alert-row" key={a._id}><div className={`alert-icon ${a.severity.toLowerCase()}`}><AlertTriangle size={17}/></div><div className="alert-info"><div><b>{a.title}</b><span className={`severity-text ${a.severity.toLowerCase()}`}>{a.severity}</span></div><p>{a.message}</p><small>{a.deviceName} · {time(a.triggeredAt || a.createdAt)}</small></div><div className="alert-actions"><span className={`alert-status ${a.status.toLowerCase()}`}>{a.status}</span>{a.status === "Open" && <button className="small-action" onClick={() => onUpdate(a._id, "Acknowledged")}>Acknowledge</button>}{a.status !== "Resolved" && <button className="small-action" onClick={() => onUpdate(a._id, "Resolved")}>Resolve</button>}</div></div>)}</div>;
}
function RuleMini({ rules }) {
  return <div className="mini-rules">{rules.map(r => <div className="rule-mini" key={r._id}><div><b>{r.name}</b><small>{r.metric} {r.operator} {r.threshold}</small></div><span className={`rule-dot ${r.enabled ? "enabled" : ""}`}/></div>)}{rules.length === 0 && <Empty text="No active rules configured."/>}</div>;
}
function Empty({ text }) { return <div className="empty-state"><CircleHelp size={21}/><span>{text}</span></div>; }

export default App;
