/**
 * Formats byte array into readable 16-byte/line Hex + ASCII representation for educational packet inspection.
 * Returns null when a protocol step does not provide raw simulated bytes.
 */
export function formatHexAscii(bytes) {
  if (!Array.isArray(bytes) || bytes.length === 0) return null;
  const lines = [];
  for (let i = 0; i < bytes.length; i += 16) {
    const slice = bytes.slice(i, i + 16);
    const offset = i.toString(16).padStart(4, '0').toUpperCase();
    const hex = slice
      .map((b) => Math.max(0, Math.min(255, Number(b) & 0xff)).toString(16).padStart(2, '0').toUpperCase())
      .join(' ')
      .padEnd(16 * 3 - 1, ' ');
    const ascii = slice
      .map((b) => {
        const code = Number(b) & 0xff;
        return code >= 32 && code <= 126 ? String.fromCharCode(code) : '.';
      })
      .join('');
    lines.push(`${offset}  ${hex}  |${ascii}|`);
  }
  return lines.join('\n');
}

export function createPacketSpec({
  id,
  protocol,
  type,
  label,
  from,
  to,
  srcPort = null,
  dstPort = null,
  seq = null,
  ack = null,
  payload = '',
  headers = {},
  state = 'in_transit', // delivered | dropped | retransmitted | encrypted | error
  encrypted = false,
  bytes = null,
}) {
  return {
    id,
    protocol,
    type,
    label,
    from,
    to,
    srcPort,
    dstPort,
    seq,
    ack,
    payload,
    headers,
    state,
    encrypted,
    bytes,
    hexDump: formatHexAscii(bytes),
    simulatedNotice: 'Simulated educational packet structure (not a live network capture).',
  };
}
