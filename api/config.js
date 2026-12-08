import { readGistConfig, writeGistConfig, normalizeDeviceUsage, getWibTodayKey } from "../lib/gist.js";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ ok: false, error: "Method not allowed" });
  }

  try {
    const deviceId = String(req.query.device || "").trim();
    const dayKey = String(req.query.day || getWibTodayKey()).trim();
    const config = await readGistConfig();
    const now = Date.now();

    let role = "NONE";
    let expiresAt = null;

    if (deviceId && config.devices[deviceId]) {
      const devInfo = config.devices[deviceId];
      if (!devInfo.expires_at || devInfo.expires_at > now) {
        role = devInfo.role || "NONE";
        expiresAt = devInfo.expires_at || null;
      }
    }

    let usage = {
      free_cycle_start: now,
      used_free_cycle: 0,
      used_today: 0,
      used_gmail_pool: 0
    };

    if (deviceId && deviceId !== "unknown_device") {
      const beforeJson = JSON.stringify(config.device_usage[deviceId] || {});
      usage = normalizeDeviceUsage(config, deviceId, dayKey);
      const afterJson = JSON.stringify(usage);
      if (beforeJson !== afterJson) {
        await writeGistConfig(config);
      }
    }

    return res.status(200).json({
      ok: true,
      server_time: now,
      api_base: config.api_base || "https://router.bangunweb.com/v1",
      api_key: config.api_key || "",
      daily_token_limit: config.daily_token_limit || 5000,
      role,
      expires_at: expiresAt,
      free_cycle_start: usage.free_cycle_start,
      used_free_cycle: usage.used_free_cycle,
      used_today: usage.used_today,
      used_gmail_pool: usage.used_gmail_pool
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
}
