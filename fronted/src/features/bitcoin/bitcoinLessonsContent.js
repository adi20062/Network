/**
 * Technical curriculum details for all 18 Bitcoin Learning Center lessons.
 */
export const BITCOIN_LESSON_DETAILS = {
  1: {
    steps: [
      'Wallet selects UTXOs and signs payment authorization',
      'Transaction broadcasts across peer-to-peer full nodes',
      'Miners assemble candidate block from mempool transactions',
      'Block proof-of-work validates and confirms the transaction',
    ],
    keyConcepts: [
      'A Bitcoin payment moves value by consuming prior Unspent Transaction Outputs (UTXOs) and creating new outputs.',
      'Full nodes independently verify signatures, amounts, and consensus rules before relaying.',
      'Confirmations indicate how many blocks have been mined on top of the block containing the transaction.',
    ],
    reference: { title: 'Bitcoin Developer Guide — Transactions', url: 'https://developer.bitcoin.org/devguide/transactions.html' },
  },
  2: {
    steps: [
      'Compute a 256-bit (64-hex-character) SHA-256 digest',
      'Flip a single character and verify the avalanche effect',
      'Run Double SHA-256 (SHA256d) used in Bitcoin headers & txids',
    ],
    keyConcepts: [
      'SHA-256 maps arbitrary-length input bytes to a fixed 256-bit (32-byte) output.',
      'Changing even 1 bit of input completely scrambles ~50% of output bits unpredictably.',
      'Bitcoin commonly applies double SHA-256 (SHA256(SHA256(x))) to block headers and transaction IDs.',
    ],
    reference: { title: 'NIST FIPS 180-4 Secure Hash Standard', url: 'https://csrc.nist.gov/publications/detail/fips/180/4/final' },
  },
  3: {
    steps: [
      'Inspect linked blocks via prev_block_hash pointers',
      'Modify a historical block transaction and observe broken links',
      'Recompute hashes sequentially to understand immutability cost',
    ],
    keyConcepts: [
      'Each block header commits to the double-SHA256 hash of its immediate predecessor.',
      'Altering any byte in Block N changes Block N hash, breaking Block N+1 prev_block_hash and invalidating downstream PoW.',
    ],
    reference: { title: 'Bitcoin Developer Reference — Block Headers', url: 'https://developer.bitcoin.org/reference/block_chain.html#block-headers' },
  },
  4: {
    steps: [
      'Generate a safe secp256k1 educational keypair',
      'Create a BIP 340 Schnorr signature over a payment message',
      'Verify signature validity and test rejection on message tampering',
    ],
    keyConcepts: [
      'A private key is a secret 256-bit scalar d in [1, n-1] on curve secp256k1.',
      'The public key P = d * G is safely shared; computing d from P is intractable under ECDLP.',
      'BIP 340 standardizes 64-byte Schnorr signatures with x-only 32-byte public keys for Taproot.',
    ],
    reference: { title: 'BIP 340 — Schnorr Signatures for secp256k1', url: 'https://github.com/bitcoin/bips/blob/master/bip-0340.mediawiki' },
  },
  5: {
    steps: [
      'Inspect unspent vs spent transaction outputs in the UTXO set',
      'Select UTXOs to compute available spendable balance',
      'Verify why Bitcoin nodes store UTXOs rather than account balances',
    ],
    keyConcepts: [
      'Every coin exists as a discrete UTXO locked by a scriptPubKey until spent once in full.',
      'Full nodes maintain the active UTXO set (chainstate) for O(1) spend validation.',
    ],
    reference: { title: 'Bitcoin Developer Guide — UTXOs', url: 'https://developer.bitcoin.org/devguide/transactions.html' },
  },
  6: {
    steps: [
      'Select input UTXOs referencing prev_txid and vout',
      'Specify recipient amount and change output',
      'Calculate implied miner fee (sum(inputs) - sum(outputs))',
    ],
    keyConcepts: [
      'Bitcoin fees are implicit: Fee = Sum(Input Values) - Sum(Output Values).',
      'Any unallocated input sats become miner fee—forgetting a change output accidentally overpays miners!',
    ],
    reference: { title: 'Bitcoin Developer Reference — Raw Transactions', url: 'https://developer.bitcoin.org/reference/transactions.html' },
  },
  7: {
    steps: [
      'Inspect legacy serialization vs BIP 141 marker/flag witness serialization',
      'Compare base bytes, witness bytes, Weight Units (WU), and virtual bytes (vB)',
      'Understand BIP 341 Taproot (P2TR) & Schnorr witness efficiency',
    ],
    keyConcepts: [
      'Weight = BaseBytes * 3 + TotalBytes; Virtual Size (vbytes) = ceil(Weight / 4).',
      'Witness data counts as 1 weight unit per byte while non-witness data counts as 4 weight units per byte.',
      'SegWit (BIP 141) also fixed transaction malleability by excluding witness bytes from txid calculation.',
    ],
    reference: { title: 'BIP 141 — Segregated Witness', url: 'https://github.com/bitcoin/bips/blob/master/bip-0141.mediawiki' },
  },
  8: {
    steps: [
      'Compare universal consensus rules against local node mempool policy',
      'Observe how two nodes can legitimately hold different mempools',
      'Explore package relay & cluster mempool linearization concepts',
    ],
    keyConcepts: [
      'Node policy rules (minrelaytxfee, standardness, size caps) govern relay & mempool admission—NOT consensus validity.',
      'Different nodes may evict or accept distinct transactions depending on arrival order and local mempool limits.',
      'Modern Bitcoin Core mempool research groups connected unconfirmed transactions into clusters for fee-rate ordering.',
    ],
    reference: { title: 'Bitcoin Core Mempool Policy Documentation', url: 'https://github.com/bitcoin/bitcoin/blob/master/doc/policy/mempool-limits.md' },
  },
  9: {
    steps: [
      'Adjust fee rate (sat/vB) and transaction weight to calculate fees',
      'Compare BIP 125 Replace-by-Fee (RBF) against Child-Pays-For-Parent (CPFP)',
      'Inspect ancestor/package effective fee rate',
    ],
    keyConcepts: [
      'Miners prioritize transactions by fee rate (satoshis per vbyte), not absolute BTC fee.',
      'BIP 125 RBF signals sequence < 0xfffffffe so a higher-fee replacement can supersede the unconfirmed tx.',
      'CPFP attaches a high-fee child spending the parent output so miners collect both combined fees.',
    ],
    reference: { title: 'BIP 125 — Opt-in Full Replace-by-Fee Signaling', url: 'https://github.com/bitcoin/bips/blob/master/bip-0125.mediawiki' },
  },
  10: {
    steps: [
      'Add/remove sample txids and observe odd-leaf duplication',
      'Compute pairwise SHA256d parent hashes up to the Merkle root',
      'Generate and cryptographically verify an inclusion Merkle proof',
    ],
    keyConcepts: [
      'The 32-byte Merkle root in the 80-byte header commits to every transaction in the block.',
      'An SPV light client can verify inclusion using only log2(N) sibling hashes plus the block header.',
    ],
    reference: { title: 'Bitcoin Developer Reference — Merkle Trees', url: 'https://developer.bitcoin.org/reference/block_chain.html#merkle-trees' },
  },
  11: {
    steps: [
      'Construct an 80-byte serialized block header with version, prevhash, merkle_root, time, nBits, nonce',
      'Run deterministic double-SHA256 mining iterations until hash < target',
      'Verify why raising difficulty exponentially increases expected attempts',
    ],
    keyConcepts: [
      'Proof of Work searches for a 32-bit nonce (and extranonce) where SHA256d(header_80_bytes) <= target.',
      'Mining progress is memoryless (Poisson process); each hash attempt is independent.',
    ],
    reference: { title: 'Bitcoin Developer Guide — Proof of Work', url: 'https://developer.bitcoin.org/devguide/block_chain.html' },
  },
  12: {
    steps: [
      'Contrast pool share target (lower difficulty) against network block target',
      'Submit simulated shares from ASIC workers to pool coordinator',
      'Observe block discovery and proportional reward split',
    ],
    keyConcepts: [
      'A valid pool share proves hash work against an easier share target; only shares also meeting network target form valid blocks.',
      'Pools reduce miner payout variance without changing Bitcoin consensus rules.',
    ],
    reference: { title: 'Bitcoin Developer Guide — Mining Pools', url: 'https://developer.bitcoin.org/devguide/mining.html' },
  },
  13: {
    steps: [
      'Initiate Noise-encrypted Stratum V2 channel setup simulation',
      'Explore Job Declaration where miners construct transaction templates',
      'Submit shares over compact binary frames',
    ],
    keyConcepts: [
      'Stratum V2 uses binary framing + authenticated encryption and supports optional Job Declaration so miners—not only pools—can select transactions.',
    ],
    reference: { title: 'Stratum V2 Protocol Specification', url: 'https://stratumprotocol.org/' },
  },
  14: {
    steps: [
      'Compute exact block subsidy using the 210,000-block halving schedule',
      'Combine block subsidy + collected fees into the coinbase transaction',
      'Verify the 100-block coinbase maturity rule before spending newly mined BTC',
    ],
    keyConcepts: [
      'Coinbase outputs cannot be spent for 100 blocks (consensus maturity) to prevent reorgs from invalidating descendant transactions.',
      'Block subsidy halves every 210,000 blocks: 50 -> 25 -> 12.5 -> 6.25 -> 3.125 BTC...',
    ],
    reference: { title: 'Bitcoin Core Consensus — COINBASE_MATURITY', url: 'https://developer.bitcoin.org/devguide/block_chain.html' },
  },
  15: {
    steps: [
      'Compare two competing valid branches at equal or different heights',
      'Calculate accumulated Chainwork sum(2^256 / (target + 1))',
      'Verify reorganization to the valid chain with highest accumulated work',
    ],
    keyConcepts: [
      'Bitcoin Core chooses the valid chain with the greatest accumulated Proof-of-Work (chainwork), NOT merely the highest block count.',
      'Invalid blocks (bad PoW, overspend, bad Merkle root) are rejected regardless of length.',
    ],
    reference: { title: 'Bitcoin Core Consensus Validation & Chainwork', url: 'https://developer.bitcoin.org/devguide/block_chain.html' },
  },
  16: {
    steps: [
      'Adjust confirmation depth (0 to 6+) and assumed attacker hashrate',
      'Inspect why double-spend reorg success decays with deeper confirmations',
      'Understand probabilistic finality vs unconfirmed mempool risks',
    ],
    keyConcepts: [
      'Zero-confirmation payments remain vulnerable to RBF or miner replacement until mined.',
      'Bitcoin offers probabilistic settlement—each confirmation exponentially reduces reorg feasibility, without absolute mathematical certainty at a fixed integer.',
    ],
    reference: { title: 'Bitcoin Whitepaper Section 11 — Calculations', url: 'https://bitcoin.org/bitcoin.pdf' },
  },
  17: {
    steps: [
      'Simulate an on-chain deposit settling to an exchange custody UTXO',
      'Execute off-chain internal ledger trades with zero mainnet transactions',
      'Construct an on-chain withdrawal batch back to user self-custody',
    ],
    keyConcepts: [
      'Internal exchange trades update SQL balances off-chain; they do not appear on the Bitcoin blockchain.',
      'True self-custody occurs only when funds settle to UTXOs controlled by your own keys.',
    ],
    reference: { title: 'Bitcoin Developer Guide — Wallets & Custody', url: 'https://developer.bitcoin.org/devguide/wallets.html' },
  },
  18: {
    steps: [
      'Generate safe educational sender and receiver keypairs',
      'Select UTXOs, compute fee, build and serialize SegWit transaction',
      'Sign via BIP 340 Schnorr, validate via simulated nodes, mine PoW block, verify Merkle proof & confirmation',
    ],
    keyConcepts: [
      'Combines cryptography, UTXO accounting, serialization, mempool fee ordering, Merkle commitment, and PoW mining in one synchronized workflow.',
    ],
    reference: { title: 'Bitcoin Improvement Proposals Index', url: 'https://github.com/bitcoin/bips' },
  },
};
