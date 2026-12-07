import mongoose from "mongoose";

const ruleSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  metric: { type: String, enum: ["temperature", "humidity", "pressure", "voltage"], required: true },
  operator: { type: String, enum: [">", ">=", "<", "<=", "==", "!="], required: true },
  threshold: { type: Number, required: true },
  severity: { type: String, enum: ["Info", "Warning", "Critical"], default: "Warning" },
  message: { type: String, default: "" },
  enabled: { type: Boolean, default: true },
  cooldownSeconds: { type: Number, default: 60, min: 0 },
  lastTriggeredAt: { type: Date, default: null }
}, { timestamps: true });

export default mongoose.model("Rule", ruleSchema);
