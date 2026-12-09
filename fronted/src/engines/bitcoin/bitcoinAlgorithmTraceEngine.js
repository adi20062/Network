/**
 * Unified Bitcoin Algorithm Execution Trace Generators for 3D & 2D Labs.
 * Uses real calculations from bitcoinEngine.js and outputs structured events + 3D layout metadata.
 */
import {
  buildAndSerializeSegwitTx,
  buildMerkleTree,
  doubleSha256Hex,
  generateEducationalKeypair,
  getMerkleProof,
  hexToBytes,
  mineHeaderRange,
  reverseHexBytes,
  schnorrSignEducational,
  schnorrVerifyEducational,
  serializeBlockHeader,
  sha256Hex,
  verifyMerkleProof,
} from '../../features/bitcoin/bitcoinEngine.js';

export function buildMerkleTrace(transactions = [], targetLeafIdx = 0) {
  const safeList = transactions.length > 0 ? transactions : ['Coinbase -> Miner (3.125 BTC)', 'Alice -> Bob (0.05 BTC)'];
  const txids = safeList.map((t) => sha256Hex(t));
  const tree = buildMerkleTree(txids);
  const clampedIdx = Math.max(0, Math.min(txids.length - 1, targetLeafIdx));
  const proof = getMerkleProof(txids, clampedIdx);
  const proofValid = verifyMerkleProof(txids[clampedIdx], proof, tree.root);

  const nodes = [];
  const edges = [];
  const proofSet = new Set(proof.map((p) => p.siblingDisplayHex));

  tree.levels.forEach((levelHashes, lvlIdx) => {
    const y = -2.2 + lvlIdx * 1.45;
    const count = levelHashes.length;
    levelHashes.forEach((hash, idx) => {
      const x = count === 1 ? 0 : (idx - (count - 1) / 2) * (6.8 / Math.max(1, count - 1));
      const id = `m_${lvlIdx}_${idx}`;
      const isSelectedLeaf = lvlIdx === 0 && idx === clampedIdx;
      const isProofSibling = proofSet.has(hash);
      const isRoot = lvlIdx === tree.levels.length - 1;
      nodes.push({
        id,
        level: lvlIdx,
        index: idx,
        hash,
        label: isRoot ? `ROOT: ${hash.slice(0, 8)}` : lvlIdx === 0 ? `TX${idx + 1}: ${hash.slice(0, 8)}` : `H(${lvlIdx},${idx}): ${hash.slice(0, 8)}`,
        pos: { x, y, z: 0 },
        role: isRoot ? 'root' : isSelectedLeaf ? 'target' : isProofSibling ? 'proof' : 'node',
      });
      if (lvlIdx > 0) {
        const leftChild = `m_${lvlIdx - 1}_${idx * 2}`;
        const rightChild = `m_${lvlIdx - 1}_${Math.min(tree.levels[lvlIdx - 1].length - 1, idx * 2 + 1)}`;
        edges.push({ from: leftChild, to: id });
        if (rightChild !== leftChild) edges.push({ from: rightChild, to: id });
      }
    });
  });

  const events = [
    { step: 0, type: 'INPUT_RECEIVED', title: `${safeList.length} Transactions Hashed into Leaf Layer`, activeNodeIds: nodes.filter((n) => n.level === 0).map((n) => n.id), detail: `TX${clampedIdx + 1} txid=${txids[clampedIdx].slice(0, 20)}...` },
    ...tree.levels.slice(1).map((_, idx) => ({
      step: idx + 1,
      type: 'MERKLE_NODE_CREATED',
      title: idx + 1 === tree.levels.length - 1 ? `Merkle Root Computed` : `Level ${idx + 1} Pairwise SHA256d Parents Computed`,
      activeNodeIds: nodes.filter((n) => n.level === idx + 1).map((n) => n.id),
      detail: idx + 1 === tree.levels.length - 1 ? `Root=${tree.root}` : `${tree.levels[idx + 1].length} parent hashes`,
    })),
    {
      step: tree.levels.length,
      type: proofValid ? 'PROOF_VERIFIED' : 'PROOF_FAILED',
      title: `Merkle Inclusion Proof (${proof.length} siblings): ${proofValid ? 'VERIFIED' : 'FAILED'}`,
      activeNodeIds: nodes.filter((n) => n.role === 'target' || n.role === 'proof' || n.role === 'root').map((n) => n.id),
      detail: `Root=${tree.root.slice(0, 24)}...`,
    },
  ];

  return { txids, tree, proof, proofValid, nodes, edges, events };
}

