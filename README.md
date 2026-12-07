# NexusFlow — Visual IoT Telemetry & Rule Engine

A full-stack MERN application for managing simulated IoT devices, streaming sensor telemetry, evaluating threshold rules, generating alerts, and exploring historical readings.

## Features

- Device registry with create, edit, delete, online/offline state.
- Live telemetry simulator (temperature, humidity, pressure, voltage).
- Socket.IO events for telemetry, device status, and alerts.
- MongoDB persistence for devices, telemetry, rules, and alerts.
- Rule engine with `>`, `>=`, `<`, `<=`, `==`, `!=` operators, severity, enable/disable, and per-rule cooldown.
- Alert acknowledgement and resolution.
- Historical telemetry API and dashboard charts.
- Responsive dark operations dashboard.
- Seed data and a repeatable demo workflow.

## Requirements

- Node.js 20 or newer
- npm 10 or newer
- Docker Desktop (recommended for local MongoDB), or a MongoDB instance

## Quick start (Windows / macOS / Linux)

1. Extract this ZIP.
2. Open the extracted `NexusFlow-Complete` folder in VS Code.
3. Copy `.env.example` to `.env`. The default MongoDB URI works with the included Docker setup.
4. Start MongoDB:
   ```bash
   docker compose up -d
   ```
5. Install dependencies:
   ```bash
   npm install
   ```
6. Seed sample devices and rules:
   ```bash
   npm run seed
   ```
7. Start the application:
   ```bash
   npm run dev
   ```
8. Open http://localhost:5173

The frontend calls the API at `http://localhost:5000/api`. The simulator begins automatically when the backend starts.

### If Docker is not installed

Install MongoDB Community Server and ensure it is running on `mongodb://127.0.0.1:27017`, or change `MONGODB_URI` in `.env` to your MongoDB connection string.

## Demo walkthrough

1. Open Overview and watch live readings update.
2. Open Devices to add a device or toggle its state.
3. Open Rules and add a rule such as `temperature > 32` with Warning severity.
4. Wait for a matching reading; a new alert appears automatically.
5. Open Alerts to acknowledge or resolve the alert.
6. Open Telemetry and change the metric/time range to inspect history.

To make an alert appear quickly during a demo, create a temperature rule with a threshold around `24` and severity `Critical`. The simulator generates varying values, so the condition should be met during normal operation.

## Project structure

```text
NexusFlow-Complete/
├── client/
│   ├── index.html
│   ├── package.json
│   └── src/
│       ├── App.jsx
│       ├── main.jsx
│       ├── api.js
│       └── styles.css
├── server/
│   ├── package.json
│   └── src/
│       ├── index.js
│       ├── models/
│       ├── routes/
│       ├── services/
│       └── seed.js
├── .env.example
├── docker-compose.yml
└── package.json
```

## API overview

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Service health |
| GET/POST | `/api/devices` | List/create devices |
| PATCH/DELETE | `/api/devices/:id` | Update/delete device |
| GET | `/api/telemetry` | Historical readings |
| POST | `/api/telemetry` | Ingest a reading |
| GET/POST | `/api/rules` | List/create rules |
| PATCH/DELETE | `/api/rules/:id` | Update/delete rules |
| GET | `/api/alerts` | List alerts |
| PATCH | `/api/alerts/:id` | Acknowledge/resolve alert |
| GET | `/api/analytics/summary` | Dashboard summary |

## Socket.IO events

Server emits:
- `telemetry:new` — a newly stored sensor reading
- `alert:new` — a newly generated rule alert
- `device:updated` — device state or metadata changed

## Notes before submission

- Replace the demo workspace name and sample device labels if your mentor expects your own scenario.
- Add your name, internship details, screenshots, and actual test outcomes to your report.
- Run the app locally and capture your own evidence. Do not claim tests or deployment you have not performed.
- This is a demo-ready MVP scaffold, not a certified production IoT platform. Production deployment should add authentication/authorization, device credentials, rate limiting, TLS, audit logging, and stronger ingestion validation.
