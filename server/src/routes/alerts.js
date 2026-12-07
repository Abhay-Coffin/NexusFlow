import { Router } from "express";
import Alert from "../models/Alert.js";

const router = Router();
router.get("/", async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    res.json(await Alert.find(filter).sort({ triggeredAt: -1 }).limit(200));
  } catch (e) { next(e); }
});
router.patch("/:id", async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!["Open", "Acknowledged", "Resolved"].includes(status)) return res.status(400).json({ message: "Invalid alert status." });
    const alert = await Alert.findByIdAndUpdate(req.params.id, { status }, { new: true, runValidators: true });
    if (!alert) return res.status(404).json({ message: "Alert not found." });
    res.json(alert);
  } catch (e) { next(e); }
});
export default router;
