export function parseIpv4(ipStr) {
  const parts = String(ipStr || '').trim().split('.');
  if (parts.length !== 4) return null;
  const nums = parts.map((p) => (/^\d+$/.test(p) ? Number(p) : NaN));
  if (nums.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return null;
  return nums;
}

export function intToIpv4(num) {
  return [(num >>> 24) & 255, (num >>> 16) & 255, (num >>> 8) & 255, num & 255].join('.');
}

export function ipv4ToInt(nums) {
  return ((nums[0] << 24) >>> 0) + (nums[1] << 16) + (nums[2] << 8) + nums[3];
}

export function calculateSubnet(ipStr, prefix) {
  const octets = parseIpv4(ipStr);
  const cidr = Number(prefix);
  if (!octets || Number.isNaN(cidr) || cidr < 0 || cidr > 32) {
    return { error: 'Enter a valid IPv4 address and CIDR prefix (0-32).' };
  }
  const ipInt = ipv4ToInt(octets);
  const maskInt = cidr === 0 ? 0 : (0xffffffff << (32 - cidr)) >>> 0;
  const wildcardInt = (~maskInt) >>> 0;
  const networkInt = (ipInt & maskInt) >>> 0;
  const broadcastInt = (networkInt | wildcardInt) >>> 0;
  const totalAddrs = 2 ** (32 - cidr);
  const usableHosts = cidr >= 31 ? (cidr === 32 ? 1 : 2) : Math.max(0, totalAddrs - 2);
  const firstHost = cidr >= 31 ? networkInt : (networkInt + 1) >>> 0;
  const lastHost = cidr >= 31 ? broadcastInt : (broadcastInt - 1) >>> 0;

  let ipClass = 'Class A';
  if (octets[0] >= 128 && octets[0] <= 191) ipClass = 'Class B';
  else if (octets[0] >= 192 && octets[0] <= 223) ipClass = 'Class C';
  else if (octets[0] >= 224 && octets[0] <= 239) ipClass = 'Class D (Multicast)';
  else if (octets[0] >= 240) ipClass = 'Class E (Experimental)';

  const isPrivate =
    octets[0] === 10 ||
    (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31) ||
    (octets[0] === 192 && octets[1] === 168);

  return {
    ip: octets.join('.'),
    cidr,
    network: intToIpv4(networkInt),
    broadcast: intToIpv4(broadcastInt),
    mask: intToIpv4(maskInt),
    wildcard: intToIpv4(wildcardInt),
    firstHost: intToIpv4(firstHost),
    lastHost: intToIpv4(lastHost),
    totalAddrs,
    usableHosts,
    ipClass,
    scope: octets[0] === 127 ? 'Loopback' : isPrivate ? 'Private (RFC 1918)' : 'Public / Routable',
    binaryIp: octets.map((o) => o.toString(2).padStart(8, '0')).join('.'),
  };
}

export function analyzeIpv6(input) {
  const raw = String(input || '').trim().toLowerCase();
  if (!raw || raw.split('::').length > 2) return { error: 'Invalid IPv6 syntax (at most one :: allowed).' };
  const sides = raw.split('::');
  const left = sides[0] ? sides[0].split(':') : [];
  const right = sides.length === 2 && sides[1] ? sides[1].split(':') : [];
  const totalGroups = left.length + right.length;
  if ((sides.length === 1 && totalGroups !== 8) || (sides.length === 2 && totalGroups >= 8)) {
    return { error: 'IPv6 address must contain 8 16-bit groups.' };
  }
  const missing = sides.length === 2 ? 8 - totalGroups : 0;
  const fullGroups = [...left, ...Array(missing).fill('0000'), ...right];
  if (fullGroups.some((g) => !/^[0-9a-f]{1,4}$/.test(g))) {
    return { error: 'Each IPv6 group must contain 1 to 4 hex digits.' };
  }
  const expanded = fullGroups.map((g) => g.padStart(4, '0')).join(':');
  const trimmed = fullGroups.map((g) => g.replace(/^0+/, '') || '0');
  // Find longest run of '0'
  let bestStart = -1;
  let bestLen = 0;
  let curStart = -1;
  let curLen = 0;
  trimmed.forEach((g, idx) => {
    if (g === '0') {
      if (curStart === -1) curStart = idx;
      curLen += 1;
      if (curLen > bestLen) {
        bestLen = curLen;
        bestStart = curStart;
      }
    } else {
      curStart = -1;
      curLen = 0;
    }
  });
  let compressed = trimmed.join(':');
  if (bestLen > 1) {
    const before = trimmed.slice(0, bestStart).join(':');
    const after = trimmed.slice(bestStart + bestLen).join(':');
    compressed = `${before}::${after}`;
  }
  let type = 'Global Unicast (2000::/3 or Routable)';
  if (expanded === '0000:0000:0000:0000:0000:0000:0000:0001') type = 'Loopback (::1)';
  else if (expanded.startsWith('fe80:')) type = 'Link-Local Unicast (fe80::/10)';
  else if (expanded.startsWith('fc') || expanded.startsWith('fd')) type = 'Unique Local Address (fc00::/7)';
  else if (expanded.startsWith('ff')) type = 'Multicast (ff00::/8)';
  else if (expanded.startsWith('2001:0db8:')) type = 'Documentation Prefix (2001:db8::/32)';

  return { expanded, compressed, type };
}

export function analyzeMac(input) {
  const clean = String(input || '').trim().replace(/[:-]/g, '').toLowerCase();
  if (!/^[0-9a-f]{12}$/.test(clean)) {
    return { error: 'Enter a valid 48-bit MAC address (e.g. 00:1A:2B:3C:4D:5E).' };
  }
  const octets = clean.match(/.{2}/g);
  const firstByte = parseInt(octets[0], 16);
  return {
    colonFormat: octets.join(':').toUpperCase(),
    hyphenFormat: octets.join('-').toUpperCase(),
    ciscoFormat: `${octets[0]}${octets[1]}.${octets[2]}${octets[3]}.${octets[4]}${octets[5]}`.toLowerCase(),
    oui: octets.slice(0, 3).join(':').toUpperCase(),
    nic: octets.slice(3).join(':').toUpperCase(),
    castType: (firstByte & 1) === 1 ? 'Multicast / Broadcast (I/G bit = 1)' : 'Unicast (I/G bit = 0)',
    adminScope: (firstByte & 2) === 2 ? 'Locally Administered (U/L bit = 1)' : 'Universally Administered (Burned-in OUI)',
  };
}

export function planVlsmSubnets(baseCidrStr, hostRequirementsCsv) {
  const [baseIp, basePrefixStr] = String(baseCidrStr || '').trim().split('/');
  const baseInfo = calculateSubnet(baseIp, basePrefixStr);
  if (baseInfo.error) return { error: baseInfo.error };

  const reqs = String(hostRequirementsCsv || '')
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => !Number.isNaN(n) && n > 0)
    .sort((a, b) => b - a);

  if (reqs.length === 0) return { error: 'Enter comma-separated host requirements (e.g., 100, 50, 20, 10).' };

  const baseOctets = parseIpv4(baseInfo.network);
  let cursor = ipv4ToInt(baseOctets);
  const maxEnd = ipv4ToInt(parseIpv4(baseInfo.broadcast));
  const allocations = [];

  for (let i = 0; i < reqs.length; i += 1) {
    const needed = reqs[i];
    const hostBits = Math.ceil(Math.log2(needed + 2));
    const prefix = Math.max(0, 32 - hostBits);
    const blockSize = 2 ** hostBits;
    // Align cursor to block boundary
    if (cursor % blockSize !== 0) {
      cursor += blockSize - (cursor % blockSize);
    }
    if (cursor + blockSize - 1 > maxEnd) {
      return { error: `Insufficient space in ${baseCidrStr} to allocate ${needed} hosts.` };
    }
    const sub = calculateSubnet(intToIpv4(cursor), prefix);
    allocations.push({ name: `Subnet #${i + 1} (Need ${needed})`, ...sub });
    cursor += blockSize;
  }

  return { base: baseInfo, allocations };
}

