
import { Router } from "express";
import Rule from "../models/Rule.js";

const router = Router();

const fields = [
  "name",
  "metric",
  "operator",
  "threshold",
  "severity",
  "message",
  "enabled",
  "cooldownSeconds"
];

const normalizeSeverity = (severity) => {
  if (severity === undefined || severity === null || severity === "") {
    return "Warning";
  }

  const severityMap = {
    info: "Info",
    warning: "Warning",
    critical: "Critical"
  };

  return severityMap[String(severity).trim().toLowerCase()] || null;
};

router.get("/", async (_req, res, next) => {
  try {
    res.json(await Rule.find().sort({ createdAt: -1 }));
  } catch (error) {
    next(error);
  }
});

router.post("/", async (req, res, next) => {
  try {
    const { name, metric, operator, threshold } = req.body;

    if (
      !name?.trim() ||
      !metric ||
      !operator ||
      !Number.isFinite(Number(threshold))
    ) {
      return res.status(400).json({
        message: "Name, metric, operator and numeric threshold are required."
      });
    }

    const severity = normalizeSeverity(req.body.severity);

    if (!severity) {
      return res.status(400).json({
        message: "Severity must be Info, Warning, or Critical."
      });
    }

    const rule = await Rule.create({
      ...req.body,
      name: name.trim(),
      threshold: Number(threshold),
      severity
    });

    res.status(201).json(rule);
  } catch (error) {
    next(error);
  }
});

router.patch("/:id", async (req, res, next) => {
  try {
    const updates = Object.fromEntries(
      Object.entries(req.body).filter(([key]) => fields.includes(key))
    );

    if (updates.severity !== undefined) {
      const severity = normalizeSeverity(updates.severity);

      if (!severity) {
        return res.status(400).json({
          message: "Severity must be Info, Warning, or Critical."
        });
      }

      updates.severity = severity;
    }

    if (updates.threshold !== undefined) {
      updates.threshold = Number(updates.threshold);

      if (!Number.isFinite(updates.threshold)) {
        return res.status(400).json({
          message: "Threshold must be a valid number."
        });
      }
    }

    const rule = await Rule.findByIdAndUpdate(
      req.params.id,
      updates,
      {
        new: true,
        runValidators: true
      }
    );

    if (!rule) {
      return res.status(404).json({ message: "Rule not found." });
    }

    res.json(rule);
  } catch (error) {
    next(error);
  }
});

router.delete("/:id", async (req, res, next) => {
  try {
    const rule = await Rule.findByIdAndDelete(req.params.id);

    if (!rule) {
      return res.status(404).json({ message: "Rule not found." });
    }

    res.json({ message: "Rule deleted." });
  } catch (error) {
    next(error);
  }
});

export default router;
