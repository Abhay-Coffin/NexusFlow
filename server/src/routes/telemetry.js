import { Router } from "express";
import Device from "../models/Device.js";
import Telemetry from "../models/Telemetry.js";
import { evaluateRules } from "../services/ruleEngine.js";

const router = Router();

router.get("/", async (req, res, next) => {
  try {
    const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 1000);
    const filter = {};
    if (req.query.deviceId) filter.device = req.query.deviceId;
    if (req.query.from || req.query.to) {
      filter.recordedAt = {};
      if (req.query.from) filter.recordedAt.$gte = new Date(req.query.from);
      if (req.query.to) filter.recordedAt.$lte = new Date(req.query.to);
    }
    res.json(await Telemetry.find(filter).sort({ recordedAt: -1 }).limit(limit).populate("device", "name deviceCode"));
  } catch (e) { next(e); }
});

router.post("/", async (req, res, next) => {
  try {
    const { deviceCode, temperature, humidity, pressure, voltage } = req.body;
    const device = await Device.findOne({ deviceCode: String(deviceCode || "").toUpperCase() });
    if (!device) return res.status(404).json({ message: "Unknown device code." });
    const values = { temperature, humidity, pressure, voltage };
    if (Object.values(values).some(v => !Number.isFinite(Number(v)))) return res.status(400).json({ message: "All sensor values must be numeric." });
    const reading = await Telemetry.create({ device: device._id, deviceCode: device.deviceCode, ...Object.fromEntries(Object.entries(values).map(([k,v]) => [k, Number(v)])) });
    device.status = "online"; device.lastSeen = new Date(); await device.save();
    const payload = { ...reading.toObject(), deviceName: device.name };
    const io = req.app.get("io");
    io.emit("telemetry:new", payload);
    await evaluateRules(reading, device, io);
    res.status(201).json(payload);
  } catch (e) { next(e); }
});

export default router;
