import mongoose from "mongoose";

const deviceSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  deviceCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
  location: { type: String, default: "Lab floor" },
  type: { type: String, default: "Environmental sensor" },
  status: { type: String, enum: ["online", "offline"], default: "online" },
  lastSeen: { type: Date, default: Date.now }
}, { timestamps: true });

export default mongoose.model("Device", deviceSchema);
