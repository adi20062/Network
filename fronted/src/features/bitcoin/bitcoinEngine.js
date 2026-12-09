/**
 * NETPROTOCOL EXPLORER — Deterministic Bitcoin Cryptography, Transaction, Merkle, PoW & Consensus Engine.
 * EDUCATIONAL SIMULATION MODE ONLY. Never collects real wallet keys or broadcasts to Bitcoin mainnet.
 */

// ---------------------------------------------------------------------------
// 1. Real FIPS 180-4 SHA-256 & Double SHA-256 (SHA256d)
// ---------------------------------------------------------------------------
const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

export function bytesToHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function hexToBytes(hex) {
  const clean = String(hex).replace(/\s+/g, '').toLowerCase();
  if (clean.length % 2 !== 0 || !/^[0-9a-f]*$/.test(clean)) {
    throw new Error('Invalid hexadecimal string.');
  }
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function reverseHexBytes(hex) {
  const bytes = hexToBytes(hex);
  bytes.reverse();
  return bytesToHex(bytes);
}

export function toBytes(input) {
  if (input instanceof Uint8Array) return input;
  return new TextEncoder().encode(String(input ?? ''));
}

export function sha256Bytes(input) {
  const msg = toBytes(input);
  const bitLen = msg.length * 8;
  const paddedLen = Math.ceil((msg.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(msg, 0);
  padded[msg.length] = 0x80;

  const view = new DataView(padded.buffer);
  const hi = Math.floor(bitLen / 0x100000000);
  const lo = bitLen >>> 0;
  view.setUint32(paddedLen - 8, hi, false);
  view.setUint32(paddedLen - 4, lo, false);

  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);
  const W = new Uint32Array(64);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let t = 0; t < 16; t += 1) {
      W[t] = view.getUint32(offset + t * 4, false);
    }
    for (let t = 16; t < 64; t += 1) {
      const s0 = ((W[t - 15] >>> 7) | (W[t - 15] << 25)) ^ ((W[t - 15] >>> 18) | (W[t - 15] << 14)) ^ (W[t - 15] >>> 3);
      const s1 = ((W[t - 2] >>> 17) | (W[t - 2] << 15)) ^ ((W[t - 2] >>> 19) | (W[t - 2] << 13)) ^ (W[t - 2] >>> 10);
      W[t] = (W[t - 16] + s0 + W[t - 7] + s1) >>> 0;
    }

    let [a, b, c, d, e, f, g, h] = H;
    for (let t = 0; t < 64; t += 1) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[t] + W[t]) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    H[0] = (H[0] + a) >>> 0;
    H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0;
    H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0;
    H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0;
    H[7] = (H[7] + h) >>> 0;
  }

  const digest = new Uint8Array(32);
  const outView = new DataView(digest.buffer);
  for (let i = 0; i < 8; i += 1) {
    outView.setUint32(i * 4, H[i], false);
  }
  return digest;
}

export function sha256Hex(input) {
  return bytesToHex(sha256Bytes(input));
}

export function doubleSha256Bytes(input) {
  return sha256Bytes(sha256Bytes(input));
}

export function doubleSha256Hex(input) {
  return bytesToHex(doubleSha256Bytes(input));
}

// ---------------------------------------------------------------------------
// 2. Real secp256k1 Elliptic Curve + Educational BIP 340 Schnorr Signing
// ---------------------------------------------------------------------------
const SECP_P = 0xfffffffffffffffffffffffffffffffffffffffffffffffffffffffefffffc2fn;
const SECP_N = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;
const SECP_GX = 0x79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798n;
const SECP_GY = 0x483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8n;

function mod(a, m) {
  const res = a % m;
  return res >= 0n ? res : res + m;
}

function modPow(base, exp, modulus) {
  let result = 1n;
  let b = mod(base, modulus);
  let e = exp;
  while (e > 0n) {
    if (e & 1n) result = mod(result * b, modulus);
    b = mod(b * b, modulus);
    e >>= 1n;
  }
  return result;
}

function modInv(a, m) {
  return modPow(a, m - 2n, m);
}

