import { createPacketSpec } from '../engine/packetFactory.js';

const DEVICES = [
  { id: 'sender', name: 'Sender App', role: 'Email Composer', ip: '192.168.1.12', type: 'client', x: 95, y: 170 },
  { id: 'smtp_cli', name: 'SMTP Submission', role: 'PHPMailer / Client (587)', ip: '10.10.1.5', type: 'switch', x: 255, y: 170 },
  { id: 'relay', name: 'Sender MTA Server', role: 'Outbound Mail Relay (25)', ip: '198.51.100.10', type: 'mail', x: 440, y: 170 },
  { id: 'mx_dst', name: 'Recipient MX Server', role: 'Inbound Mail Server', ip: '203.0.113.50', type: 'mail', x: 615, y: 170 },
  { id: 'recipient', name: 'Recipient Inbox', role: 'alex@domain.org', ip: '172.16.5.9', type: 'server', x: 745, y: 170 },
];

const CONNECTIONS = [
  { id: 's-c', from: 'sender', to: 'smtp_cli', label: 'Submit' },
  { id: 'c-r', from: 'smtp_cli', to: 'relay', label: 'Port 587 STARTTLS', encrypted: true },
  { id: 'r-m', from: 'relay', to: 'mx_dst', label: 'MX Port 25' },
  { id: 'm-rec', from: 'mx_dst', to: 'recipient', label: 'Mailbox Delivery' },
];

