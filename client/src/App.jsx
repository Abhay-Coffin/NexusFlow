
import React, { useEffect, useMemo, useRef, useState } from "react";
import { io } from "socket.io-client";
import {
  Activity,
  AlertTriangle,
  Bell,
  ChevronDown,
  CircleHelp,
  Cpu,
  Gauge,
  LayoutDashboard,
  Plus,
  Radio,
  RefreshCw,
  Search,
  Settings2,
  ShieldCheck,
  Thermometer,
  Trash2,
  Wifi,
  WifiOff,
  X,
  Zap
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import { get, post, patch, del } from "./api";

const API_SOCKET =
  import.meta.env.VITE_SOCKET_URL || "http://localhost:5000";

const metrics = {
  temperature: {
    label: "Temperature",
    unit: "°C",
    color: "#60a5fa",
    icon: Thermometer
  },
  humidity: {
    label: "Humidity",
    unit: "%",
    color: "#34d399",
    icon: Activity
  },
  pressure: {
    label: "Pressure",
    unit: "hPa",
    color: "#c084fc",
    icon: Gauge
  },
  voltage: {
    label: "Voltage",
    unit: "V",
    color: "#fbbf24",
    icon: Zap
  }
};

const fmt = value => {
  const number = Number(value);
  return Number.isFinite(number) ? number.toFixed(1) : "0.0";
};

const time = value => {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  });
};

const normalizeStatus = value =>
  String(value || "unknown").toLowerCase();

const normalizeSeverity = value =>
  String(value || "info").toLowerCase();

