import mongoose from "mongoose";
import dotenv from "dotenv";
import Device from "./models/Device.js";
import Rule from "./models/Rule.js";
dotenv.config();

await mongoose.connect(process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/nexusflow");
const samples = [
  { name: "Boiler Room Sensor", deviceCode: "NFX-001", location: "Boiler room", type: "Temperature + humidity" },
  { name: "Assembly Line Sensor", deviceCode: "NFX-002", location: "Assembly line", type: "Environmental sensor" },
  { name: "Storage Unit Sensor", deviceCode: "NFX-003", location: "Cold storage", type: "Environmental sensor" },
  { name: "Power Monitor", deviceCode: "NFX-004", location: "Electrical room", type: "Voltage monitor" }
];
for (const item of samples) await Device.updateOne({ deviceCode: item.deviceCode }, { $setOnInsert: item }, { upsert: true });
const defaults = [
  { name: "High temperature", metric: "temperature", operator: ">", threshold: 38, severity: "Critical", message: "Temperature exceeded safe operating range.", cooldownSeconds: 45 },
  { name: "Humidity warning", metric: "humidity", operator: ">", threshold: 78, severity: "Warning", message: "Humidity is above the recommended level.", cooldownSeconds: 60 },
  { name: "Low voltage", metric: "voltage", operator: "<", threshold: 3.25, severity: "Warning", message: "Supply voltage is below the expected level.", cooldownSeconds: 60 }
];
for (const item of defaults) await Rule.updateOne({ name: item.name }, { $setOnInsert: item }, { upsert: true });
console.log("NexusFlow seed completed. Sample devices and rules are ready.");
await mongoose.disconnect();
