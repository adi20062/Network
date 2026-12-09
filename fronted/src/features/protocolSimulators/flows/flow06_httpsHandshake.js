import { createPacketSpec } from '../engine/packetFactory.js';

const DEVICES = [
  { id: 'client', name: 'HTTPS Browser', role: 'TLS Client', ip: '192.168.1.35', type: 'client', x: 130, y: 170 },
  { id: 'ca', name: 'Root CA Trust Store', role: 'X.509 Certificate Verification', ip: 'Trust Store', type: 'firewall', x: 400, y: 75 },
  { id: 'server', name: 'TLS 1.3 Web Server', role: 'HTTPS Endpoint (Port 443)', ip: '93.184.216.34', type: 'server', x: 660, y: 170 },
];

const CONNECTIONS = [
  { id: 'c-s', from: 'client', to: 'server', label: 'TLS 1.3 Encrypted Channel', encrypted: true },
  { id: 'c-ca', from: 'client', to: 'ca', label: 'PKI Chain Verify' },
];

export const httpsHandshakeFlow = {
  id: 'https-tls',
  flowNumber: 6,
  name: 'HTTPS and TLS Handshake',
  category: 'Security & Encryption',
  difficulty: 'Intermediate',
  summary: 'Simplified educational model of ClientHello, ServerHello, X.509 Certificate Validation, ECDHE Key Exchange, and AEAD encryption.',
  educationalNote: 'Simplified educational TLS model — not a live cryptographic implementation or real secure channel.',
  supportsInteractive: { srcIp: true, dstIp: true, dstPort: true },
  devices: DEVICES,
  connections: CONNECTIONS,
  defaultScenario: 'success',
  scenarios: {
    success: {
      label: 'TLS 1.3 Handshake + Encrypted App Data',
      outcome: 'success',
      completionBanner: 'TLS SESSION KEYS ESTABLISHED — ENCRYPTED HTTP ACTIVE',
      steps: [
        {
          title: '1. Client Hello (TLS 1.3 + Cipher Suites + x25519 Key Share)',
          activeEdge: 'c-s',
          highlightDevices: ['client', 'server'],
          deviceStates: { client: 'ClientHello Sent', server: 'Selecting Cipher' },
          explanation: 'Client sends supported TLS versions, AEAD ciphers (TLS_AES_128_GCM_SHA256), SNI hostname, and ephemeral ECDHE public key share.',
          terminology: 'Forward Secrecy via ephemeral ECDHE key shares.',
          packet: createPacketSpec({
            id: 'tls-1', protocol: 'TLS 1.3', type: 'ClientHello', label: 'ClientHello (x25519)',
            from: 'client', to: 'server', srcPort: '56220', dstPort: '443',
            headers: { Version: 'TLS 1.3', CipherOffer: 'TLS_AES_128_GCM_SHA256', SNI: 'netprotocol.dev' },
            payload: 'Client Random + Ephemeral Public Key Share',
          }),
        },
        {
          title: '2. Server Hello + Certificate + CertificateVerify',
          activeEdge: 'c-s',
          highlightDevices: ['server', 'client'],
          deviceStates: { client: 'Verifying Cert', server: 'Key Derived' },
          explanation: 'Server responds with ServerHello + its ECDHE share, signed X.509 leaf certificate, and proof of private key possession.',
          terminology: 'Asymmetric cryptography authenticates server identity only during handshake.',
          packet: createPacketSpec({
            id: 'tls-2', protocol: 'TLS 1.3', type: 'ServerHello+Cert', label: 'ServerHello + X.509 Cert',
            from: 'server', to: 'client', srcPort: '443', dstPort: '56220',
            encrypted: true, state: 'encrypted',
            headers: { ChosenCipher: 'TLS_AES_128_GCM_SHA256', Issuer: 'Trusted CA' },
            payload: 'Server KeyShare + SAN Certificate + CertificateVerify',
          }),
        },
        {
          title: '3. Certificate Authority Chain Validation & Key Establishment',
          activeEdge: 'c-ca',
          highlightDevices: ['client', 'ca'],
          deviceStates: { client: 'Session Keys Active', ca: 'Chain Valid', server: 'Handshake Done' },
          explanation: 'Client verifies issuer signature against trusted CA store, checks SAN & expiry, and derives symmetric AEAD session keys.',
          terminology: 'Symmetric AES-GCM session keys encrypt bulk traffic fast.',
          packet: createPacketSpec({
            id: 'tls-3', protocol: 'TLS 1.3', type: 'KeyExchange', label: 'CA Verified + Session Key',
            from: 'client', to: 'ca',
            state: 'delivered',
            headers: { SANMatch: 'true', KeyAgreement: 'HKDF-Extract' },
            payload: 'Educational Certificate Validation Complete',
          }),
        },
        {
          title: '4. Encrypted Application Data (HTTPS GET/Response)',
          activeEdge: 'c-s',
          highlightDevices: ['client', 'server'],
          deviceStates: { client: 'Encrypted Active', server: 'Encrypted Active' },
          explanation: 'Client sends HTTP request encrypted under AES-GCM symmetric keys; eavesdroppers only observe ciphertext.',
          terminology: 'Confidentiality + Integrity (AEAD Auth Tag).',
          packet: createPacketSpec({
            id: 'tls-4', protocol: 'HTTPS', type: 'APP_DATA', label: 'Encrypted HTTPS Payload',
            from: 'client', to: 'server', srcPort: '56220', dstPort: '443',
            encrypted: true, state: 'encrypted',
            headers: { RecordType: '23 (Application Data)', Cipher: 'AES-128-GCM' },
            payload: '[Encrypted Ciphertext + Authentication Tag]',
          }),
        },
      ],
    },
    expired_cert: {
      label: 'Failure: Untrusted / Expired Certificate',
      outcome: 'failure',
      completionBanner: 'TLS HANDSHAKE ABORTED (CERTIFICATE VALIDATION FAILED)',
      steps: [
        {
          title: 'Server sends expired self-signed X.509 certificate',
          activeEdge: 'c-s',
          highlightDevices: ['server', 'client'],
          deviceStates: { client: 'Cert Untrusted!', server: 'Awaiting Finished' },
          explanation: 'Server presents a certificate whose issuer is not in Root CA Trust Store or whose validity date passed.',
          terminology: 'X.509 chain trust protects against MitM impersonation.',
          packet: createPacketSpec({
            id: 'tls-f1', protocol: 'TLS', type: 'Certificate', label: 'Untrusted / Expired Cert',
            from: 'server', to: 'client', srcPort: '443', dstPort: '56220',
            state: 'error',
            headers: { Issuer: 'Unknown Self-Signed', ValidUntil: '2022-01-01 (Expired)' },
            payload: 'X.509 Validation Failed',
          }),
        },
        {
          title: 'Client sends TLS Fatal Alert (bad_certificate)',
          activeEdge: 'c-s',
          highlightDevices: ['client'],
          deviceStates: { client: 'Connection Aborted', server: 'Alert Received' },
          explanation: 'Browser halts TLS negotiation immediately before transmitting cookies or credentials.',
          terminology: 'TLS Alert Level=Fatal.',
          packet: createPacketSpec({
            id: 'tls-f2', protocol: 'TLS Alert', type: 'FATAL_ALERT', label: 'Fatal Alert: bad_certificate',
            from: 'client', to: 'server', srcPort: '56220', dstPort: '443',
            state: 'error',
            headers: { AlertLevel: 'Fatal (2)', Description: 'bad_certificate (42)' },
            payload: 'Handshake aborted safely',
          }),
        },
      ],
    },
  },
  challenge: {
    question: 'Why does HTTPS use asymmetric cryptography (RSA/ECDSA/ECDHE) during the TLS handshake, then switch to symmetric encryption (AES-GCM)?',
    options: [
      { id: 'perf', label: 'Asymmetric crypto handles identity & shared secret agreement safely, while symmetric AES is orders of magnitude faster for bulk traffic.' },
      { id: 'plain', label: 'AES cannot encrypt text strings over HTTP.' },
      { id: 'port', label: 'TCP port 443 disallows asymmetric keys after byte 50.' },
    ],
    correctId: 'perf',
    explanation: 'Public-key cryptography establishes authenticated shared session keys without pre-shared secrets; AEAD symmetric ciphers encrypt bulk application data efficiently.',
  },
};