export function decodeJwt(token) {
  const parts = String(token || '').trim().split('.');
  if (parts.length !== 3) return { error: 'JWT must have 3 dot-separated parts (header.payload.signature).' };
  try {
    const decodePart = (str) => {
      const b64 = str.replace(/-/g, '+').replace(/_/g, '/');
      const pad = b64.length % 4 ? '='.repeat(4 - (b64.length % 4)) : '';
      return JSON.parse(atob(b64 + pad));
    };
    const header = decodePart(parts[0]);
    const payload = decodePart(parts[1]);
    return { header, payload, signature: parts[2] };
  } catch {
    return { error: 'Unable to Base64Url-decode JWT JSON sections.' };
  }
}

export function checkPasswordStrength(password) {
  const p = String(password || '');
  let pool = 0;
  if (/[a-z]/.test(p)) pool += 26;
  if (/[A-Z]/.test(p)) pool += 26;
  if (/[0-9]/.test(p)) pool += 10;
  if (/[^a-zA-Z0-9]/.test(p)) pool += 32;
  const entropyBits = p.length > 0 && pool > 0 ? Math.round(p.length * Math.log2(pool)) : 0;
  let label = 'Very Weak';
  if (entropyBits >= 80) label = 'Strong';
  else if (entropyBits >= 60) label = 'Good';
  else if (entropyBits >= 40) label = 'Fair';
  return {
    length: p.length,
    entropyBits,
    label,
    checks: {
      minLength: p.length >= 12,
      upper: /[A-Z]/.test(p),
      lower: /[a-z]/.test(p),
      digit: /[0-9]/.test(p),
      symbol: /[^a-zA-Z0-9]/.test(p),
    },
  };
}