export const smtpDeliveryFlow = {
  id: 'smtp-delivery',
  flowNumber: 9,
  name: 'SMTP Email Delivery',
  category: 'Email & Messaging',
  difficulty: 'Intermediate',
  summary: 'SMTP command pipeline: 220 Banner, EHLO, MAIL FROM, RCPT TO, DATA, MTA MX relay, and 250 OK.',
  supportsInteractive: { srcIp: true, dstIp: true, dstPort: true },
  devices: DEVICES,
  connections: CONNECTIONS,
  defaultScenario: 'success',
  scenarios: {
    success: {
      label: 'Verified Envelope Delivery (250 OK)',
      outcome: 'success',
      completionBanner: '250 2.0.0 OK — EMAIL DELIVERED TO RECIPIENT MAILBOX',
      steps: [
        {
          title: 'Sender App submits email -> SMTP Client connects & sends EHLO',
          activeEdge: 'c-r',
          highlightDevices: ['sender', 'smtp_cli', 'relay'],
          deviceStates: { smtp_cli: 'EHLO + STARTTLS', relay: '250-AUTH Ready' },
          explanation: 'SMTP Client greets MTA with EHLO, upgrades socket via STARTTLS, and authenticates credentials.',
          terminology: 'SMTP Push protocol operates on ports 587 (submission) & 25 (MX relay).',
          packet: createPacketSpec({
            id: 'smtp-1', protocol: 'SMTP', type: 'EHLO', label: 'EHLO + STARTTLS',
            from: 'smtp_cli', to: 'relay', srcPort: '51900', dstPort: '587', encrypted: true, state: 'encrypted',
            headers: { Command: 'EHLO app.netprotocol.dev', Extension: 'STARTTLS + AUTH' },
            payload: 'EHLO + TLS negotiation complete',
          }),
        },
        {
          title: 'Envelope Commands: MAIL FROM & RCPT TO',
          activeEdge: 'c-r',
          highlightDevices: ['smtp_cli', 'relay'],
          deviceStates: { smtp_cli: 'Sending Envelope', relay: '250 Sender/Rcpt OK' },
          explanation: 'Client specifies bounce return-path (MAIL FROM) and destination inbox (RCPT TO). MTA validates relay rules.',
          terminology: 'Envelope routing separates transport addresses from visible MIME From/To headers.',
          packet: createPacketSpec({
            id: 'smtp-2', protocol: 'SMTP', type: 'ENVELOPE', label: 'MAIL FROM + RCPT TO',
            from: 'smtp_cli', to: 'relay', srcPort: '51900', dstPort: '587',
            headers: { MAIL_FROM: '<noreply@netprotocol.dev>', RCPT_TO: '<alex@domain.org>' },
            payload: '250 2.1.5 Recipient OK',
          }),
        },
        {
          title: 'DATA command streams MIME body -> Relay forwards to Recipient MX',
          activeEdge: 'r-m',
          highlightDevices: ['relay', 'mx_dst'],
          deviceStates: { relay: 'Relaying via MX', mx_dst: 'DKIM/SPF Check Pass' },
          explanation: 'Sender MTA looks up DNS MX record for domain.org, opens port 25 to Recipient Mail Server, and relays DATA payload.',
          terminology: 'SPF & DKIM validate domain authorization at recipient MX.',
          packet: createPacketSpec({
            id: 'smtp-3', protocol: 'SMTP', type: 'DATA', label: 'DATA + 250 Queued @ MX',
            from: 'relay', to: 'mx_dst', srcPort: '44210', dstPort: '25',
            headers: { DKIM: 'Pass', SPF: 'Pass', QueueID: '9F2A11C' },
            payload: 'Subject: Password Reset\r\n...\r\n.',
          }),
        },
        {
          title: 'Recipient Mail Server stores message in Recipient Inbox',
          activeEdge: 'm-rec',
          highlightDevices: ['mx_dst', 'recipient'],
          deviceStates: { mx_dst: 'Delivered', recipient: 'New Mail Stored' },
          explanation: 'Recipient MX delivers message to mailbox storage for retrieval later via IMAP/POP3.',
          terminology: 'SMTP handles outgoing/relay push; IMAP/POP3 handle user inbox retrieval.',
          packet: createPacketSpec({
            id: 'smtp-4', protocol: 'SMTP', type: 'DELIVERED', label: '250 2.0.0 Delivered',
            from: 'mx_dst', to: 'recipient', state: 'delivered',
            headers: { Status: '250 2.0.0 OK' },
            payload: 'Stored in recipient mailbox',
          }),
        },
      ],
    },
    rejected_550: {
      label: 'Failure: 550 5.1.1 Recipient Unknown',
      outcome: 'failure',
      completionBanner: '550 5.1.1 DELIVERY FAILED (MAILBOX NOT FOUND)',
      steps: [
        {
          title: 'Outbound Relay connects to Recipient MX for nonexistent address',
          activeEdge: 'r-m',
          highlightDevices: ['relay', 'mx_dst'],
          deviceStates: { relay: 'RCPT TO Sent', mx_dst: 'Lookup Failed' },
          explanation: 'Sender MTA attempts RCPT TO:<unknown@domain.org>.',
          terminology: '5xx permanent negative completion.',
          packet: createPacketSpec({
            id: 'smtp-f1', protocol: 'SMTP', type: 'RCPT_TO', label: 'RCPT TO:<unknown>',
            from: 'relay', to: 'mx_dst', dstPort: '25',
            headers: { Command: 'RCPT TO:<unknown@domain.org>' },
            payload: 'Validating mailbox',
          }),
        },
        {
          title: 'Recipient MX rejects with 550 5.1.1 User Unknown',
          activeEdge: 'r-m',
          highlightDevices: ['mx_dst', 'relay'],
          deviceStates: { mx_dst: '550 Rejected', relay: 'Bounce DSN Generated' },
          explanation: 'Recipient server refuses envelope permanently and Sender MTA emits Non-Delivery Report bounce.',
          terminology: 'SMTP 550 triggers immediate bounce without retry.',
          packet: createPacketSpec({
            id: 'smtp-f2', protocol: 'SMTP', type: 'ERROR_550', label: '550 5.1.1 User Unknown',
            from: 'mx_dst', to: 'relay', srcPort: '25', state: 'error',
            headers: { Code: '550 5.1.1' },
            payload: 'Mailbox does not exist',
          }),
        },
      ],
    },
  },
  challenge: {
    question: 'Why does email delivery require both SMTP and IMAP/POP3 rather than SMTP alone?',
    options: [
      { id: 'pushpull', label: 'SMTP pushes mail between clients/MTAs, while IMAP/POP3 allow end-user clients to fetch/sync their inbox.' },
      { id: 'port', label: 'SMTP cannot carry UTF-8 text attachments.' },
      { id: 'dns', label: 'IMAP resolves MX records while SMTP resolves AAAA records.' },
    ],
    correctId: 'pushpull',
    explanation: 'SMTP is a push transfer protocol to mail servers; users rely on IMAP/POP3 (or webmail reading mailbox storage) to retrieve messages.',
  },
};
