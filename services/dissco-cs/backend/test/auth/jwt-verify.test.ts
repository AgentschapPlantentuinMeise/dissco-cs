import { describe, expect, it } from 'vitest';
import { generateKeyPair, SignJWT, UnsecuredJWT } from 'jose';

import { verifyMadocToken } from '../../src/auth/jwt-verify.js';

const claims = { sub: 'urn:madoc:user:7', iss: 'urn:madoc:site:1', name: 'Volunteer', scope: 'site.admin' };

async function keyPair() {
  return generateKeyPair('RS256');
}

// expiresAt: a period from now ('1h') or a moment in seconds since 1970.
function signed(privateKey: CryptoKey, expiresAt: string | number = '1h', typ = 'JWT') {
  return new SignJWT(claims).setProtectedHeader({ alg: 'RS256', typ }).setIssuedAt().setExpirationTime(expiresAt).sign(privateKey);
}

describe('verifyMadocToken', () => {
  it("accepts a token signed with Madoc's key", async () => {
    const { publicKey, privateKey } = await keyPair();
    const payload = await verifyMadocToken(await signed(privateKey), publicKey);
    expect(payload).toMatchObject(claims);
  });

  it('rejects a token signed with another key', async () => {
    const madoc = await keyPair();
    const forger = await keyPair();
    expect(await verifyMadocToken(await signed(forger.privateKey), madoc.publicKey)).toBeNull();
  });

  it('rejects an expired token, beyond the one minute of clock tolerance', async () => {
    const { publicKey, privateKey } = await keyPair();
    const expired = Math.floor(Date.now() / 1000) - 120;
    expect(await verifyMadocToken(await signed(privateKey, expired), publicKey)).toBeNull();
  });

  it('rejects an unsigned token (alg none)', async () => {
    const { publicKey } = await keyPair();
    const unsigned = new UnsecuredJWT(claims).setIssuedAt().setExpirationTime('1h').encode();
    expect(await verifyMadocToken(unsigned, publicKey)).toBeNull();
  });

  it('rejects a token signed with a shared secret (HS256)', async () => {
    const { publicKey } = await keyPair();
    const secret = new TextEncoder().encode('a-secret-anyone-could-guess-1234');
    const hs256 = await new SignJWT(claims).setProtectedHeader({ alg: 'HS256', typ: 'JWT' }).setExpirationTime('1h').sign(secret);
    expect(await verifyMadocToken(hs256, publicKey)).toBeNull();
  });

  it('rejects a token without the JWT type header', async () => {
    const { publicKey, privateKey } = await keyPair();
    expect(await verifyMadocToken(await signed(privateKey, '1h', 'other'), publicKey)).toBeNull();
  });

  it('rejects text that is not a token', async () => {
    const { publicKey } = await keyPair();
    expect(await verifyMadocToken('not-a-token', publicKey)).toBeNull();
  });
});