export const WELL_KNOWN_PORTS = [
  { port: 20, proto: 'TCP', service: 'FTP Data', desc: 'Active FTP data transfer channel' },
  { port: 21, proto: 'TCP', service: 'FTP Control', desc: 'FTP command session (unencrypted)' },
  { port: 22, proto: 'TCP', service: 'SSH / SFTP', desc: 'Encrypted remote terminal & file transfer' },
  { port: 25, proto: 'TCP', service: 'SMTP', desc: 'Server-to-server mail relay' },
  { port: 53, proto: 'UDP/TCP', service: 'DNS', desc: 'Domain Name System resolution' },
  { port: 67, proto: 'UDP', service: 'DHCP Server', desc: 'Dynamic IP lease server port' },
  { port: 80, proto: 'TCP', service: 'HTTP', desc: 'Plaintext Hypertext Transfer Protocol' },
  { port: 110, proto: 'TCP', service: 'POP3', desc: 'Post Office Protocol v3' },
  { port: 123, proto: 'UDP', service: 'NTP', desc: 'Network Time Protocol clock sync' },
  { port: 143, proto: 'TCP', service: 'IMAP', desc: 'Internet Message Access Protocol' },
  { port: 179, proto: 'TCP', service: 'BGP', desc: 'Border Gateway Protocol routing' },
  { port: 443, proto: 'TCP/UDP', service: 'HTTPS / QUIC', desc: 'TLS HTTP/2 & HTTP/3 QUIC traffic' },
  { port: 445, proto: 'TCP', service: 'SMB', desc: 'Windows file sharing (block on WAN)' },
  { port: 500, proto: 'UDP', service: 'IKEv2', desc: 'IPsec VPN key exchange' },
  { port: 502, proto: 'TCP', service: 'Modbus TCP', desc: 'Industrial PLC register control' },
  { port: 554, proto: 'TCP/UDP', service: 'RTSP', desc: 'Real Time Streaming Protocol' },
  { port: 587, proto: 'TCP', service: 'SMTP Submission', desc: 'Authenticated email client submission' },
  { port: 993, proto: 'TCP', service: 'IMAPS', desc: 'IMAP over TLS' },
  { port: 1080, proto: 'TCP/UDP', service: 'SOCKS5', desc: 'Session-layer proxy tunnel' },
  { port: 1812, proto: 'UDP', service: 'RADIUS Auth', desc: 'AAA authentication port' },
  { port: 1935, proto: 'TCP', service: 'RTMP', desc: 'Live media ingest' },
  { port: 3306, proto: 'TCP', service: 'MySQL / MariaDB', desc: 'Relational database engine' },
  { port: 5060, proto: 'UDP/TCP', service: 'SIP', desc: 'VoIP call signaling' },
  { port: 51820, proto: 'UDP', service: 'WireGuard', desc: 'Modern kernel VPN tunnel' },
];

