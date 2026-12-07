import { Router } from "express";
import Device from "../models/Device.js";
import Telemetry from "../models/Telemetry.js";

const router = Router();

router.get("/", async (_req, res, next) => {
  try { res.json(await Device.find().sort({ createdAt: -1 })); } catch (e) { next(e); }
});

router.post("/", async (req, res, next) => {
  try {
    const { name, deviceCode, location, type } = req.body;
    if (!name?.trim() || !deviceCode?.trim()) return res.status(400).json({ message: "Name and device code are required." });
    const device = await Device.create({ name, deviceCode, location, type });
    res.status(201).json(device);
  } catch (e) { if (e.code === 11000) return res.status(409).json({ message: "Device code already exists." }); next(e); }
});

router.patch("/:id", async (req, res, next) => {
  try {
    const allowed = ["name", "location", "type", "status"];
    const updates = Object.fromEntries(Object.entries(req.body).filter(([key]) => allowed.includes(key)));
    if (updates.status === "online") updates.lastSeen = new Date();
    const device = await Device.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true });
    if (!device) return res.status(404).json({ message: "Device not found." });
    req.app.get("io").emit("device:updated", device);
    res.json(device);
  } catch (e) { next(e); }
});

router.delete("/:id", async (req, res, next) => {
  try {
    const device = await Device.findByIdAndDelete(req.params.id);
    if (!device) return res.status(404).json({ message: "Device not found." });
    await Telemetry.deleteMany({ device: device._id });
    res.json({ message: "Device and its telemetry deleted." });
  } catch (e) { next(e); }
});

export default router;
