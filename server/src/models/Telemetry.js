import mongoose from "mongoose";

const telemetrySchema = new mongoose.Schema({
  device: { type: mongoose.Schema.Types.ObjectId, ref: "Device", required: true, index: true },
  deviceCode: { type: String, required: true, index: true },
  temperature: { type: Number, required: true },
  humidity: { type: Number, required: true },
  pressure: { type: Number, required: true },
  voltage: { type: Number, required: true },
  recordedAt: { type: Date, default: Date.now, index: true }
}, { timestamps: true });

telemetrySchema.index({ device: 1, recordedAt: -1 });
export default mongoose.model("Telemetry", telemetrySchema);
