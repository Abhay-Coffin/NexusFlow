import { Router } from "express";
import Rule from "../models/Rule.js";

const router = Router();
const fields = ["name", "metric", "operator", "threshold", "severity", "message", "enabled", "cooldownSeconds"];

router.get("/", async (_req, res, next) => {
  try { res.json(await Rule.find().sort({ createdAt: -1 })); } catch (e) { next(e); }
});
router.post("/", async (req, res, next) => {
  try {
    const { name, metric, operator, threshold } = req.body;
    if (!name?.trim() || !metric || !operator || !Number.isFinite(Number(threshold))) return res.status(400).json({ message: "Name, metric, operator and numeric threshold are required." });
    const rule = await Rule.create({ ...req.body, threshold: Number(threshold) });
    res.status(201).json(rule);
  } catch (e) { next(e); }
});
router.patch("/:id", async (req, res, next) => {
  try {
    const updates = Object.fromEntries(Object.entries(req.body).filter(([k]) => fields.includes(k)));
    const rule = await Rule.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true });
    if (!rule) return res.status(404).json({ message: "Rule not found." });
    res.json(rule);
  } catch (e) { next(e); }
});
router.delete("/:id", async (req, res, next) => {
  try {
    const rule = await Rule.findByIdAndDelete(req.params.id);
    if (!rule) return res.status(404).json({ message: "Rule not found." });
    res.json({ message: "Rule deleted." });
  } catch (e) { next(e); }
});
export default router;
