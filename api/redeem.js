export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const { token, device_id } = req.body || {};
  const cleanToken = (token || '').trim().toUpperCase();
  const cleanDeviceId = (device_id || '').trim();

  if (!cleanToken || !cleanDeviceId) {
    return res.status(400).json({ ok: false, error: 'Token dan Device ID wajib diisi' });
  }

  const GIST_ID = 'e7aa1f4c4228b4168375bb6a180122b1';
  const GITHUB_PAT = process.env.GITHUB_PAT;

  if (!GITHUB_PAT) {
    return res.status(500).json({ ok: false, error: 'GITHUB_PAT belum diatur di Vercel' });
  }

  try {
    const gistRes = await fetch(`https://api.github.com/gists/${GIST_ID}`, {
      headers: {
        Authorization: `token ${GITHUB_PAT}`,
        Accept: 'application/vnd.github.v3+json'
      }
    });

    if (!gistRes.ok) {
      return res.status(500).json({ ok: false, error: 'Gagal membaca database Gist' });
    }

    const gistData = await gistRes.json();
    const filename = Object.keys(gistData.files)[0];
    const rawContent = gistData.files[filename].content.trim();

    const isBase64 = !rawContent.startsWith('{');
    const jsonStr = isBase64
      ? Buffer.from(rawContent, 'base64').toString('utf-8')
      : rawContent;

    const config = JSON.parse(jsonStr);
    const tokensMap = config.tokens || {};

    // 1. Cek apakah token terdaftar
    if (!tokensMap[cleanToken]) {
      return res.status(404).json({ ok: false, error: 'Token tidak valid atau tidak ditemukan' });
    }

    const tokenData = tokensMap[cleanToken];

    // 2. Cek apakah sudah dipakai oleh perangkat lain
    if (tokenData.used_by && tokenData.used_by !== cleanDeviceId) {
      return res.status(403).json({
        ok: false,
        error: 'Token ini sudah digunakan dan terkunci di perangkat lain!'
      });
    }

    // 3. Hitung masa berlaku & kunci ke device_id ini
    const now = Date.now();
    const days = Number(tokenData.days) || 30;
    const expiresAt = tokenData.role === 'ADMIN' ? null : now + days * 24 * 60 * 60 * 1000;

    tokenData.used_by = cleanDeviceId;
    tokenData.redeemed_at = tokenData.redeemed_at || now;

    if (!config.devices) config.devices = {};
    config.devices[cleanDeviceId] = {
      role: tokenData.role,
      expires_at: expiresAt,
      token_used: cleanToken
    };

    // 4. Simpan perubahan ke Gist
    const updatedJsonStr = JSON.stringify(config, null, 2);
    const finalContent = isBase64
      ? Buffer.from(updatedJsonStr, 'utf-8').toString('base64')
      : updatedJsonStr;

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
      return res.status(500).json({ ok: false, error: 'Gagal menyimpan aktivasi ke server' });
    }

    return res.status(200).json({
      ok: true,
      role: tokenData.role,
      expires_at: expiresAt
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
}