function App() {
  const [tab, setTab] = useState("Overview");

  const [devices, setDevices] = useState([]);
  const [telemetry, setTelemetry] = useState([]);
  const [rules, setRules] = useState([]);
  const [alerts, setAlerts] = useState([]);

  const [summary, setSummary] = useState({
    devices: 0,
    online: 0,
    readings: 0,
    openAlerts: 0,
    activeRules: 0
  });

  const [connected, setConnected] = useState(false);
  const [metric, setMetric] = useState("temperature");
  const [search, setSearch] = useState("");
  const [modal, setModal] = useState("");
  const [error, setError] = useState("");

  const [busy, setBusy] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [saving, setSaving] = useState(false);

  // Keep track of received event IDs to avoid duplicate entries.
  const seenTelemetryIds = useRef(new Set());
  const seenAlertIds = useRef(new Set());

  // Load dashboard information from the backend.
  async function refresh() {
    setBusy(true);
    setError("");

    try {
      const [deviceData, telemetryData, ruleData, alertData, summaryData] =
        await Promise.all([
          get("/devices"),
          get("/telemetry?limit=120"),
          get("/rules"),
          get("/alerts"),
          get("/analytics/summary")
        ]);

      const safeDevices = Array.isArray(deviceData)
        ? deviceData
        : [];

      const safeTelemetry = Array.isArray(telemetryData)
        ? [...telemetryData].reverse()
        : [];

      const safeRules = Array.isArray(ruleData)
        ? ruleData
        : [];

      const safeAlerts = Array.isArray(alertData)
        ? alertData
        : [];

      setDevices(safeDevices);
      setTelemetry(safeTelemetry);
      setRules(safeRules);
      setAlerts(safeAlerts);

      // Synchronize known IDs after fetching fresh records.
      seenTelemetryIds.current = new Set(
        safeTelemetry
          .map(item => item._id)
          .filter(Boolean)
      );

      seenAlertIds.current = new Set(
        safeAlerts
          .map(item => item._id)
          .filter(Boolean)
      );

      setSummary({
        devices: Number(summaryData?.devices) || 0,
        online: Number(summaryData?.online) || 0,
        readings: Number(summaryData?.readings) || 0,
        openAlerts: Number(summaryData?.openAlerts) || 0,
        activeRules: Number(summaryData?.activeRules) || 0
      });

      setLastUpdated(new Date());
    } catch (e) {
      setError(
        e.response?.data?.message ||
        "Unable to load dashboard data. Please check your backend and MongoDB connection."
      );
    } finally {
      setBusy(false);
      setInitialLoading(false);
    }
  }

  // Establish the Socket.IO real-time connection.
  useEffect(() => {
    refresh();

    const socket = io(API_SOCKET, {
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      timeout: 20000
    });

    socket.on("connect", () => {
      setConnected(true);
    });

    socket.on("disconnect", () => {
      setConnected(false);
    });

    socket.on("connect_error", () => {
      setConnected(false);
    });

    // Receive new telemetry readings.
    socket.on("telemetry:new", item => {
      if (!item) return;

      if (item._id) {
        if (seenTelemetryIds.current.has(item._id)) return;

        seenTelemetryIds.current.add(item._id);
      }

      setTelemetry(old => [...old, item].slice(-180));
    });

    // Receive new alerts.
    socket.on("alert:new", item => {
      if (!item) return;

      if (item._id) {
        if (seenAlertIds.current.has(item._id)) return;

        seenAlertIds.current.add(item._id);
      }

      setAlerts(old => [item, ...old].slice(0, 200));

      if (item.status === "Open") {
        setSummary(old => ({
          ...old,
          openAlerts: old.openAlerts + 1
        }));
      }
    });

    // Update an existing device when its status changes.
    socket.on("device:updated", item => {
      if (!item?._id) return;

      setDevices(old =>
        old.map(device =>
          device._id === item._id
            ? item
            : device
        )
      );
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  // Latest telemetry reading.
  const latest = telemetry.length
    ? telemetry[telemetry.length - 1]
    : null;

  // Prepare chart data.
  const chart = useMemo(() => {
    return telemetry.slice(-45).map((item, index) => ({
      time: time(item.recordedAt || item.createdAt),
      value: Number(item[metric]) || 0,
      key: `${item._id || "live"}-${index}`
    }));
  }, [telemetry, metric]);

  // Search devices by name, code, location, type, or status.
  const visibleDevices = devices.filter(device => {
    const searchText = search.trim().toLowerCase();

    const searchableText = [
      device.name,
      device.deviceCode,
      device.location,
      device.type,
      device.status
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    return searchableText.includes(searchText);
  });

  // Common function for update, delete, and create operations.
  async function action(fn) {
    try {
      await fn();
      setError("");
      await refresh();
    } catch (e) {
      setError(
        e.response?.data?.message ||
        "Action failed. Please try again."
      );
    }
  }

  // Register a new device.
  async function saveDevice(event) {
    event.preventDefault();

    if (saving) return;

    const form = new FormData(event.currentTarget);
    const data = Object.fromEntries(form.entries());

    setSaving(true);

    try {
      await post("/devices", data);
      setModal("");
      setError("");
      await refresh();
    } catch (e) {
      setError(
        e.response?.data?.message ||
        "Unable to register the device."
      );
    } finally {
      setSaving(false);
    }
  }

  // Create a new automation rule.
  async function saveRule(event) {
    event.preventDefault();

    if (saving) return;

    const form = new FormData(event.currentTarget);
    const data = Object.fromEntries(form.entries());

    data.threshold = Number(data.threshold);
    data.cooldownSeconds = Number(data.cooldownSeconds);

    setSaving(true);

    try {
      await post("/rules", data);
      setModal("");
      setError("");
      await refresh();
    } catch (e) {
      setError(
        e.response?.data?.message ||
        "Unable to create the automation rule."
      );
    } finally {
      setSaving(false);
    }
  }

  // Sidebar navigation items.
  const nav = [
    ["Overview", LayoutDashboard],
    ["Devices", Cpu],
    ["Telemetry", Activity],
    ["Rules", ShieldCheck],
    ["Alerts", Bell]
  ];

  return (
    <div className="app-shell">

      {/* SIDEBAR */}
      <aside className="sidebar">

        <div className="brand">
          <div className="brand-icon">
            <Activity size={22} />
          </div>

          <div>
            <b>NEXUS<span>FLOW</span></b>
            <small>IoT COMMAND CENTER</small>
          </div>
        </div>

        <div className="workspace-label">WORKSPACE</div>

        <div className="workspace">
          <div className="workspace-avatar">NF</div>

          <div>
            <b>Demo Facility</b>
            <small>Industrial monitoring</small>
          </div>

          <ChevronDown size={15} />
        </div>

        <div className="nav-label">OPERATIONS</div>

        <nav>
          {nav.map(([name, Icon]) => (
            <button
              key={name}
              className={`nav-item ${tab === name ? "active" : ""}`}
              onClick={() => setTab(name)}
            >
              <Icon size={18} />

              <span>{name}</span>

              {name === "Alerts" && summary.openAlerts > 0 && (
                <em>{summary.openAlerts}</em>
              )}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">

          <div className="connection-card">
            <span className={`pulse ${connected ? "on" : ""}`} />

            <div>
              <b>
                {connected ? "Live connection" : "Connecting…"}
              </b>

              <small>Realtime event stream</small>
            </div>
          </div>

          <div className="user-card">
            <div className="user-avatar">NF</div>

            <div>
              <b>NexusFlow Admin</b>
              <small>Demo workspace</small>
            </div>

            <Settings2 size={16} />
          </div>

        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="main">

        {/* TOP HEADER */}
        <header className="topbar">

          <div>
            <div className="eyebrow">
              INDUSTRIAL INTELLIGENCE / {tab.toUpperCase()}
            </div>

            <h1>
              {tab === "Overview"
                ? "Operations overview"
                : tab}
            </h1>
          </div>

          <div className="top-actions">

            <div className={`connection-pill ${connected ? "connected" : ""}`}>
              {connected
                ? <Wifi size={14} />
                : <WifiOff size={14} />}

              {connected ? "Live" : "Offline"}
            </div>

            <button
              className="icon-button"
              title="Refresh data"
              onClick={refresh}
              disabled={busy}
            >
              <RefreshCw
                size={17}
                className={busy ? "spin" : ""}
              />
            </button>

            <div className="top-avatar">NF</div>

          </div>
        </header>

        {lastUpdated && (
          <div
            className="last-updated"
            style={{
              textAlign: "right",
              color: "#74829a",
              fontSize: "12px",
              marginTop: "-12px",
              marginBottom: "12px"
            }}
          >
            Last updated: {lastUpdated.toLocaleTimeString()}
          </div>
        )}

        {/* ERROR MESSAGE */}
        {error && (
          <div className="error-banner">
            <AlertTriangle size={17} />

            <span>{error}</span>

            <button onClick={() => setError("")}>
              <X size={16} />
            </button>
          </div>
        )}

        {/* INITIAL LOADING MESSAGE */}
        {initialLoading && (
          <div className="panel" style={{ padding: "16px", marginBottom: "18px" }}>
            Loading NexusFlow dashboard data...
          </div>
        )}

        {/* OVERVIEW PAGE */}
        {tab === "Overview" && (
          <>
            <section className="welcome-row">

              <div>
                <div className="live-label">
                  <span className="pulse on" />
                  SYSTEM MONITORING ACTIVE
                </div>

                <h2>Good to see you, Operator.</h2>

                <p>
                  Here's what's happening across your connected environment.
                </p>
              </div>

              <div className="date-chip">
                {new Date().toLocaleDateString(undefined, {
                  weekday: "long",
                  month: "short",
                  day: "numeric"
                })}
              </div>

            </section>

            {/* STATISTICS */}
            <section className="stat-grid">

              <Stat
                icon={Cpu}
                label="Registered devices"
                value={summary.devices}
                note={`${summary.online} currently online`}
                tone="blue"
              />

              <Stat
                icon={Activity}
                label="Telemetry readings"
                value={summary.readings.toLocaleString()}
                note="Stored sensor events"
                tone="green"
              />

              <Stat
                icon={Bell}
                label="Open alerts"
                value={summary.openAlerts}
                note="Require attention"
                tone="orange"
              />

              <Stat
                icon={ShieldCheck}
                label="Active rules"
                value={summary.activeRules}
                note="Automated conditions"
                tone="purple"
              />

            </section>

            {/* CHART AND DEVICE STATUS */}
            <section className="content-grid">

              <div className="panel chart-panel">

                <div className="panel-heading">

                  <div>
                    <h3>Live telemetry</h3>
                    <p>Incoming sensor measurements</p>
                  </div>

                  <select
                    value={metric}
                    onChange={e => setMetric(e.target.value)}
                  >
                    {Object.keys(metrics).map(key => (
                      <option key={key} value={key}>
                        {metrics[key].label}
                      </option>
                    ))}
                  </select>

                </div>

                <div className="chart-current">

                  <strong>
                    {latest ? fmt(latest[metric]) : "—"}
                    <small>{metrics[metric].unit}</small>
                  </strong>

                  <span>
                    <i /> LIVE STREAM
                  </span>

                </div>

                <div className="chart-wrap">

                  <ResponsiveContainer width="100%" height="100%">

                    <AreaChart data={chart}>

                      <defs>
                        <linearGradient
                          id="chartFill"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="5%"
                            stopColor={metrics[metric].color}
                            stopOpacity={0.28}
                          />

                          <stop
                            offset="95%"
                            stopColor={metrics[metric].color}
                            stopOpacity={0}
                          />
                        </linearGradient>
                      </defs>

                      <CartesianGrid
                        stroke="#202b40"
                        vertical={false}
                      />

                      <XAxis
                        dataKey="time"
                        tick={{ fill: "#74829a", fontSize: 10 }}
                        axisLine={false}
                        tickLine={false}
                        minTickGap={28}
                      />

                      <YAxis
                        tick={{ fill: "#74829a", fontSize: 10 }}
                        axisLine={false}
                        tickLine={false}
                        width={42}
                      />

                      <Tooltip
                        contentStyle={{
                          background: "#111a2b",
                          border: "1px solid #29364c",
                          borderRadius: 10,
                          color: "#edf3ff"
                        }}
                      />

                      <Area
                        type="monotone"
                        dataKey="value"
                        stroke={metrics[metric].color}
                        strokeWidth={2.5}
                        fill="url(#chartFill)"
                        isAnimationActive={false}
                      />

                    </AreaChart>

                  </ResponsiveContainer>

                </div>
              </div>

              <div className="panel device-panel">

                <div className="panel-heading">

                  <div>
                    <h3>Device status</h3>
                    <p>Your connected sensors</p>
                  </div>

                  <button
                    className="text-link"
                    onClick={() => setTab("Devices")}
                  >
                    View all →
                  </button>

                </div>

                <DeviceList devices={devices.slice(0, 5)} />

                <div className="panel-footer">
                  Simulator generates readings every 2 seconds.
                </div>

              </div>

            </section>

            {/* ALERTS AND RULES */}
            <section className="content-grid lower-grid">

              <div className="panel">

                <div className="panel-heading">

                  <div>
                    <h3>Recent alerts</h3>
                    <p>Rule engine notifications</p>
                  </div>

                  <button
                    className="text-link"
                    onClick={() => setTab("Alerts")}
                  >
                    View all →
                  </button>

                </div>

                <AlertList
                  alerts={alerts.slice(0, 4)}
                  onUpdate={(id, status) =>
                    action(() => patch(`/alerts/${id}`, { status }))
                  }
                />

              </div>

              <div className="panel">

                <div className="panel-heading">

                  <div>
                    <h3>Active rules</h3>
                    <p>Automated monitoring conditions</p>
                  </div>

                  <button
                    className="text-link"
                    onClick={() => setTab("Rules")}
                  >
                    Manage →
                  </button>

                </div>

                <RuleMini rules={rules.filter(rule => rule.enabled).slice(0, 5)} />

              </div>

            </section>
          </>
        )}

        {/* DEVICES PAGE */}
        {tab === "Devices" && (
          <section className="panel page-panel">

            <div className="panel-heading">

              <div>
                <h3>Device registry</h3>
                <p>Manage the sensors connected to your workspace.</p>
              </div>

              <button
                className="primary-button"
                onClick={() => setModal("device")}
              >
                <Plus size={16} />
                Add device
              </button>

            </div>

            <div className="toolbar">

              <div className="search-box">
                <Search size={16} />

                <input
                  placeholder="Search devices..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                />
              </div>

              <span className="muted">
                {devices.length} registered
              </span>

            </div>

            <div className="table-wrap">

              <table>

                <thead>
                  <tr>
                    <th>DEVICE</th>
                    <th>DEVICE CODE</th>
                    <th>LOCATION</th>
                    <th>TYPE</th>
                    <th>STATUS</th>
                    <th>ACTION</th>
                  </tr>
                </thead>

                <tbody>

                  {visibleDevices.map(device => (
                    <tr key={device._id}>

                      <td>
                        <b>{device.name}</b>
                      </td>

                      <td>
                        <code>{device.deviceCode}</code>
                      </td>

                      <td>{device.location || "—"}</td>

                      <td>{device.type || "—"}</td>

                      <td>
                        <Status status={device.status} />
                      </td>

                      <td>

                        <div className="row-actions">

                          <button
                            className="small-action"
                            onClick={() =>
                              action(() =>
                                patch(`/devices/${device._id}`, {
                                  status:
                                    normalizeStatus(device.status) === "online"
                                      ? "offline"
                                      : "online"
                                })
                              )
                            }
                          >
                            {normalizeStatus(device.status) === "online"
                              ? "Set offline"
                              : "Set online"}
                          </button>

                          <button
                            className="danger-icon"
                            title="Delete device"
                            onClick={() => {
                              if (
                                window.confirm(
                                  `Delete ${device.name} and its telemetry?`
                                )
                              ) {
                                action(() => del(`/devices/${device._id}`));
                              }
                            }}
                          >
                            <Trash2 size={15} />
                          </button>

                        </div>

                      </td>

                    </tr>
                  ))}

                </tbody>

              </table>

              {visibleDevices.length === 0 && (
                <Empty text="No matching devices. Add your first device to begin." />
              )}

            </div>
          </section>
        )}

        {/* TELEMETRY PAGE */}
        {tab === "Telemetry" && (
          <section className="panel page-panel">

            <div className="panel-heading">

              <div>
                <h3>Telemetry explorer</h3>
                <p>Recent historical readings stored in MongoDB.</p>
              </div>

              <select
                className="select-control"
                value={metric}
                onChange={e => setMetric(e.target.value)}
              >
                {Object.keys(metrics).map(key => (
                  <option key={key} value={key}>
                    {metrics[key].label}
                  </option>
                ))}
              </select>

            </div>

            <div className="chart-wrap large-chart">

              <ResponsiveContainer width="100%" height="100%">

                <AreaChart data={chart}>

                  <defs>
                    <linearGradient
                      id="telemetryFill"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="5%"
                        stopColor={metrics[metric].color}
                        stopOpacity={0.3}
                      />

                      <stop
                        offset="95%"
                        stopColor={metrics[metric].color}
                        stopOpacity={0}
                      />
                    </linearGradient>
                  </defs>

                  <CartesianGrid
                    stroke="#202b40"
                    vertical={false}
                  />

                  <XAxis
                    dataKey="time"
                    tick={{ fill: "#74829a", fontSize: 10 }}
                  />

                  <YAxis
                    tick={{ fill: "#74829a", fontSize: 10 }}
                  />

                  <Tooltip
                    contentStyle={{
                      background: "#111a2b",
                      border: "1px solid #29364c",
                      borderRadius: 10
                    }}
                  />

                  <Area
                    dataKey="value"
                    type="monotone"
                    stroke={metrics[metric].color}
                    fill="url(#telemetryFill)"
                    isAnimationActive={false}
                  />

                </AreaChart>

              </ResponsiveContainer>

            </div>

            <div className="table-wrap">

              <table>

                <thead>
                  <tr>
                    <th>TIME</th>
                    <th>DEVICE</th>
                    <th>TEMPERATURE</th>
                    <th>HUMIDITY</th>
                    <th>PRESSURE</th>
                    <th>VOLTAGE</th>
                  </tr>
                </thead>

                <tbody>

                  {[...telemetry].reverse().slice(0, 30).map((item, index) => (
                    <tr key={item._id || index}>

                      <td>
                        {time(item.recordedAt || item.createdAt)}
                      </td>

                      <td>
                        {item.deviceName ||
                          item.device?.name ||
                          item.deviceCode ||
                          "—"}
                      </td>

                      <td>{fmt(item.temperature)} °C</td>
                      <td>{fmt(item.humidity)}%</td>
                      <td>{fmt(item.pressure)} hPa</td>
                      <td>{fmt(item.voltage)} V</td>

                    </tr>
                  ))}

                </tbody>

              </table>

              {telemetry.length === 0 && (
                <Empty text="No telemetry readings are available yet." />
              )}

            </div>
          </section>
        )}

        {/* RULES PAGE */}
        {tab === "Rules" && (
          <section className="panel page-panel">

            <div className="panel-heading">

              <div>
                <h3>Automation rules</h3>
                <p>Define conditions that evaluate incoming sensor data.</p>
              </div>

              <button
                className="primary-button"
                onClick={() => setModal("rule")}
              >
                <Plus size={16} />
                Create rule
              </button>

            </div>

            <div className="rule-grid">

              {rules.map(rule => {
                const severity = normalizeSeverity(rule.severity);

                return (
                  <div className="rule-card" key={rule._id}>

                    <div className="rule-card-top">

                      <span className={`severity-dot ${severity}`} />

                      <span className={`severity-text ${severity}`}>
                        {rule.severity || "Info"}
                      </span>

                      <span className={`enabled-tag ${rule.enabled ? "yes" : ""}`}>
                        {rule.enabled ? "Enabled" : "Paused"}
                      </span>

                    </div>

                    <h4>{rule.name}</h4>

                    <div className="rule-condition">
                      <code>
                        {rule.metric} {rule.operator} {rule.threshold}
                      </code>
                    </div>

                    <p>
                      {rule.message ||
                        "Trigger an alert when this condition is met."}
                    </p>

                    <div className="rule-card-bottom">

                      <small>
                        Cooldown · {rule.cooldownSeconds ?? 0}s
                      </small>

                      <div className="row-actions">

                        <button
                          className="small-action"
                          onClick={() =>
                            action(() =>
                              patch(`/rules/${rule._id}`, {
                                enabled: !rule.enabled
                              })
                            )
                          }
                        >
                          {rule.enabled ? "Pause" : "Enable"}
                        </button>

                        <button
                          className="danger-icon"
                          onClick={() => {
                            if (window.confirm("Delete this rule?")) {
                              action(() => del(`/rules/${rule._id}`));
                            }
                          }}
                        >
                          <Trash2 size={15} />
                        </button>

                      </div>

                    </div>

                  </div>
                );
              })}

            </div>

            {rules.length === 0 && (
              <Empty text="No rules yet. Create a threshold rule to automate monitoring." />
            )}

          </section>
        )}

        {/* ALERTS PAGE */}
        {tab === "Alerts" && (
          <section className="panel page-panel">

            <div className="panel-heading">

              <div>
                <h3>Alert center</h3>
                <p>Investigate, acknowledge, and resolve rule engine alerts.</p>
              </div>

              <span className="small-count">
                {alerts.length} total events
              </span>

            </div>

            <AlertList
              alerts={alerts}
              onUpdate={(id, status) =>
                action(() => patch(`/alerts/${id}`, { status }))
              }
              expanded
            />

          </section>
        )}

        {/* FOOTER */}
        <footer className="footer">

          <span>
            NEXUSFLOW <b>·</b> VISUAL IoT TELEMETRY & RULE ENGINE
          </span>

          <span>
            <span className={`pulse ${connected ? "on" : ""}`} />

            {connected
              ? "All systems operational"
              : "API connection pending"}
          </span>

        </footer>

      </main>

      {/* MODALS */}
      {modal && (
        <div
          className="modal-backdrop"
          onMouseDown={event => {
            if (event.target === event.currentTarget && !saving) {
              setModal("");
            }
          }}
        >

          <div className="modal">

            <div className="modal-head">

              <div>
                <h3>
                  {modal === "device"
                    ? "Register a device"
                    : "Create automation rule"}
                </h3>

                <p>Enter the configuration details below.</p>
              </div>

              <button
                className="icon-button"
                onClick={() => !saving && setModal("")}
                disabled={saving}
              >
                <X size={18} />
              </button>

            </div>

            {/* DEVICE FORM */}
            {modal === "device" ? (
              <form
                onSubmit={saveDevice}
                className="form-grid"
              >

                <label>
                  Device name
                  <input
                    name="name"
                    required
                    placeholder="e.g. North Wing Sensor"
                  />
                </label>

                <label>
                  Device code
                  <input
                    name="deviceCode"
                    required
                    placeholder="e.g. NFX-005"
                  />
                </label>

                <label>
                  Location
                  <input
                    name="location"
                    placeholder="e.g. Warehouse"
                  />
                </label>

                <label>
                  Device type
                  <input
                    name="type"
                    placeholder="Environmental sensor"
                  />
                </label>

                <div className="form-actions">

                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => setModal("")}
                    disabled={saving}
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="primary-button"
                    disabled={saving}
                  >
                    {saving ? "Registering..." : "Register device"}
                  </button>

                </div>

              </form>
            ) : (

              /* RULE FORM */
              <form
                onSubmit={saveRule}
                className="form-grid"
              >

                <label className="full">
                  Rule name
                  <input
                    name="name"
                    required
                    placeholder="e.g. Critical temperature"
                  />
                </label>

                <label>
                  Sensor metric
                  <select name="metric">
                    {Object.keys(metrics).map(key => (
                      <option value={key} key={key}>
                        {metrics[key].label}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Condition
                  <select name="operator">
                    {[
                      ">",
                      ">=",
                      "<",
                      "<=",
                      "==",
                      "!="
                    ].map(operator => (
                      <option key={operator} value={operator}>
                        {operator}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Threshold
                  <input
                    name="threshold"
                    type="number"
                    step="any"
                    required
                    defaultValue="40"
                  />
                </label>

                <label>
                  Severity
                  <select name="severity" defaultValue="Warning">
                    <option value="Info">Info</option>
                    <option value="Warning">Warning</option>
                    <option value="Critical">Critical</option>
                  </select>
                </label>

                <label className="full">
                  Alert message
                  <input
                    name="message"
                    placeholder="Describe what this alert means"
                  />
                </label>

                <label>
                  Cooldown (seconds)
                  <input
                    name="cooldownSeconds"
                    type="number"
                    min="0"
                    defaultValue="60"
                  />
                </label>

                <div className="form-actions">

                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => setModal("")}
                    disabled={saving}
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="primary-button"
                    disabled={saving}
                  >
                    {saving ? "Saving..." : "Save rule"}
                  </button>

                </div>

              </form>
            )}

          </div>
        </div>
      )}

    </div>
  );
}

// STATISTIC CARD
function Stat({ icon: Icon, label, value, note, tone }) {
  return (
    <div className="stat-card">

      <div className={`stat-icon ${tone}`}>
        <Icon size={19} />
      </div>

      <div className="stat-label">{label}</div>

      <div className="stat-value">{value}</div>

      <div className="stat-note">{note}</div>

    </div>
  );
}

// DEVICE STATUS
function Status({ status }) {
  const normalized = normalizeStatus(status);

  return (
    <span className={`status-pill ${normalized}`}>
      <i />
      {status || "Unknown"}
    </span>
  );
}

// DEVICE LIST
function DeviceList({ devices }) {
  return (
    <div className="device-list">

      {devices.map((device, index) => (
        <div className="device-row" key={device._id || index}>

          <div className={`device-icon device-${index % 3}`}>
            <Radio size={17} />
          </div>

          <div className="device-info">
            <b>{device.name}</b>

            <small>
              {device.deviceCode || "No code"} · {device.location || "No location"}
            </small>
          </div>

          <Status status={device.status} />

        </div>
      ))}

      {devices.length === 0 && (
        <Empty text="No devices registered yet." />
      )}

    </div>
  );
}

// ALERT LIST
function AlertList({ alerts, onUpdate, expanded = false }) {
  if (!alerts.length) {
    return (
      <Empty text="No alerts. Your environment is looking good." />
    );
  }

  return (
    <div className="alert-list">

      {alerts.slice(0, expanded ? 100 : 5).map((alert, index) => {
        const severity = normalizeSeverity(alert.severity);
        const status = normalizeStatus(alert.status);

        return (
          <div
            className="alert-row"
            key={alert._id || index}
          >

            <div className={`alert-icon ${severity}`}>
              <AlertTriangle size={17} />
            </div>

            <div className="alert-info">

              <div>
                <b>{alert.title || "System alert"}</b>

                <span className={`severity-text ${severity}`}>
                  {alert.severity || "Info"}
                </span>
              </div>

              <p>{alert.message || "No additional details."}</p>

              <small>
                {alert.deviceName || "Unknown device"} ·{" "}
                {time(alert.triggeredAt || alert.createdAt)}
              </small>

            </div>

            <div className="alert-actions">

              <span className={`alert-status ${status}`}>
                {alert.status || "Unknown"}
              </span>

              {alert.status === "Open" && (
                <button
                  className="small-action"
                  onClick={() =>
                    onUpdate(alert._id, "Acknowledged")
                  }
                >
                  Acknowledge
                </button>
              )}

              {alert.status !== "Resolved" && (
                <button
                  className="small-action"
                  onClick={() =>
                    onUpdate(alert._id, "Resolved")
                  }
                >
                  Resolve
                </button>
              )}

            </div>

          </div>
        );
      })}

    </div>
  );
}

// RULE MINI LIST
function RuleMini({ rules }) {
  return (
    <div className="mini-rules">

      {rules.map(rule => (
        <div className="rule-mini" key={rule._id}>

          <div>
            <b>{rule.name}</b>

            <small>
              {rule.metric} {rule.operator} {rule.threshold}
            </small>
          </div>

          <span
            className={`rule-dot ${rule.enabled ? "enabled" : ""}`}
          />

        </div>
      ))}

      {rules.length === 0 && (
        <Empty text="No active rules configured." />
      )}

    </div>
  );
}

// EMPTY STATE
function Empty({ text }) {
  return (
    <div className="empty-state">
      <CircleHelp size={21} />
      <span>{text}</span>
    </div>
  );
}

export default App;
