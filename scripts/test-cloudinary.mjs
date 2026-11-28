import crypto from 'crypto';
import fs from 'fs';

// Read .env.local
try {
  const content = fs.readFileSync('.env.local', 'utf-8');
  content.split('\n').forEach((line) => {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
      const idx = trimmed.indexOf('=');
      const key = trimmed.slice(0, idx).trim();
      const val = trimmed.slice(idx + 1).trim();
      if (!process.env[key]) {
        process.env[key] = val;
      }
    }
  });
} catch (e) {
  console.warn('Could not read .env.local:', e.message);
}

const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();
const uploadPreset = process.env.CLOUDINARY_UPLOAD_PRESET?.trim();

console.log('----------------------------------------------------');
console.log('☁️  TraverseBD Cloudinary Storage Diagnostic');
console.log('----------------------------------------------------');
console.log('CLOUDINARY_CLOUD_NAME:', cloudName ? `✅ Set (${cloudName})` : '❌ Missing');
console.log('CLOUDINARY_API_KEY   :', apiKey ? `✅ Set (${apiKey.substring(0, 5)}...)` : '❌ Missing');
console.log('CLOUDINARY_API_SECRET:', apiSecret ? `✅ Set (***${apiSecret.slice(-4)})` : '❌ Missing');
console.log('CLOUDINARY_UPLOAD_PRESET:', uploadPreset ? `✅ Set (${uploadPreset})` : 'ℹ️ (Empty - using API Key + Secret signature)');

if (!cloudName || !apiKey || !apiSecret) {
  console.error('\n❌ Missing required Cloudinary credentials in .env.local.');
  console.log('Please configure CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.');
  process.exit(1);
}

// 1x1 transparent PNG buffer
const tinyPngBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
const mimeType = 'image/png';
const folder = 'traversebd_test';

const timestamp = Math.floor(Date.now() / 1000);
const paramsToSign = {
  folder,
  timestamp,
};

const sortedKeys = Object.keys(paramsToSign).sort();
const serialized = sortedKeys.map((key) => `${key}=${paramsToSign[key]}`).join('&');
const signature = crypto.createHash('sha1').update(`${serialized}${apiSecret}`).digest('hex');

const formData = new FormData();
formData.append('file', `data:${mimeType};base64,${tinyPngBase64}`);
formData.append('api_key', apiKey);
formData.append('timestamp', String(timestamp));
formData.append('folder', folder);
formData.append('signature', signature);

const endpoint = `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`;
console.log('\nTesting live image upload to Cloudinary...');

try {
  const res = await fetch(endpoint, {
    method: 'POST',
    body: formData,
  });

  const data = await res.json();
  if (!res.ok || data.error) {
    console.error('❌ Cloudinary Upload Error:', data.error);
    process.exit(1);
  }

  console.log('✅ SUCCESS: Image successfully uploaded to Cloudinary CDN!');
  console.log('🔗 CDN URL  :', data.secure_url || data.url);
  console.log('📁 Public ID:', data.public_id);
  console.log('📐 Dimensions:', `${data.width}x${data.height} (${data.format})`);

  // Clean up test image
  const delTimestamp = Math.floor(Date.now() / 1000);
  const delParams = {
    public_id: data.public_id,
    timestamp: delTimestamp,
  };
  const delSorted = Object.keys(delParams).sort();
  const delSerialized = delSorted.map((k) => `${k}=${delParams[k]}`).join('&');
  const delSig = crypto.createHash('sha1').update(`${delSerialized}${apiSecret}`).digest('hex');

  const delForm = new FormData();
  delForm.append('public_id', data.public_id);
  delForm.append('api_key', apiKey);
  delForm.append('timestamp', String(delTimestamp));
  delForm.append('signature', delSig);

  const destroyEndpoint = `https://api.cloudinary.com/v1_1/${cloudName}/image/destroy`;
  await fetch(destroyEndpoint, {
    method: 'POST',
    body: delForm,
  });
  console.log('🧹 Cleaned up temporary test file from CDN.');
  console.log('\n✨ Cloudinary is completely operational and ready for production!');
} catch (err) {
  console.error('❌ Network/Request error:', err.message);
  process.exit(1);
}
