const GIST_ID = process.env.GIST_ID;
const GITHUB_TOKEN = process.env.GITHUB_TOKEN;
const GIST_FILENAME = process.env.GIST_FILENAME || "config.json";
const FIFTEEN_DAYS_MS = 15 * 24 * 60 * 60 * 1000;

export function getWibTodayKey() {
  const nowWib = new Date(Date.now() + 7 * 60 * 60 * 1000);
  return nowWib.toISOString().slice(0, 10);
}

export async function readGistConfig() {
  const res = await fetch(`https://api.github.com/gists/${GIST_ID}`, {
    headers: {
      Authorization: `Bearer ${GITHUB_TOKEN}`,
      Accept: "application/vnd.github+json",
      "User-Agent": "keyboard-admin-backend"
    },
    cache: "no-store"
  });

  if (!res.ok) {
    throw new Error(`Gagal membaca Gist (${res.status})`);
  }

  const gist = await res.json();
  const fileObj = gist.files?.[GIST_FILENAME] || Object.values(gist.files || {})[0];
  const rawContent = fileObj?.content || "{}";
  const parsed = JSON.parse(rawContent);

  if (!parsed.devices) parsed.devices = {};
  if (!parsed.tokens) parsed.tokens = {};
  if (!parsed.device_usage) parsed.device_usage = {};
  return parsed;
}

export async function writeGistConfig(configObj) {
  const res = await fetch(`https://api.github.com/gists/${GIST_ID}`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${GITHUB_TOKEN}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
      "User-Agent": "keyboard-admin-backend"
    },
    body: JSON.stringify({
      files: {
        [GIST_FILENAME]: {
          content: JSON.stringify(configObj, null, 2)
        }
      }
    })
  });

  if (!res.ok) {
    throw new Error(`Gagal menyimpan Gist (${res.status})`);
  }
}

export function isAdminDevice(config, deviceId) {
  if (!deviceId) return false;
  const dev = config.devices?.[deviceId];
  return dev?.role === "ADMIN";
}

export function normalizeDeviceUsage(config, deviceId, dayKey) {
  const now = Date.now();
  const today = dayKey || getWibTodayKey();
  const existing = config.device_usage[deviceId] || {
    free_cycle_start: now,
    used_free_cycle: 0,
    day_key: today,
    used_today: 0,
    used_gmail_pool: 0
  };

  if (!existing.free_cycle_start || now - existing.free_cycle_start >= FIFTEEN_DAYS_MS) {
    existing.free_cycle_start = now;
    existing.used_free_cycle = 0;
  }
  if (existing.day_key !== today) {
    existing.day_key = today;
    existing.used_today = 0;
  }

  config.device_usage[deviceId] = existing;
  return existing;
}
