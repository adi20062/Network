-- Part 18: Bitcoin Learning Center & Algorithm Simulator Schema
-- Non-destructive migration preserving all existing tables and user records.

CREATE TABLE IF NOT EXISTS bitcoin_lessons (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    lesson_number TINYINT UNSIGNED NOT NULL,
    slug VARCHAR(100) NOT NULL,
    title VARCHAR(160) NOT NULL,
    badge_label VARCHAR(80) NOT NULL,
    topic VARCHAR(120) NOT NULL,
    summary TEXT NOT NULL,
    estimated_minutes SMALLINT UNSIGNED NOT NULL DEFAULT 10,
    interactive_route VARCHAR(120) NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_bl_number (lesson_number),
    UNIQUE KEY uk_bl_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bitcoin_user_progress (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    lesson_id BIGINT UNSIGNED NOT NULL,
    completed_steps_json JSON NULL,
    completion_percent TINYINT UNSIGNED NOT NULL DEFAULT 0,
    completed_at DATETIME NULL,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_bup_user_lesson (user_id, lesson_id),
    INDEX idx_bup_user (user_id),
    CONSTRAINT fk_bup_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_bup_lesson FOREIGN KEY (lesson_id) REFERENCES bitcoin_lessons(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bitcoin_bookmarks (
    user_id BIGINT UNSIGNED NOT NULL,
    lesson_id BIGINT UNSIGNED NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, lesson_id),
    CONSTRAINT fk_bb_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_bb_lesson FOREIGN KEY (lesson_id) REFERENCES bitcoin_lessons(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bitcoin_simulation_history (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NULL,
    module_key VARCHAR(64) NOT NULL,
    summary VARCHAR(255) NOT NULL,
    payload_json JSON NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_bsh_user_mod (user_id, module_key),
    CONSTRAINT fk_bsh_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Seed all 18 Bitcoin Learning Center Lessons in strict curriculum order
INSERT IGNORE INTO bitcoin_lessons (lesson_number, slug, title, badge_label, topic, summary, estimated_minutes, interactive_route) VALUES
(1, 'follow-a-bitcoin-payment', 'Follow a Bitcoin Payment', 'FREE LESSON', 'End-to-End Lifecycle', 'Trace a payment from wallet signing and P2P relay to mempool queuing, mining, block validation, and confirmation.', 12, '/bitcoin/simulator'),
(2, 'a-fingerprint-for-data', 'A Fingerprint for Data', 'SHA-256', 'Cryptographic Hashing', 'Compute live SHA-256 digests and observe how flipping a single input bit triggers the avalanche effect.', 10, '/bitcoin/hash-lab'),
(3, 'link-blocks-through-history', 'Link Blocks Through History', 'HASH POINTERS', 'Block Chaining', 'Inspect how each block header commits to prev_block_hash so historical edits invalidate every descendant block.', 10, '/bitcoin/block-explorer'),
(4, 'keys-signatures-ownership', 'Keys, Signatures, Ownership', 'BIP 340 · SCHNORR', 'secp256k1 & Signatures', 'Explore private keys, public keys on secp256k1, and Schnorr BIP 340 signing and verification with safe educational keys.', 12, '/bitcoin/hash-lab'),
(5, 'build-a-balance-from-utxos', 'Build a Balance from UTXOs', 'UNSPENT TRANSACTION OUTPUTS', 'UTXO Model', 'Understand why Bitcoin tracks unspent transaction outputs instead of account balances by summing selectable UTXOs.', 10, '/bitcoin/utxo-lab'),
(6, 'assemble-a-payment', 'Assemble a Payment', 'INPUTS → OUTPUTS', 'Transaction Construction', 'Select inputs, create destination and change outputs, calculate miner fees, and reject invalid overspending.', 14, '/bitcoin/transaction-lab'),
(7, 'segwit-and-taproot-today', 'SegWit & Taproot Today', 'WEIGHT · WITNESS · P2TR', 'BIP 141 & BIP 341', 'Compare legacy vs SegWit vbytes, weight units (WU), witness separation, Bech32/Bech32m addresses, and Taproot P2TR.', 12, '/bitcoin/transaction-lab'),
(8, 'relay-policy-and-local-mempools', 'Relay, Policy & Local Mempools', 'BITCOIN CORE 32.1 · CLUSTERS', 'Relay & Policy', 'Distinguish node standardness and local mempool policy (including cluster mempool concepts) from universal consensus rules.', 12, '/bitcoin/mempool'),
(9, 'fees-rbf-and-cpfp', 'Fees, RBF & CPFP', 'SAT/VB · FEE BUMPING', 'BIP 125 & Fee Rate', 'Calculate sat/vB fee rates and compare Replace-by-Fee (BIP 125) and Child-Pays-For-Parent acceleration mechanics.', 12, '/bitcoin/mempool'),
(10, 'inside-a-blocks-merkle-tree', 'Inside a Block''s Merkle Tree', 'TRANSACTION COMMITMENT', 'Merkle Trees', 'Compute pairwise double-SHA256 Merkle branches, odd-leaf duplication, Merkle root commitment, and inclusion proofs.', 12, '/bitcoin/block-explorer'),
(11, 'mine-an-actual-header-hash', 'Mine an Actual Header Hash', 'SHA256D · TARGET', 'Proof of Work', 'Iterate nonces over an 80-byte serialized header using real SHA256d to search for a hash strictly below target.', 14, '/bitcoin/mining-lab'),
(12, 'mining-pools-and-shares', 'Mining Pools & Shares', 'ASIC → POOL → NETWORK', 'Pool Accounting', 'Contrast low-difficulty pool shares against valid network blocks and see how pools smooth miner variance.', 10, '/bitcoin/mining-lab'),
(13, 'stratum-v2-and-job-declaration', 'Stratum V2 & Job Declaration', 'MINING PROTOCOL', 'Job Negotiation', 'Simulate encrypted mining protocol job templates, miner-side transaction selection, and share submission workflows.', 10, '/bitcoin/mining-lab'),
(14, 'subsidy-fees-and-maturity', 'Subsidy, Fees & Maturity', 'COINBASE · HALVING', 'Issuance Schedule', 'Calculate block subsidies across 210,000-block halving epochs plus coinbase 100-block maturity.', 10, '/bitcoin/block-explorer'),
(15, 'validation-forks-and-chainwork', 'Validation, Forks & Chainwork', 'VALID CHAIN SELECTION', 'Consensus & Reorgs', 'Evaluate competing valid forks using accumulated chainwork rather than raw block height.', 12, '/bitcoin/block-explorer'),
(16, 'confirmations-and-double-spends', 'Confirmations & Double Spends', 'PROBABILISTIC SETTLEMENT', 'Finality Risk', 'Model why settlement security grows exponentially with confirmations and why reorg probability never drops to exact zero.', 12, '/bitcoin/simulator'),
(17, 'the-exchanges-two-ledgers', 'The Exchange''s Two Ledgers', 'DEPOSIT · TRADE · WITHDRAW', 'Custody Architecture', 'Contrast public Bitcoin blockchain settlement against off-chain internal exchange database ledgers.', 10, '/bitcoin/utxo-lab'),
(18, 'run-the-whole-payment', 'Run the Whole Payment', 'FINAL LAB', 'Full Lifecycle Capstone', 'Generate safe keys, select UTXOs, build and sign a payment, relay via mempool, mine a block, and verify confirmation.', 18, '/bitcoin/final-lab');
