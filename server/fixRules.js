
import mongoose from "mongoose";
import dotenv from "dotenv";
import Rule from "./src/models/Rule.js";

dotenv.config();

async function fixRules() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);

    console.log("Connected to NexusFlow database.");

    const rules = await Rule.collection.find({}).toArray();

    for (const rule of rules) {
      const severity = String(rule.severity || "Warning")
        .trim()
        .toLowerCase();

      const severityMap = {
        info: "Info",
        warning: "Warning",
        critical: "Critical"
      };

      const correctedSeverity = severityMap[severity];

      if (!correctedSeverity) {
        console.log(`Skipped unknown severity: ${rule.name}`);
        continue;
      }

      if (rule.severity !== correctedSeverity) {
        await Rule.collection.updateOne(
          { _id: rule._id },
          { $set: { severity: correctedSeverity } }
        );

        console.log(
          `Fixed ${rule.name}: ${rule.severity} -> ${correctedSeverity}`
        );
      }
    }

    console.log("Rule severity correction completed.");
  } catch (error) {
    console.error("Fix failed:", error.message);
  } finally {
    await mongoose.disconnect();
  }
}

fixRules();
