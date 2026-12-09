
import Rule from "../models/Rule.js";
import Alert from "../models/Alert.js";

const compare = (value, operator, threshold) => ({
  ">": value > threshold,
  ">=": value >= threshold,
  "<": value < threshold,
  "<=": value <= threshold,
  "==": value === threshold,
  "!=": value !== threshold
}[operator] ?? false);

// Convert severity into the exact format required by Alert.js
const normalizeSeverity = (severity) => {
  const value = String(severity || "Info").toLowerCase();

  const severityMap = {
    info: "Info",
    warning: "Warning",
    critical: "Critical"
  };

  return severityMap[value] || "Info";
};

export async function evaluateRules(reading, device, io) {
  const rules = await Rule.find({ enabled: true });
  const now = Date.now();

  for (const rule of rules) {
    const value = Number(reading[rule.metric]);

    if (
      !Number.isFinite(value) ||
      !compare(value, rule.operator, rule.threshold)
    ) {
      continue;
    }

    const last = rule.lastTriggeredAt?.getTime() ?? 0;

    if (now - last < rule.cooldownSeconds * 1000) {
      continue;
    }

    const alert = await Alert.create({
      rule: rule._id,
      device: device._id,
      deviceName: device.name,
      title: rule.name,
      message:
        rule.message ||
        `${rule.metric} ${rule.operator} ${rule.threshold} (actual: ${value})`,
      metric: rule.metric,
      value,
      severity: normalizeSeverity(rule.severity)
    });

    rule.lastTriggeredAt = new Date(now);
    await rule.save();

    io.emit("alert:new", alert);
  }
}
