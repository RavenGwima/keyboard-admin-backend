export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const deviceId = (req.query?.device || '').trim();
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
      return res.status(500).json({ ok: false, error: 'Gagal mengambil konfigurasi dari Gist' });
    }

    const gistData = await gistRes.json();
    const filename = Object.keys(gistData.files)[0];
    const rawContent = gistData.files[filename].content.trim();

    const isBase64 = !rawContent.startsWith('{');
    const jsonStr = isBase64
      ? Buffer.from(rawContent, 'base64').toString('utf-8')
      : rawContent;

    const config = JSON.parse(jsonStr);

    // Tentukan role perangkat
    let role = 'NONE';
    let expiresAt = null;
    const now = Date.now();

    const devicesMap = config.devices || {};
    const ownerDevicesStr = config.owner_devices || '';

    if (deviceId && ownerDevicesStr.includes(deviceId)) {
      role = 'ADMIN';
    } else if (deviceId && devicesMap[deviceId]) {
      const devInfo = devicesMap[deviceId];
      if (devInfo.role === 'ADMIN') {
        role = 'ADMIN';
      } else if (devInfo.expires_at && now > devInfo.expires_at) {
        role = 'NONE'; // Sudah kedaluwarsa
      } else {
        role = devInfo.role || 'NONE';
        expiresAt = devInfo.expires_at || null;
      }
    }

    return res.status(200).json({
      ok: true,
      api_base: config.api_base || 'https://router.bangunweb.com/v1',
      api_key: config.api_key || '',
      daily_token_limit: config.daily_token_limit || 5000,
      role: role,
      expires_at: expiresAt
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
}
