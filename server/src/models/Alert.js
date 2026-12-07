import mongoose from "mongoose";

const alertSchema = new mongoose.Schema({
  rule: { type: mongoose.Schema.Types.ObjectId, ref: "Rule", default: null },
  device: { type: mongoose.Schema.Types.ObjectId, ref: "Device", default: null },
  deviceName: { type: String, default: "Unknown device" },
  title: { type: String, required: true },
  message: { type: String, required: true },
  metric: { type: String, default: "" },
  value: { type: Number, default: null },
  severity: { type: String, enum: ["Info", "Warning", "Critical"], default: "Info" },
  status: { type: String, enum: ["Open", "Acknowledged", "Resolved"], default: "Open" },
  triggeredAt: { type: Date, default: Date.now }
}, { timestamps: true });

export default mongoose.model("Alert", alertSchema);
