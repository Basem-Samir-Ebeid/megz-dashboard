// تخزين كائنات متوافق مع S3 (SigV4 يدوي فوق fetch — من غير أي مكتبات جديدة).
// مفعّل بس لو المتغيرات الأربعة موجودة كلها؛ غير كده isEnabled() بترجع false
// والنداءات بتتجاهل بهدوء (config-gated).
import crypto from 'crypto';

const cfg = () => ({
  endpoint: (process.env.STORAGE_S3_ENDPOINT || '').replace(/\/+$/, ''),
  bucket: process.env.STORAGE_S3_BUCKET || '',
  accessKey: process.env.STORAGE_S3_ACCESS_KEY || '',
  secretKey: process.env.STORAGE_S3_SECRET_KEY || '',
  region: process.env.STORAGE_S3_REGION || 'auto',
});

export function isEnabled() {
  const c = cfg();
  return !!(c.endpoint && c.bucket && c.accessKey && c.secretKey);
}

const hmac = (key, data) => crypto.createHmac('sha256', key).update(data).digest();
const sha256hex = (data) => crypto.createHash('sha256').update(data).digest('hex');

// بيحط كائن في الـbucket. بيرجع true عند النجاح، وfalse لو التخزين مش مفعّل.
export async function putObject(key, body, contentType = 'application/octet-stream') {
  if (!isEnabled()) return false;
  const c = cfg();
  const payload = Buffer.isBuffer(body) ? body : Buffer.from(String(body ?? ''), 'utf8');
  const now = new Date();
  const amzDate = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const dateStamp = amzDate.slice(0, 8);
  const url = `${c.endpoint}/${c.bucket}/${String(key).split('/').map(encodeURIComponent).join('/')}`;
  const payloadHash = sha256hex(payload);
  const headers = {
    'content-type': contentType,
    host: new URL(url).host,
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate,
  };
  const signedHeaders = Object.keys(headers).sort().join(';');
  const canonicalHeaders = Object.keys(headers).sort().map((k) => `${k}:${String(headers[k]).trim()}\n`).join('');
  const canonicalRequest = ['PUT', new URL(url).pathname, '', canonicalHeaders, signedHeaders, payloadHash].join('\n');
  const scope = `${dateStamp}/${c.region}/s3/aws4_request`;
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256hex(canonicalRequest)].join('\n');
  const kSigning = hmac(hmac(hmac(hmac(`AWS4${c.secretKey}`, dateStamp), c.region), 's3'), 'aws4_request');
  const signature = crypto.createHmac('sha256', kSigning).update(stringToSign).digest('hex');
  const res = await fetch(url, {
    method: 'PUT',
    headers: {
      ...headers,
      Authorization: `AWS4-HMAC-SHA256 Credential=${c.accessKey}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
    },
    body: payload,
  });
  if (!res.ok) throw new Error(`storage put failed: ${res.status}`);
  return true;
}
