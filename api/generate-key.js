const fetch = require('node-fetch'); // atau gunakan fetch bawaan Node.js

export default async function handler(req, res) {
  // 1. Amankan dengan Secret Key Admin kamu sendiri agar tidak sembarangan diakses orang
  const adminSecret = req.headers['x-admin-secret'];
  if (adminSecret !== 'RVXXBOSS2026') {
    return res.status(401).json({ error: 'Unauthorized: Akses ditolak!' });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { newKey, tier } = req.body; // tier: "BASIC", "PRO", atau "GMAIL_STORER"
  if (!newKey || !tier) {
    return res.status(400).json({ error: 'Parameter kurang (newKey & tier wajib diisi)' });
  }

  const GIST_ID = 'e7aa1f4c4228b4168375bb6a180122b1'; // Gist ID kamu
  const GITHUB_PAT = process.env.GITHUB_PAT; // Diambil aman dari Vercel Environment Variables

  try {
    // 2. Ambil isi Gist saat ini
    const gistRes = await fetch(`https://api.github.com/gists/${GIST_ID}`, {
      headers: { Authorization: `token ${GITHUB_PAT}` }
    });
    const gistData = await gistRes.json();
    const filename = Object.keys(gistData.files)[0];
    let contentJson = JSON.parse(gistData.files[filename].content);

    // 3. Masukkan key baru ke dalam tokens_map
    if (!contentJson.tokens_map) contentJson.tokens_map = {};
    contentJson.tokens_map[newKey] = { tier: tier, bound_device: "" };

    // 4. Update Gist GitHub secara otomatis
    const updateRes = await fetch(`https://api.github.com/gists/${GIST_ID}`, {
      method: 'PATCH',
      headers: {
        Authorization: `token ${GITHUB_PAT}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        files: {
          [filename]: {
            content: JSON.stringify(contentJson, null, 2)
          }
        }
      })
    });

    if (updateRes.ok) {
      return res.status(200).json({ success: true, message: `Key ${newKey} berhasil digenerate ke Gist!` });
    } else {
      const errText = await updateRes.text();
      return res.status(500).json({ error: 'Gagal update Gist', details: errText });
    }
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
  {
  "scripts": {
    "build": "astro build",
    "dev": "astro dev"
  },
  "dependencies": {
    "astro": "^4.0.0"
  }
  }
}
