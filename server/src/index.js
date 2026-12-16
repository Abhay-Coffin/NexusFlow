
import express from "express";
import http from "http";
import cors from "cors";
import dotenv from "dotenv";
import mongoose from "mongoose";
import { Server } from "socket.io";
import cookieParser from "cookie-parser";

import Device from "./models/Device.js";
import Telemetry from "./models/Telemetry.js";

import deviceRoutes from "./routes/devices.js";
import telemetryRoutes from "./routes/telemetry.js";
import ruleRoutes from "./routes/rules.js";
import alertRoutes from "./routes/alerts.js";
import analyticsRoutes from "./routes/analytics.js";
import authRoutes from "./routes/auth.js";

import { authenticate } from "./middleware/authMiddleware.js";

dotenv.config();

// Initialize Express
const app = express();
const server = http.createServer(app);

// Initialize Socket.IO (only once)
const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    methods: ["GET", "POST", "PATCH", "DELETE"],
    credentials: true
  }
});

// Make Socket.IO available to Express routes
app.set("io", io);

// Middleware
app.use(cors({
  origin: process.env.CLIENT_URL || "http://localhost:5173",
  credentials: true
}));

app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

// Health check (public)
app.get("/api/health", (_req, res) => {
  return res.json({
    status: "ok",
    service: "NexusFlow API",
    database:
      mongoose.connection.readyState === 1
        ? "connected"
        : "disconnected"
  });
});

// Public authentication routes
app.use("/api/auth", authRoutes);

// Protect dashboard APIs
app.use(authenticate);

// Protected API routes
app.use("/api/devices", deviceRoutes);
app.use("/api/telemetry", telemetryRoutes);
app.use("/api/rules", ruleRoutes);
app.use("/api/alerts", alertRoutes);
app.use("/api/analytics", analyticsRoutes);

// Global error handler
app.use((err, _req, res, _next) => {
  console.error("Server error:", err);

  return res.status(err.status || 500).json({
    message: err.message || "Internal server error."
  });
});

// IoT Telemetry Simulator
function startSimulator() {
  const interval = Math.max(
    1000,
    Number(process.env.SIMULATOR_INTERVAL_MS) || 2000
  );

  setInterval(async () => {
    try {
      const devices = await Device.find({ status: "online" });

      for (const device of devices) {
        const previous = await Telemetry.findOne({
          device: device._id
        })
          .sort({ recordedAt: -1 })
          .lean();

        const base = previous || {
          temperature: 25,
          humidity: 55,
          pressure: 1012,
          voltage: 3.7
        };

        const jitter = (n, spread) =>
          Number(
            (n + (Math.random() - 0.5) * spread).toFixed(2)
          );

        const reading = await Telemetry.create({
          device: device._id,
          deviceCode: device.deviceCode,

          temperature: Math.max(
            18,
            Math.min(48, jitter(base.temperature, 5))
          ),

          humidity: Math.max(
            25,
            Math.min(95, jitter(base.humidity, 8))
          ),

          pressure: Math.max(
            980,
            Math.min(1040, jitter(base.pressure, 3))
          ),

          voltage: Math.max(
            2.8,
            Math.min(4.2, jitter(base.voltage, 0.12))
          )
        });

        device.lastSeen = new Date();
        await device.save();

        // Broadcast new telemetry
        io.emit("telemetry:new", {
          ...reading.toObject(),
          deviceName: device.name
        });

        // Evaluate automation rules
        const { evaluateRules } = await import(
          "./services/ruleEngine.js"
        );

        await evaluateRules(reading, device, io);
      }
    } catch (error) {
      console.error("Simulator error:", error.message);
    }
  }, interval);
}

// Server configuration
const PORT = Number(process.env.PORT) || 5000;

const MONGO =
  process.env.MONGODB_URI ||
  "mongodb://127.0.0.1:27017/nexusflow";

// Socket.IO connection handler
io.on("connection", (socket) => {
  console.log("Socket.IO client connected:", socket.id);

  socket.emit("system:connected", {
    connectedAt: new Date().toISOString()
  });

  socket.on("disconnect", () => {
    console.log("Socket.IO client disconnected:", socket.id);
  });
});

// Connect MongoDB and start server
mongoose
  .connect(MONGO)
  .then(() => {
    console.log("MongoDB connected successfully.");

    server.listen(PORT, () => {
      console.log(
        `NexusFlow API listening on http://localhost:${PORT}`
      );
    });

    startSimulator();
  })
  .catch((error) => {
    console.error("MongoDB connection failed:", error.message);
    console.error("Start MongoDB and check MONGODB_URI in .env.");

    process.exit(1);
  });
