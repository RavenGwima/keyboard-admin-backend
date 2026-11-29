export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const { admin_device_id, role, days } = req.body || {};
  if (!admin_device_id || !role) {
    return res.status(400).json({ ok: false, error: 'Parameter admin_device_id dan role wajib diisi' });
  }

  const GIST_ID = 'e7aa1f4c4228b4168375bb6a180122b1';
  const GITHUB_PAT = process.env.GITHUB_PAT;

  if (!GITHUB_PAT) {
    return res.status(500).json({ ok: false, error: 'GITHUB_PAT belum diatur di Environment Variables Vercel' });
  }

  try {
    // 1. Ambil isi Gist GitHub saat ini
    const gistRes = await fetch(`https://api.github.com/gists/${GIST_ID}`, {
      headers: {
        Authorization: `token ${GITHUB_PAT}`,
        Accept: 'application/vnd.github.v3+json'
      }
    });

    if (!gistRes.ok) {
      return res.status(500).json({ ok: false, error: 'Gagal membaca Gist GitHub' });
    }

    const gistData = await gistRes.json();
    const filename = Object.keys(gistData.files)[0];
    const rawContent = gistData.files[filename].content.trim();

    // Deteksi apakah isi Gist berupa Base64 atau JSON biasa
    const isBase64 = !rawContent.startsWith('{');
    const jsonStr = isBase64
      ? Buffer.from(rawContent, 'base64').toString('utf-8')
      : rawContent;

    const config = JSON.parse(jsonStr);

    // 2. Verifikasi apakah admin_device_id benar-benar terdaftar sebagai ADMIN di Gist
    const devicesMap = config.devices || {};
    const ownerDevicesStr = config.owner_devices || '';
    const isAdminInDevices = devicesMap[admin_device_id]?.role === 'ADMIN';
    const isAdminInLegacy = ownerDevicesStr.includes(admin_device_id);

    if (!isAdminInDevices && !isAdminInLegacy) {
      return res.status(403).json({ ok: false, error: 'Akses ditolak: Perangkat bukan Admin!' });
    }

    // 3. Generate kode token acak yang rapi
    const prefixMap = {
      BASIC: 'VIP-BASIC',
      PRO: 'VIP-PRO',
      GMAIL_STORER: 'GMAIL',
      ADMIN: 'ADMIN'
    };
    const prefix = prefixMap[role] || 'TOKEN';
    const randomPart =
      Math.random().toString(36).substring(2, 6).toUpperCase() +
      Math.random().toString(36).substring(2, 6).toUpperCase();
    const newToken = `${prefix}-${randomPart}`;

    // 4. Simpan token baru ke objek tokens di dalam Gist
    if (!config.tokens) config.tokens = {};
    const validDays = Number(days) || 30;
    config.tokens[newToken] = {
      role: role,
      days: validDays,
      used_by: '',
      created_at: Date.now()
    };

    const updatedJsonStr = JSON.stringify(config, null, 2);
    const finalContent = isBase64
      ? Buffer.from(updatedJsonStr, 'utf-8').toString('base64')
      : updatedJsonStr;

    // 5. Update kembali ke Gist GitHub
    const patchRes = await fetch(`https://api.github.com/gists/${GIST_ID}`, {
      method: 'PATCH',
      headers: {
        Authorization: `token ${GITHUB_PAT}`,
        Accept: 'application/vnd.github.v3+json',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        files: {
          [filename]: { content: finalContent }
        }
      })
    });

    if (!patchRes.ok) {
      return res.status(500).json({ ok: false, error: 'Gagal menyimpan token ke Gist' });
    }

    return res.status(200).json({
      ok: true,
      token: newToken,
      role: role,
      days: validDays
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
}
