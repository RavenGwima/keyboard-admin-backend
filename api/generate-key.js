import crypto from "crypto";
import { readGistConfig, writeGistConfig, isAdminDevice } from "../lib/gist.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "Method not allowed" });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const adminDeviceId = String(body.admin_device_id || "").trim();
    const role = String(body.role || "BASIC").trim().toUpperCase();
    const days = Math.max(1, Number(body.days || 30));

    const config = await readGistConfig();
    if (!isAdminDevice(config, adminDeviceId)) {
      return res.status(403).json({ ok: false, error: "Akses ditolak: Bukan perangkat Admin." });
    }

    const prefix = role === "PRO" ? "PRO" : role === "GMAIL_STORER" ? "GML" : role === "ADMIN" ? "ADM" : "BSC";
    const rand = crypto.randomBytes(5).toString("hex").toUpperCase();
    const newToken = `${prefix}-${rand}`;

    config.tokens[newToken] = {
      role,
      days,
      used_by: null,
      created_at: Date.now()
    };

    await writeGistConfig(config);

    return res.status(200).json({
      ok: true,
      server_time: Date.now(),
      token: newToken
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
}