export function buildSignatureTrace(seed, signMsg, verifyMsg) {
  const kp = generateEducationalKeypair(seed);
  const sig = schnorrSignEducational(signMsg, kp.privateKeyHex);
  const valid = schnorrVerifyEducational(verifyMsg, sig, kp.publicKeyXOnlyHex);

  const stages = [
    { id: 'priv', label: '1. Private Scalar (d)', pos: { x: -5.2, y: 0, z: 0 }, color: 0xf59e0b },
    { id: 'pub', label: '2. PubKey P = d*G', pos: { x: -2.6, y: 0, z: 0 }, color: 0x06b6d4 },
    { id: 'hash', label: '3. BIP340 Tagged Hash', pos: { x: 0, y: 0, z: 0 }, color: 0x6366f1 },
    { id: 'sig', label: '4. Schnorr Sig (R,s)', pos: { x: 2.6, y: 0, z: 0 }, color: 0x8b5cf6 },
    { id: 'verify', label: valid ? '5. VERIFIED VALID' : '5. SIGNATURE INVALID', pos: { x: 5.2, y: 0, z: 0 }, color: valid ? 0x10b981 : 0xef4444 },
  ];

  const events = [
    { step: 0, type: 'KEY_GENERATED', title: 'Private Scalar d Generated (Educational)', stageId: 'priv', detail: `PubKey x-only=${kp.publicKeyXOnlyHex.slice(0, 20)}...` },
    { step: 1, type: 'PUBKEY_DERIVED', title: 'secp256k1 Point Multiplication P = d * G', stageId: 'pub', detail: `Label: ${kp.eduTaprootLabel}` },
    { step: 2, type: 'MESSAGE_HASHED', title: 'BIP340 Nonce & Challenge Hash e', stageId: 'hash', detail: `Msg: "${signMsg}"` },
    { step: 3, type: 'SIGNATURE_GENERATED', title: '64-Byte Schnorr Signature (R, s) Created', stageId: 'sig', detail: `${sig.slice(0, 32)}...` },
    { step: 4, type: valid ? 'SIGNATURE_VERIFIED' : 'SIGNATURE_REJECTED', title: valid ? 's*G == R + e*P VERIFIED' : 'Signature Tamper Rejected!', stageId: 'verify', detail: `Verify input="${verifyMsg}" => ${valid ? 'VALID' : 'INVALID'}` },
  ];

  return { kp, sig, valid, stages, events };
}

export function buildUtxoAndTxTrace(utxos, selectedIds, sendSats, feeRate, recipient, rbfEnabled) {
  const selected = utxos.filter((u) => selectedIds.includes(u.id));
  const tx = buildAndSerializeSegwitTx({
    selectedUtxos: selected,
    recipientAddress: recipient,
    sendSats,
    feeRateSatVb: feeRate,
    rbfEnabled,
  });

  const events = [
    { step: 0, type: 'UTXO_SELECTED', title: `Selected ${selected.length} UTXO(s)`, detail: `Total Inputs = ${selected.reduce((s, u) => s + u.amountSats, 0)} sats` },
    { step: 1, type: 'OUTPUTS_CONSTRUCTED', title: tx.valid ? `Created Recipient (${tx.sendSats}) + Change (${tx.changeSats})` : 'Output Validation Failed', detail: tx.valid ? `Fee=${tx.feeSats} sats (${tx.actualFeeRate} sat/vB)` : tx.error },
    { step: 2, type: 'TRANSACTION_SERIALIZED', title: tx.valid ? `SegWit Serialized (${tx.vsize} vB, ${tx.weightUnits} WU)` : 'Serialization Blocked', detail: tx.valid ? `txid=${tx.txid.slice(0, 18)}... | wtxid=${tx.wtxid.slice(0, 18)}...` : tx.error },
  ];

  return { selected, tx, events };
}

export function buildMiningTrace(prevHash, merkleRoot, difficultyZeroes) {
  const headerFields = {
    version: 0x20000000,
    prevBlockHash: prevHash,
    merkleRoot,
    timestamp: 1733184000,
    nBits: 0x207fffff,
  };
  const res = mineHeaderRange({
    headerFields,
    targetLeadingHexZeroes: difficultyZeroes,
    startNonce: 0,
    maxAttempts: 20000,
  });
  const sampleNonces = [0, Math.min(1, res.nonce), Math.floor(res.nonce / 2), res.nonce];
  const uniqueSamples = [...new Set(sampleNonces)];
  const events = uniqueSamples.map((n, idx) => {
    const hdr = serializeBlockHeader({ ...headerFields, nonce: n });
    const h = reverseHexBytes(doubleSha256Hex(hexToBytes(hdr)));
    const hit = res.found && n === res.nonce;
    return {
      step: idx,
      type: hit ? 'TARGET_MATCHED' : 'NONCE_TESTED',
      nonce: n,
      hash: h,
      hit,
      title: hit ? `Nonce ${n} MATCHED Toy Target (${difficultyZeroes} zeroes)!` : `Nonce ${n} Missed Target`,
      detail: `Hash=${h.slice(0, 26)}...`,
    };
  });
  return { res, events };
}

export function buildBlockchainTrace(tamperBlock1 = false) {
  const b0Hash = doubleSha256Hex('Height=0 | Coinbase 50 BTC | Genesis');
  const b1Payload = tamperBlock1 ? 'Height=1 | TAMPERED 9999 BTC' : 'Height=1 | Alice->Bob 0.5 BTC';
  const b1Hash = doubleSha256Hex(`${b0Hash}|${b1Payload}`);
  const b2CommittedPrev = b0Hash ? b1Hash : '';
  const b2Hash = doubleSha256Hex(`${b2CommittedPrev}|Height=2|Bob->Carol 0.2 BTC`);

  const blocks = [
    { height: 0, prev: '00'.repeat(16), hash: b0Hash, valid: true, label: 'Genesis #0' },
    { height: 1, prev: b0Hash, hash: b1Hash, valid: !tamperBlock1, label: tamperBlock1 ? 'Block #1 (TAMPERED)' : 'Block #1' },
    { height: 2, prev: b1Hash, hash: b2Hash, valid: !tamperBlock1, label: tamperBlock1 ? 'Block #2 (LINK BROKEN)' : 'Block #2' },
  ];
  return { blocks };
}
