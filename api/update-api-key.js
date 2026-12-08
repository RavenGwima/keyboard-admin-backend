import { readGistConfig, writeGistConfig, isAdminDevice } from "../lib/gist.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "Method not allowed" });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const adminDeviceId = String(body.admin_device_id || "").trim();
    const apiKey = String(body.api_key || "").trim();
    const apiBase = String(body.api_base || "").trim();

    const config = await readGistConfig();
    if (!isAdminDevice(config, adminDeviceId)) {
      return res.status(403).json({ ok: false, error: "Akses ditolak: Bukan perangkat Admin." });
    }

    if (apiKey.length < 8) {
      return res.status(400).json({ ok: false, error: "API Key tidak valid." });
    }

    config.api_key = apiKey;
    if (apiBase) {
      config.api_base = apiBase.replace(/\/+$/, "");
    }

    await writeGistConfig(config);

    return res.status(200).json({
      ok: true,
      server_time: Date.now(),
      message: "API Key & Gateway berhasil diperbarui di GitHub Gist!"
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
}