function pointAdd(p1, p2) {
  if (!p1) return p2;
  if (!p2) return p1;
  if (p1.x === p2.x) {
    if (p1.y !== p2.y) return null;
    const lam = mod(3n * p1.x * p1.x * modInv(2n * p1.y, SECP_P), SECP_P);
    const x3 = mod(lam * lam - 2n * p1.x, SECP_P);
    const y3 = mod(lam * (p1.x - x3) - p1.y, SECP_P);
    return { x: x3, y: y3 };
  }
  const lam = mod((p2.y - p1.y) * modInv(p2.x - p1.x, SECP_P), SECP_P);
  const x3 = mod(lam * lam - p1.x - p2.x, SECP_P);
  const y3 = mod(lam * (p1.x - x3) - p1.y, SECP_P);
  return { x: x3, y: y3 };
}

function pointMul(k, pt = { x: SECP_GX, y: SECP_GY }) {
  let acc = null;
  let cur = pt;
  let n = mod(k, SECP_N);
  while (n > 0n) {
    if (n & 1n) acc = pointAdd(acc, cur);
    cur = pointAdd(cur, cur);
    n >>= 1n;
  }
  return acc;
}

function bigIntTo32BytesHex(val) {
  return mod(val, SECP_P).toString(16).padStart(64, '0');
}

function taggedHash(tag, msgBytes) {
  const tagHash = sha256Bytes(tag);
  const combined = new Uint8Array(64 + msgBytes.length);
  combined.set(tagHash, 0);
  combined.set(tagHash, 32);
  combined.set(msgBytes, 64);
  return sha256Bytes(combined);
}

export function generateEducationalKeypair(seedInput = '') {
  const entropyHex = seedInput
    ? sha256Hex(`netprotocol-edu-key:${seedInput}`)
    : bytesToHex(globalThis.crypto.getRandomValues(new Uint8Array(32)));
  let d = mod(BigInt(`0x${entropyHex}`), SECP_N - 1n) + 1n;
  let pub = pointMul(d);
  // BIP340: enforce even y coordinate
  if ((pub.y & 1n) === 1n) {
    d = SECP_N - d;
    pub = pointMul(d);
  }
  const privHex = d.toString(16).padStart(64, '0');
  const pubXHex = bigIntTo32BytesHex(pub.x);
  const compressedPubHex = `02${pubXHex}`;
  return {
    privateKeyHex: privHex,
    publicKeyXOnlyHex: pubXHex,
    compressedPublicKeyHex: compressedPubHex,
    eduTaprootLabel: `tb1p${sha256Hex(pubXHex).slice(0, 38)}`,
  };
}

export function schnorrSignEducational(messageText, privateKeyHex) {
  const d0 = BigInt(`0x${privateKeyHex}`);
  let P = pointMul(d0);
  const d = (P.y & 1n) === 0n ? d0 : SECP_N - d0;
  P = pointMul(d);
  const pxHex = bigIntTo32BytesHex(P.x);
  const msgHash = sha256Bytes(messageText);

  const kSeed = taggedHash('BIP0340/nonce', hexToBytes(d.toString(16).padStart(64, '0') + pxHex + bytesToHex(msgHash)));
  const k0 = mod(BigInt(`0x${bytesToHex(kSeed)}`), SECP_N - 1n) + 1n;
  const R = pointMul(k0);
  const k = (R.y & 1n) === 0n ? k0 : SECP_N - k0;
  const rxHex = bigIntTo32BytesHex(R.x);

  const eBytes = taggedHash('BIP0340/challenge', hexToBytes(rxHex + pxHex + bytesToHex(msgHash)));
  const e = mod(BigInt(`0x${bytesToHex(eBytes)}`), SECP_N);
  const s = mod(k + e * d, SECP_N);

  return `${rxHex}${s.toString(16).padStart(64, '0')}`;
}

