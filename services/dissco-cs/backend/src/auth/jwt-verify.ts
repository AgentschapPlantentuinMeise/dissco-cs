import { readFileSync, statSync } from 'node:fs';
import { errors, importSPKI, jwtVerify, JWTPayload } from 'jose';

// The same check Madoc's own auth server makes for the gateway (madoc-ts
// utility/verify-signed-token.ts): RS256 with Madoc's public key, header typ JWT, one minute of
// clock tolerance. Madoc keeps no list of revoked tokens, so a valid signature that has not expired
// is all there is to check.
export async function verifyMadocToken(token: string, key: CryptoKey): Promise<JWTPayload | null> {
  try {
    const { payload } = await jwtVerify(token, key, { algorithms: ['RS256'], typ: 'JWT', clockTolerance: '1 min' });
    return payload;
  } catch (err) {
    // A bad, forged or expired token: the request is treated as anonymous. Anything else is a bug.
    if (err instanceof errors.JOSEError) {
      return null;
    }
    throw err;
  }
}

let cachedKey: { path: string; mtimeMs: number; key: CryptoKey } | null = null;

// Read again when the file changes: Madoc makes a new key pair when it finds the old one invalid.
// In Docker only the file is mounted, and a new file is not seen through that mount: after a new
// key pair, restart this service.
export async function madocPublicKey(path: string): Promise<CryptoKey> {
  const { mtimeMs } = statSync(path);
  if (cachedKey?.path === path && cachedKey.mtimeMs === mtimeMs) {
    return cachedKey.key;
  }

  const key = await importSPKI(readFileSync(path, 'utf8'), 'RS256');
  cachedKey = { path, mtimeMs, key };
  return key;
}
