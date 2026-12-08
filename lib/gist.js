const GIST_ID = (
  process.env.GIST_ID ||
  process.env.GITHUB_GIST_ID ||
  process.env.GISTID ||
  ""
).trim();

const GITHUB_TOKEN = (
  process.env.GITHUB_TOKEN ||
  process.env.GH_TOKEN ||
  process.env.GITHUB_GIST_TOKEN ||
  process.env.GIST_TOKEN ||
  ""
).trim();

const GIST_FILENAME = (
  process.env.GIST_FILENAME ||
  process.env.GIST_FILE ||
  "config.json"
).trim();

const FIFTEEN_DAYS_MS = 15 * 24 * 60 * 60 * 1000;

function buildGitHubHeaders(extra = {}) {
  if (!GITHUB_TOKEN) {
    throw new Error(
      "Token GitHub kosong di Vercel Environment Variables (pastikan GITHUB_TOKEN atau GH_TOKEN terisi lalu Redeploy)."
    );
  }
  if (!GIST_ID) {
    throw new Error(
      "GIST_ID kosong di Vercel Environment Variables (pastikan GIST_ID terisi lalu Redeploy)."
    );
  }

  return {
    Authorization: `token ${GITHUB_TOKEN}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "keyboard-admin-backend",
    ...extra
  };
}

export function getWibTodayKey() {
  const nowWib = new Date(Date.now() + 7 * 60 * 60 * 1000);
  return nowWib.toISOString().slice(0, 10);
}

export async function readGistConfig() {
  const res = await fetch(`https://api.github.com/gists/${GIST_ID}`, {
    headers: buildGitHubHeaders(),
    cache: "no-store"
  });

  if (!res.ok) {
    const errDetail = await res.text().catch(() => "");
    throw new Error(`Gagal membaca Gist (${res.status}): ${errDetail.slice(0, 140)}`);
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
    headers: buildGitHubHeaders({
      "Content-Type": "application/json"
    }),
    body: JSON.stringify({
      files: {
        [GIST_FILENAME]: {
          content: JSON.stringify(configObj, null, 2)
        }
      }
    })
  });

  if (!res.ok) {
    const errDetail = await res.text().catch(() => "");
    throw new Error(`Gagal menyimpan Gist (${res.status}): ${errDetail.slice(0, 140)}`);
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
