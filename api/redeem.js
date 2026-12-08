import { readGistConfig, writeGistConfig } from "../lib/gist.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "Method not allowed" });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const token = String(body.token || "").trim().toUpperCase();
    const deviceId = String(body.device_id || "").trim();

    if (!token || !deviceId) {
      return res.status(400).json({ ok: false, error: "Token dan Device ID wajib diisi." });
    }

    const config = await readGistConfig();
    const tokenData = config.tokens?.[token];

    if (!tokenData) {
      return res.status(404).json({ ok: false, error: "Token tidak ditemukan atau salah." });
    }

    if (tokenData.used_by && tokenData.used_by !== deviceId) {
      return res.status(403).json({
        ok: false,
        error: "Token ini sudah dipakai di perangkat lain! Hubungi admin untuk reset device."
      });
    }

    const now = Date.now();
    const days = Number(tokenData.days || 30);
    const expiresAt = tokenData.expires_at || (tokenData.role === "ADMIN" ? null : now + days * 24 * 60 * 60 * 1000);

    tokenData.used_by = deviceId;
    tokenData.expires_at = expiresAt;
    tokenData.redeemed_at = now;

    config.devices[deviceId] = {
      role: tokenData.role,
      expires_at: expiresAt,
      token
    };

    if (tokenData.role === "GMAIL_STORER" && config.device_usage[deviceId]) {
      config.device_usage[deviceId].used_gmail_pool = 0;
    }

    await writeGistConfig(config);

    return res.status(200).json({
      ok: true,
      server_time: now,
      role: tokenData.role,
      expires_at: expiresAt
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
}
