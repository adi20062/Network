import { createPacketSpec } from '../engine/packetFactory.js';

const DEVICES = [
  { id: 'client', name: 'SSH Client Terminal', role: 'Admin Operator', ip: '192.168.1.90', type: 'client', x: 140, y: 170 },
  { id: 'firewall', name: 'Bastion Firewall', role: 'Port 22 Policy Filter', ip: '10.10.0.1', type: 'firewall', x: 400, y: 170 },
  { id: 'server', name: 'Remote Linux Host', role: 'OpenSSH Daemon (Port 22)', ip: '10.10.5.25', type: 'server', x: 660, y: 170 },
];

const CONNECTIONS = [
  { id: 'c-f', from: 'client', to: 'firewall', label: 'TCP Port 22' },
  { id: 'f-s', from: 'firewall', to: 'server', label: 'Encrypted SSH-2.0 Tunnel', encrypted: true },
];

export const sshConnectionFlow = {
  id: 'ssh-connection',
  flowNumber: 14,
  name: 'SSH Remote Connection',
  category: 'Security & Remote Access',
  difficulty: 'Intermediate',
  summary: 'Version banner exchange, Diffie-Hellman Key Exchange, host key check, public-key user auth, encrypted shell & close.',
  supportsInteractive: { srcIp: true, dstIp: true, dstPort: true },
  devices: DEVICES,
  connections: CONNECTIONS,
  defaultScenario: 'success',
  scenarios: {
    success: {
      label: 'Ed25519 Host & Public-Key Auth -> Encrypted Shell',
      outcome: 'success',
      completionBanner: 'SSH SESSION AUTHENTICATED, COMMAND EXECUTED & CLOSED CLEANLY',
      steps: [
        {
          title: '1. Client & Server Exchange SSH-2.0 Identification Strings',
          activeEdge: 'c-f',
          highlightDevices: ['client', 'server'],
          deviceStates: { client: 'Version Agreed', firewall: 'Allow TCP 22', server: 'SSH-2.0 Banner' },
          explanation: 'After TCP port 22 connects, both ends verify SSH-2.0 protocol compatibility before key negotiation.',
          terminology: 'SSH-2 replaces insecure legacy SSH-1.',
          packet: createPacketSpec({
            id: 'ssh-1', protocol: 'SSH-2.0', type: 'BANNER', label: 'SSH-2.0-OpenSSH_9.x',
            from: 'client', to: 'server', srcPort: '59800', dstPort: '22',
            headers: { ClientID: 'SSH-2.0-OpenSSH_9.6', ServerID: 'SSH-2.0-OpenSSH_9.3' },
            payload: 'Protocol banner exchange complete',
          }),
        },
        {
          title: '2. Key Exchange (curve25519-sha256) & Host Key Verification',
          activeEdge: 'f-s',
          highlightDevices: ['server', 'client'],
          deviceStates: { client: 'Verified known_hosts', firewall: 'Encrypted Next', server: 'Shared Secret Derived' },
          explanation: 'Both sides run Diffie-Hellman KEX; server signs exchange hash with its host private key so client checks ~/.ssh/known_hosts.',
          terminology: 'known_hosts stops Man-in-the-Middle server spoofing.',
          packet: createPacketSpec({
            id: 'ssh-2', protocol: 'SSH-KEX', type: 'KEX_NEWKEYS', label: 'ECDH KEX + Host Key Verified',
            from: 'server', to: 'client', srcPort: '22', dstPort: '59800', encrypted: true, state: 'encrypted',
            headers: { KEX: 'curve25519-sha256', HostKey: 'ssh-ed25519 SHA256:v4rK...' },
            payload: 'SSH_MSG_NEWKEYS -> Session Encrypted',
          }),
        },
        {
          title: '3. Encrypted User Authentication (Public Key Signature)',
          activeEdge: 'c-f',
          highlightDevices: ['client', 'server'],
          deviceStates: { client: 'Signed Nonce', firewall: 'Encrypted', server: 'Auth Accepted!' },
          explanation: 'Inside the encrypted transport, client proves possession of private key (~/.ssh/id_ed25519) using a digital signature.',
          terminology: 'Asymmetric user auth keeps private keys off the wire.',
          packet: createPacketSpec({
            id: 'ssh-3', protocol: 'SSH-AUTH', type: 'USERAUTH_OK', label: 'SSH_MSG_USERAUTH_SUCCESS',
            from: 'server', to: 'client', srcPort: '22', dstPort: '59800', encrypted: true, state: 'encrypted',
            headers: { Method: 'publickey (ed25519)', User: 'devops' },
            payload: '[Encrypted Authentication Accepted]',
          }),
        },
        {
          title: '4. Encrypted Interactive Shell Command & Graceful Termination',
          activeEdge: 'f-s',
          highlightDevices: ['client', 'server'],
          deviceStates: { client: 'Closed Cleanly', firewall: 'Closed', server: 'Channel EOF' },
          explanation: 'User executes commands ("systemctl status nginx") over encrypted SSH channel and sends "exit" triggering CHANNEL_EOF / CLOSE.',
          terminology: 'Channel multiplexing supports shell, SCP, SFTP & port forwarding.',
          packet: createPacketSpec({
            id: 'ssh-4', protocol: 'SSH-CONN', type: 'CHANNEL_DATA', label: 'Encrypted Command & Exit',
            from: 'client', to: 'server', srcPort: '59800', dstPort: '22', encrypted: true, state: 'delivered',
            headers: { Channel: 0, Cipher: 'chacha20-poly1305@openssh.com' },
            payload: '[Encrypted Command Output & Channel Close]',
          }),
        },
      ],
    },
    auth_fail: {
      label: 'Failure: Host Key Changed / Auth Denied',
      outcome: 'failure',
      completionBanner: 'SSH CONNECTION ABORTED (REMOTE HOST IDENTIFICATION CHANGED)',
      steps: [
        {
          title: 'Server host public key differs from cached ~/.ssh/known_hosts',
          activeEdge: 'f-s',
          highlightDevices: ['server', 'client'],
          deviceStates: { client: 'ABORTED (MitM Warning!)', firewall: 'Open', server: 'Unexpected Key' },
          explanation: 'SSH client warns "WARNING: REMOTE HOST IDENTIFICATION HAS CHANGED" and drops connection before sending credentials.',
          terminology: 'StrictHostKeyChecking safeguards admins from MitM hijacking.',
          packet: createPacketSpec({
            id: 'ssh-f1', protocol: 'SSH', type: 'HOSTKEY_MISMATCH', label: 'Host Key Mismatch — Aborted',
            from: 'client', to: 'server', srcPort: '59801', dstPort: '22', state: 'error',
            headers: { Alert: 'HostKeyVerificationFailed' },
            payload: 'Connection closed before user authentication',
          }),
        },
      ],
    },
  },
  challenge: {
    question: 'Why does SSH refuse to authenticate when the remote server fingerprint does not match ~/.ssh/known_hosts?',
    options: [
      { id: 'mitm', label: 'To alert you of a potential Man-in-the-Middle attacker spoofing the server before sending keys or passwords.' },
      { id: 'speed', label: 'To speed up UDP retransmission timers.' },
      { id: 'port', label: 'Because SSH forbids logging in after port 22 disconnects.' },
    ],
    correctId: 'mitm',
    explanation: 'Verifying the remote host key protects you against an attacker intercepting traffic and impersonating the server.',
  },
};