export const HTTP_STATUS_CODES = [
  { code: 200, text: 'OK', desc: 'Standard success response for GET/PUT/POST.' },
  { code: 201, text: 'Created', desc: 'New resource persisted on server.' },
  { code: 204, text: 'No Content', desc: 'Success with empty response body (common for DELETE).' },
  { code: 301, text: 'Moved Permanently', desc: 'Canonical URI changed permanently.' },
  { code: 304, text: 'Not Modified', desc: 'Conditional cache hit matching ETag/Last-Modified.' },
  { code: 308, text: 'Permanent Redirect', desc: 'Permanent redirect preserving HTTP method.' },
  { code: 400, text: 'Bad Request', desc: 'Malformed JSON or invalid request syntax.' },
  { code: 401, text: 'Unauthorized', desc: 'Missing or expired authentication credentials.' },
  { code: 403, text: 'Forbidden', desc: 'Authenticated, but RBAC or policy denies access.' },
  { code: 404, text: 'Not Found', desc: 'Requested route or resource ID does not exist.' },
  { code: 409, text: 'Conflict', desc: 'Duplicate unique key or version conflict.' },
  { code: 422, text: 'Unprocessable Entity', desc: 'Input validation errors on fields.' },
  { code: 429, text: 'Too Many Requests', desc: 'Rate limit exceeded; honor Retry-After.' },
  { code: 500, text: 'Internal Server Error', desc: 'Unexpected unhandled server exception.' },
  { code: 502, text: 'Bad Gateway', desc: 'Reverse proxy received invalid upstream response.' },
  { code: 503, text: 'Service Unavailable', desc: 'Server overloaded or in maintenance mode.' },
];

export const DNS_RECORDS_REF = [
  { type: 'A', purpose: 'Maps hostname to 32-bit IPv4 address', example: 'api.example.com. 300 IN A 93.184.216.34' },
  { type: 'AAAA', purpose: 'Maps hostname to 128-bit IPv6 address', example: 'api.example.com. 300 IN AAAA 2606:2800:220:1::' },
  { type: 'CNAME', purpose: 'Aliases one domain name to another canonical domain', example: 'www.example.com. 300 IN CNAME example.com.' },
  { type: 'MX', purpose: 'Directs inbound SMTP email with priority weights', example: 'example.com. 3600 IN MX 10 mail.example.com.' },
  { type: 'TXT', purpose: 'Stores arbitrary text (SPF, DKIM, DMARC, domain verification)', example: 'example.com. 300 IN TXT "v=spf1 -all"' },
  { type: 'NS', purpose: 'Delegates domain zone to authoritative nameservers', example: 'example.com. 86400 IN NS ns1.example.com.' },
  { type: 'SRV', purpose: 'Advertises service host and port (SIP, LDAP, Minecraft)', example: '_sip._tls.example.com. 300 IN SRV 10 60 5061 sip.example.com.' },
  { type: 'PTR', purpose: 'Reverse DNS mapping IP address back to hostname', example: '34.216.184.93.in-addr.arpa. IN PTR example.com.' },
];
