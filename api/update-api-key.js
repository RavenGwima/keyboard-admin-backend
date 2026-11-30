export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  try {
    const { admin_device_id, api_key, api_base } = req.body || {};
    if (!admin_device_id || !api_key) {
      return res.status(400).json({ ok: false, error: 'Data admin_device_id atau api_key tidak lengkap' });
    }

    const GIST_ID = process.env.GIST_ID;
    const GITHUB_TOKEN = process.env.GITHUB_TOKEN;
    const GIST_FILENAME = process.env.GIST_FILENAME || 'config.json';

    // 1. Ambil isi Gist saat ini dari GitHub API
    const gistRes = await fetch(`https://api.github.com/gists/${GIST_ID}`, {
      headers: {
        Authorization: `Bearer ${GITHUB_TOKEN}`,
        Accept: 'application/vnd.github+json',
      },
    });

    if (!gistRes.ok) {
      return res.status(500).json({ ok: false, error: 'Gagal membaca Gist dari GitHub' });
    }

    const gistData = await gistRes.json();
    const targetFile = gistData.files[GIST_FILENAME] || Object.values(gistData.files)[0];
    const currentConfig = JSON.parse(targetFile.content || '{}');

    // 2. Verifikasi apakah device_id pengirim terdaftar sebagai ADMIN di Gist
    const devices = currentConfig.devices || {};
    const senderDevice = devices[admin_device_id];
    const isAdminEnv = process.env.ADMIN_DEVICE_ID && process.env.ADMIN_DEVICE_ID === admin_device_id;

    if ((!senderDevice || senderDevice.role !== 'ADMIN') && !isAdminEnv) {
      return res.status(403).json({ ok: false, error: 'Akses ditolak: Device bukan Admin' });
    }

    // 3. Update api_key (dan api_base jika dikirim) di dalam JSON Gist
    currentConfig.api_key = api_key.trim();
    if (api_base && api_base.trim()) {
      currentConfig.api_base = api_base.trim().replace(/\/+$/, '');
    }
    currentConfig.api_updated_at = new Date().toISOString();

    // 4. PATCH kembali ke GitHub Gist
    const updateRes = await fetch(`https://api.github.com/gists/${GIST_ID}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${GITHUB_TOKEN}`,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        files: {
          [targetFile.filename]: {
            content: JSON.stringify(currentConfig, null, 2),
          },
        },
      }),
    });

    if (!updateRes.ok) {
      return res.status(500).json({ ok: false, error: 'Gagal menyimpan perubahan ke GitHub Gist' });
    }

    return res.status(200).json({ ok: true, message: 'API Key berhasil diperbarui di Gist' });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || 'Internal Server Error' });
  }
}
