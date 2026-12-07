import { Router } from "express";
import Device from "../models/Device.js";
import Telemetry from "../models/Telemetry.js";
import Alert from "../models/Alert.js";
import Rule from "../models/Rule.js";

const router = Router();
router.get("/summary", async (_req, res, next) => {
  try {
    const [devices, online, readings, openAlerts, rules] = await Promise.all([
      Device.countDocuments(), Device.countDocuments({ status: "online" }),
      Telemetry.countDocuments(), Alert.countDocuments({ status: "Open" }),
      Rule.countDocuments({ enabled: true })
    ]);
    res.json({ devices, online, readings, openAlerts, activeRules: rules });
  } catch (e) { next(e); }
});
export default router;
