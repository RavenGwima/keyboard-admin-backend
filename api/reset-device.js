import { readGistConfig, writeGistConfig, isAdminDevice } from "../lib/gist.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "Method not allowed" });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const adminDeviceId = String(body.admin_device_id || "").trim();
    const target = String(body.target || body.token || "").trim();

    const config = await readGistConfig();
    if (!isAdminDevice(config, adminDeviceId)) {
      return res.status(403).json({ ok: false, error: "Akses ditolak: Bukan perangkat Admin." });
    }

    const upperTarget = target.toUpperCase();
    let foundToken = config.tokens[upperTarget] ? upperTarget : null;

    if (!foundToken) {
      for (const [tokKey, tokVal] of Object.entries(config.tokens)) {
        if (tokVal.used_by === target) {
          foundToken = tokKey;
          break;
        }
      }
    }

    if (!foundToken) {
      return res.status(404).json({ ok: false, error: "Token atau Device ID tidak ditemukan di Gist." });
    }

    const oldDeviceId = config.tokens[foundToken].used_by;
    config.tokens[foundToken].used_by = null;
    if (oldDeviceId && config.devices[oldDeviceId]) {
      delete config.devices[oldDeviceId];
    }

    await writeGistConfig(config);

    return res.status(200).json({
      ok: true,
      server_time: Date.now(),
      message: `Ikatan device lama (${oldDeviceId || "-"}) pada token ${foundToken} berhasil direset!`
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
}