export function schnorrVerifyEducational(messageText, signatureHex, pubXOnlyHex) {
  try {
    if (!/^[0-9a-f]{128}$/i.test(signatureHex) || !/^[0-9a-f]{64}$/i.test(pubXOnlyHex)) {
      return false;
    }
    const rx = BigInt(`0x${signatureHex.slice(0, 64)}`);
    const s = BigInt(`0x${signatureHex.slice(64, 128)}`);
    const px = BigInt(`0x${pubXOnlyHex}`);
    if (rx >= SECP_P || s >= SECP_N || px >= SECP_P) return false;

    const c = mod(px * px * px + 7n, SECP_P);
    let y = modPow(c, (SECP_P + 1n) / 4n, SECP_P);
    if (mod(y * y, SECP_P) !== c) return false;
    if ((y & 1n) === 1n) y = SECP_P - y;
    const P = { x: px, y };

    const msgHash = sha256Bytes(messageText);
    const eBytes = taggedHash('BIP0340/challenge', hexToBytes(signatureHex.slice(0, 64) + pubXOnlyHex.toLowerCase() + bytesToHex(msgHash)));
    const e = mod(BigInt(`0x${bytesToHex(eBytes)}`), SECP_N);

    const sG = pointMul(s);
    const eP = pointMul(e, P);
    const negEP = { x: eP.x, y: SECP_P - eP.y };
    const R = pointAdd(sG, negEP);
    if (!R || (R.y & 1n) === 1n || R.x !== rx) return false;
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// 3. Transaction Serialization, SegWit Weight & UTXO Builder
// ---------------------------------------------------------------------------
function uint32LEHex(n) {
  const buf = new ArrayBuffer(4);
  new DataView(buf).setUint32(0, n >>> 0, true);
  return bytesToHex(new Uint8Array(buf));
}

function uint64LEHex(bigintVal) {
  let v = BigInt(bigintVal);
  const out = new Uint8Array(8);
  for (let i = 0; i < 8; i += 1) {
    out[i] = Number(v & 0xffn);
    v >>= 8n;
  }
  return bytesToHex(out);
}

function varIntHex(len) {
  return len.toString(16).padStart(2, '0');
}

export function buildAndSerializeSegwitTx({
  selectedUtxos = [],
  recipientAddress = 'tb1qrecipient000000000000000000000000',
  sendSats = 0,
  feeRateSatVb = 12,
  changeAddress = 'tb1qchange00000000000000000000000000',
  rbfEnabled = true,
  signatureHex = '',
  pubKeyHex = '02' + '11'.repeat(32),
}) {
  if (!Array.isArray(selectedUtxos) || selectedUtxos.length === 0) {
    return { valid: false, error: 'Select at least one UTXO input to fund this transaction.' };
  }

  // Prevent duplicate input outpoints
  const seen = new Set();
  for (const u of selectedUtxos) {
    const key = `${u.txid}:${u.vout}`;
    if (seen.has(key)) {
      return { valid: false, error: `Duplicate UTXO input detected (${key}).` };
    }
    seen.add(key);
  }

  const cleanSend = Math.floor(Number(sendSats));
  const cleanRate = Math.max(1, Math.floor(Number(feeRateSatVb)));
  if (!Number.isFinite(cleanSend) || cleanSend <= 0) {
    return { valid: false, error: 'Payment amount must be greater than 0 satoshis.' };
  }

  const totalInputSats = selectedUtxos.reduce((acc, u) => acc + Math.floor(Number(u.amountSats || 0)), 0);
  // Estimate P2WPKH vbytes (~11 overhead + 68/input + 31/output)
  const estVBytesWithChange = Math.ceil(11 + selectedUtxos.length * 68 + 2 * 31);
  const feeSats = estVBytesWithChange * cleanRate;
  const changeSats = totalInputSats - cleanSend - feeSats;

  if (changeSats < 0) {
    return {
      valid: false,
      error: `Insufficient funds: inputs (${totalInputSats} sats) < payment (${cleanSend} sats) + fee (${feeSats} sats).`,
    };
  }

  const outputs = [{ address: recipientAddress, amountSats: cleanSend, scriptPubKey: `0014${sha256Hex(recipientAddress).slice(0, 40)}` }];
  if (changeSats >= 546) {
    outputs.push({ address: changeAddress, amountSats: changeSats, scriptPubKey: `0014${sha256Hex(changeAddress).slice(0, 40)}`, isChange: true });
  }

  const versionHex = uint32LEHex(2);
  const sequence = rbfEnabled ? 0xfffffffd : 0xffffffff;
  const sequenceHex = uint32LEHex(sequence);
  const locktimeHex = uint32LEHex(0);

  let inputsHex = varIntHex(selectedUtxos.length);
  for (const u of selectedUtxos) {
    const txidClean = String(u.txid || 'aa'.repeat(32)).padStart(64, '0').slice(0, 64);
    inputsHex += reverseHexBytes(txidClean) + uint32LEHex(Number(u.vout || 0)) + '00' + sequenceHex;
  }

  let outputsHex = varIntHex(outputs.length);
  for (const o of outputs) {
    const spkBytes = o.scriptPubKey.length / 2;
    outputsHex += uint64LEHex(o.amountSats) + varIntHex(spkBytes) + o.scriptPubKey;
  }

  const legacySerializedHex = versionHex + inputsHex + outputsHex + locktimeHex;
  const sigItem = signatureHex || '30'.repeat(64);
  const sigItemBytes = varIntHex(sigItem.length / 2) + sigItem;
  const pubItemBytes = varIntHex(pubKeyHex.length / 2) + pubKeyHex;
  let witnessHex = '';
  for (let i = 0; i < selectedUtxos.length; i += 1) {
    witnessHex += '02' + sigItemBytes + pubItemBytes;
  }

  const witnessSerializedHex = versionHex + '0001' + inputsHex + outputsHex + witnessHex + locktimeHex;

  const baseBytes = legacySerializedHex.length / 2;
  const totalBytes = witnessSerializedHex.length / 2;
  const witnessBytes = totalBytes - baseBytes;
  const weightUnits = baseBytes * 3 + totalBytes;
  const vsize = Math.ceil(weightUnits / 4);

  const txid = reverseHexBytes(doubleSha256Hex(hexToBytes(legacySerializedHex)));
  const wtxid = reverseHexBytes(doubleSha256Hex(hexToBytes(witnessSerializedHex)));

  return {
    valid: true,
    txid,
    wtxid,
    version: 2,
    locktime: 0,
    rbfSignaled: rbfEnabled,
    totalInputSats,
    sendSats: cleanSend,
    changeSats: changeSats >= 546 ? changeSats : 0,
    feeSats: changeSats >= 546 ? feeSats : totalInputSats - cleanSend,
    actualFeeRate: Number(((changeSats >= 546 ? feeSats : totalInputSats - cleanSend) / vsize).toFixed(2)),
    baseBytes,
    witnessBytes,
    totalBytes,
    weightUnits,
    vsize,
    outputs,
    legacySerializedHex,
    witnessSerializedHex,
  };
}

// ---------------------------------------------------------------------------
// 4. Merkle Tree Builder & Inclusion Proof Verifier
// ---------------------------------------------------------------------------
export function buildMerkleTree(txidsDisplayOrder = []) {
  if (!Array.isArray(txidsDisplayOrder) || txidsDisplayOrder.length === 0) {
    return { root: '00'.repeat(32), levels: [] };
  }

  let current = txidsDisplayOrder.map((id) => ({
    hash: reverseHexBytes(String(id).padStart(64, '0').slice(0, 64)),
    display: String(id).padStart(64, '0').slice(0, 64),
  }));

  const levels = [current.map((n) => n.display)];

  while (current.length > 1) {
    const working = [...current];
    if (working.length % 2 === 1) {
      working.push(working[working.length - 1]);
    }
    const next = [];
    for (let i = 0; i < working.length; i += 2) {
      const combined = hexToBytes(working[i].hash + working[i + 1].hash);
      const parentInternal = bytesToHex(doubleSha256Bytes(combined));
      next.push({
        hash: parentInternal,
        display: reverseHexBytes(parentInternal),
      });
    }
    current = next;
    levels.push(current.map((n) => n.display));
  }

  return {
    root: current[0].display,
    levels,
  };
}

export function getMerkleProof(txidsDisplayOrder = [], targetIndex = 0) {
  if (!txidsDisplayOrder.length || targetIndex < 0 || targetIndex >= txidsDisplayOrder.length) {
    return [];
  }
  let level = txidsDisplayOrder.map((id) => reverseHexBytes(String(id).padStart(64, '0').slice(0, 64)));
  let idx = targetIndex;
  const proof = [];

  while (level.length > 1) {
    const working = level.length % 2 === 1 ? [...level, level[level.length - 1]] : [...level];
    const isRightNode = idx % 2 === 1;
    const siblingIdx = isRightNode ? idx - 1 : idx + 1;
    proof.push({
      position: isRightNode ? 'left' : 'right',
      siblingInternalHex: working[siblingIdx],
      siblingDisplayHex: reverseHexBytes(working[siblingIdx]),
    });

    const next = [];
    for (let i = 0; i < working.length; i += 2) {
      next.push(bytesToHex(doubleSha256Bytes(hexToBytes(working[i] + working[i + 1]))));
    }
    level = next;
    idx = Math.floor(idx / 2);
  }
  return proof;
}

export function verifyMerkleProof(txidDisplay, proof, expectedRootDisplay) {
  let acc = reverseHexBytes(txidDisplay);
  for (const step of proof) {
    const combined =
      step.position === 'left'
        ? hexToBytes(step.siblingInternalHex + acc)
        : hexToBytes(acc + step.siblingInternalHex);
    acc = bytesToHex(doubleSha256Bytes(combined));
  }
  return reverseHexBytes(acc).toLowerCase() === expectedRootDisplay.toLowerCase();
}

// ---------------------------------------------------------------------------
// 5. Block Header 80-Byte Serialization, Target Comparison, PoW & Chainwork
// ---------------------------------------------------------------------------
export function serializeBlockHeader({
  version = 0x20000000,
  prevBlockHash = '00'.repeat(32),
  merkleRoot = '00'.repeat(32),
  timestamp = 1700000000,
  nBits = 0x207fffff,
  nonce = 0,
}) {
  return (
    uint32LEHex(version) +
    reverseHexBytes(prevBlockHash.padStart(64, '0').slice(0, 64)) +
    reverseHexBytes(merkleRoot.padStart(64, '0').slice(0, 64)) +
    uint32LEHex(timestamp) +
    uint32LEHex(nBits) +
    uint32LEHex(nonce)
  );
}

export function compactBitsToTarget(nBits) {
  const exp = (nBits >>> 24) & 0xff;
  const mant = BigInt(nBits & 0x007fffff);
  if (exp <= 3) {
    return mant >> BigInt(8 * (3 - exp));
  }
  return mant << BigInt(8 * (exp - 3));
}

export function hashMeetsTarget(blockHashDisplayHex, targetBigInt) {
  return BigInt(`0x${blockHashDisplayHex}`) <= targetBigInt;
}

export function mineHeaderRange({
  headerFields,
  targetLeadingHexZeroes = 2,
  startNonce = 0,
  maxAttempts = 5000,
}) {
  const prefix = '0'.repeat(Math.max(1, Math.min(6, targetLeadingHexZeroes)));
  let nonce = startNonce >>> 0;
  let attempts = 0;

  while (attempts < maxAttempts) {
    const headerHex = serializeBlockHeader({ ...headerFields, nonce });
    const hashDisplay = reverseHexBytes(doubleSha256Hex(hexToBytes(headerHex)));
    attempts += 1;
    if (hashDisplay.startsWith(prefix)) {
      return {
        found: true,
        nonce,
        attempts,
        headerHex,
        blockHash: hashDisplay,
      };
    }
    nonce = (nonce + 1) >>> 0;
  }

  const lastHeaderHex = serializeBlockHeader({ ...headerFields, nonce: Math.max(0, nonce - 1) });
  return {
    found: false,
    nonce: Math.max(0, nonce - 1),
    attempts,
    headerHex: lastHeaderHex,
    blockHash: reverseHexBytes(doubleSha256Hex(hexToBytes(lastHeaderHex))),
  };
}

export function blockSubsidySats(height) {
  const h = Math.max(0, Math.floor(Number(height)));
  const halvings = Math.floor(h / 210000);
  if (halvings >= 33) return 0;
  return Number(50_0000_0000n >> BigInt(halvings));
}

export function computeBlockWork(targetBigInt) {
  if (targetBigInt <= 0n) return 0n;
  const TWO_256 = 1n << 256n;
  return TWO_256 / (targetBigInt + 1n);
}
