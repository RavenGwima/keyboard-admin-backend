import { readGistConfig, writeGistConfig, normalizeDeviceUsage, getWibTodayKey } from "../lib/gist.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "Method not allowed" });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const deviceId = String(body.device_id || "").trim();
    if (!deviceId || deviceId === "unknown_device") {
      return res.status(400).json({ ok: false, error: "device_id tidak valid" });
    }

    const spent = Math.max(0, Number(body.spent || 0));
    const role = String(body.role || "NONE");
    const dayKey = String(body.day_key || getWibTodayKey());

    const config = await readGistConfig();
    const usage = normalizeDeviceUsage(config, deviceId, dayKey);

    if (role === "PRO" || role === "BASIC") {
      const clientDaily = Math.max(0, Number(body.used_today || 0));
      usage.used_today = Math.max(usage.used_today + spent, clientDaily);
    } else if (role === "GMAIL_STORER") {
      const clientGmail = Math.max(0, Number(body.used_gmail_pool || 0));
      usage.used_gmail_pool = Math.max(usage.used_gmail_pool + spent, clientGmail);
    } else {
      const clientFree = Math.max(0, Number(body.used_free_cycle || 0));
      usage.used_free_cycle = Math.max(usage.used_free_cycle + spent, clientFree);
    }

    config.device_usage[deviceId] = usage;
    await writeGistConfig(config);

    return res.status(200).json({
      ok: true,
      server_time: Date.now(),
      usage
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
}
