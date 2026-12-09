import { useMemo, useState } from 'react';
import Badge from '../components/ui/Badge';
import SearchInput from '../components/ui/SearchInput';
import SeoHead from '../components/seo/SeoHead';
import Breadcrumbs from '../components/seo/Breadcrumbs';
import { buildSoftwareAppSchema } from '../config/seoCatalog';

const SAMPLE_PACKETS = [
  {
    id: 'ethernet',
    protocol: 'Ethernet',
    title: 'Ethernet II Frame (IPv4 Carry)',
    summary: '14-byte Layer 2 header carrying Destination MAC, Source MAC, and EtherType 0x0800.',
    hex: 'ff ff ff ff ff ff 00 1a 2b 3c 4d 5e 08 00 45 00 00 3c 1c 46 40 00 40 06 b1 e6 ac 10 0a 63 ac 10 0a 0c',
    fields: [
      { name: 'Destination MAC', start: 0, end: 5, value: 'ff:ff:ff:ff:ff:ff', desc: '6-byte Layer 2 target hardware address (Broadcast shown here).' },
      { name: 'Source MAC', start: 6, end: 11, value: '00:1a:2b:3c:4d:5e', desc: '6-byte sender NIC hardware address (first 3 bytes = OUI vendor).' },
      { name: 'EtherType', start: 12, end: 13, value: '0x0800 (IPv4)', desc: 'Identifies encapsulated Layer 3 protocol (0x0800 IPv4, 0x86DD IPv6, 0x0806 ARP).' },
      { name: 'Payload (IPv4 Start)', start: 14, end: 33, value: '45 00 00 3c ...', desc: 'Encapsulated Layer 3 IPv4 packet beginning at byte offset 14.' },
    ],
  },
  {
    id: 'ipv4',
    protocol: 'IPv4',
    title: 'IPv4 Header (20 Bytes)',
    summary: 'Standard 20-byte IPv4 header (IHL=5) carrying TCP (Protocol 6) with TTL=64.',
    hex: '45 00 00 3c 1c 46 40 00 40 06 b1 e6 ac 10 0a 63 ac 10 0a 0c',
    fields: [
      { name: 'Version & IHL', start: 0, end: 0, value: '0x45 (IPv4, 20B header)', desc: '4-bit Version (4) + 4-bit Internet Header Length (5 x 4 = 20 bytes).' },
      { name: 'DSCP / ECN', start: 1, end: 1, value: '0x00', desc: 'Differentiated Services QoS priority and Explicit Congestion Notification.' },
      { name: 'Total Length', start: 2, end: 3, value: '0x003c (60 bytes)', desc: 'Combined length of IPv4 header plus encapsulated TCP/UDP payload.' },
      { name: 'Identification & Flags', start: 4, end: 7, value: '0x1c46 / DF=1', desc: 'Fragment ID (0x1c46) and Flags (0x40 = Don’t Fragment bit set).' },
      { name: 'TTL', start: 8, end: 8, value: '0x40 (64 hops)', desc: 'Decremented by 1 at each router; prevents infinite routing loops.' },
      { name: 'Protocol', start: 9, end: 9, value: '0x06 (TCP)', desc: 'Upper-layer transport protocol: 1=ICMP, 6=TCP, 17=UDP.' },
      { name: 'Header Checksum', start: 10, end: 11, value: '0xb1e6', desc: 'Ones-complement checksum covering the 20-byte IPv4 header.' },
      { name: 'Source IP', start: 12, end: 15, value: '172.16.10.99', desc: '32-bit sender IPv4 address.' },
      { name: 'Destination IP', start: 16, end: 19, value: '172.16.10.12', desc: '32-bit target IPv4 address.' },
    ],
  },
  {
    id: 'ipv6',
    protocol: 'IPv6',
    title: 'IPv6 Header (40 Bytes)',
    summary: 'Fixed 40-byte IPv6 header carrying Next Header=6 (TCP) and Hop Limit=64.',
    hex: '60 00 00 00 00 14 06 40 20 01 0d b8 00 00 00 00 00 00 00 00 00 00 00 01 20 01 0d b8 00 00 00 00 00 00 00 00 00 00 00 02',
    fields: [
      { name: 'Version / TC / Flow Label', start: 0, end: 3, value: '0x60000000 (IPv6)', desc: '4-bit Version (6), 8-bit Traffic Class, 20-bit Flow Label.' },
      { name: 'Payload Length', start: 4, end: 5, value: '0x0014 (20 bytes)', desc: 'Length of payload following the fixed 40-byte IPv6 header.' },
      { name: 'Next Header', start: 6, end: 6, value: '0x06 (TCP)', desc: 'Identifies first extension header or transport protocol (6=TCP, 58=ICMPv6).' },
      { name: 'Hop Limit', start: 7, end: 7, value: '0x40 (64 hops)', desc: 'Equivalent to IPv4 TTL; router drops packet if it reaches 0.' },
      { name: 'Source IPv6 Address', start: 8, end: 23, value: '2001:db8::1', desc: '128-bit sender IPv6 address.' },
      { name: 'Destination IPv6 Address', start: 24, end: 39, value: '2001:db8::2', desc: '128-bit target IPv6 address.' },
    ],
  },
  {
    id: 'tcp',
    protocol: 'TCP',
    title: 'TCP SYN Segment Header (20 Bytes)',
    summary: 'TCP connection initiation segment from ephemeral port 51200 to HTTPS port 443.',
    hex: 'c8 00 01 bb 00 00 03 e8 00 00 00 00 50 02 ff ff 7c 2a 00 00',
    fields: [
      { name: 'Source Port', start: 0, end: 1, value: '0xc800 (51200)', desc: '16-bit client ephemeral source port.' },
      { name: 'Destination Port', start: 2, end: 3, value: '0x01bb (443)', desc: '16-bit server port (443 = HTTPS).' },
      { name: 'Sequence Number', start: 4, end: 7, value: '0x000003e8 (1000)', desc: '32-bit Initial Sequence Number (ISN) for byte stream synchronization.' },
      { name: 'Acknowledgment Number', start: 8, end: 11, value: '0x00000000 (0)', desc: 'Zero during initial SYN before server ISN is received.' },
      { name: 'Data Offset & Flags', start: 12, end: 13, value: '0x5002 (20B, SYN=1)', desc: 'Data Offset 5 (20 bytes) and Flags byte 0x02 (SYN flag set).' },
      { name: 'Window Size', start: 14, end: 15, value: '0xffff (65535)', desc: 'Advertised receive buffer size for TCP flow control.' },
      { name: 'Checksum & Urgent Ptr', start: 16, end: 19, value: '0x7c2a / 0x0000', desc: 'Integrity checksum over pseudo-header, TCP header, and payload.' },
    ],
  },
  {
    id: 'udp',
    protocol: 'UDP',
    title: 'UDP Datagram Header (8 Bytes + Payload)',
    summary: 'Compact 8-byte connectionless datagram from port 54000 to DNS port 53.',
    hex: 'd2 f0 00 35 00 0c a1 b2 50 49 4e 47',
    fields: [
      { name: 'Source Port', start: 0, end: 1, value: '0xd2f0 (54000)', desc: '16-bit client reply port.' },
      { name: 'Destination Port', start: 2, end: 3, value: '0x0035 (53)', desc: '16-bit destination service port (53 = DNS).' },
      { name: 'Length', start: 4, end: 5, value: '0x000c (12 bytes)', desc: 'Total bytes of 8-byte header + 4-byte payload.' },
      { name: 'Checksum', start: 6, end: 7, value: '0xa1b2', desc: '16-bit integrity checksum.' },
      { name: 'Payload ("PING")', start: 8, end: 11, value: '50 49 4e 47', desc: 'Application data bytes following the 8-byte UDP header.' },
    ],
  },
  {
    id: 'dns',
    protocol: 'DNS',
    title: 'DNS Standard Query Packet (example.com A)',
    summary: 'RFC 1035 wire-format DNS query with Transaction ID 0x1a2b and Recursion Desired.',
    hex: '1a 2b 01 00 00 01 00 00 00 00 00 00 07 65 78 61 6d 70 6c 65 03 63 6f 6d 00 00 01 00 01',
    fields: [
      { name: 'Transaction ID', start: 0, end: 1, value: '0x1a2b', desc: '16-bit ID echoed by resolver to prevent response mismatch.' },
      { name: 'Flags', start: 2, end: 3, value: '0x0100 (Standard Query, RD=1)', desc: 'QR=0 (Query), Opcode=0, RD=1 (Recursion Desired).' },
      { name: 'Counts (QD/AN/NS/AR)', start: 4, end: 11, value: '1 / 0 / 0 / 0', desc: 'One question entry, zero answer/authority/additional RRs.' },
      { name: 'QNAME (Length-Prefixed)', start: 12, end: 24, value: '7example3com0', desc: 'Wire-encoded labels: [7]example[3]com[0].' },
      { name: 'QTYPE & QCLASS', start: 25, end: 28, value: '0x0001 (A) / 0x0001 (IN)', desc: 'Requests IPv4 A record in Internet (IN) class.' },
    ],
  },
  {
    id: 'http',
    protocol: 'HTTP',
    title: 'HTTP/1.1 GET Request Packet',
    summary: 'Plaintext ASCII HTTP/1.1 request line and Host header.',
    hex: '47 45 54 20 2f 61 70 69 2f 68 65 61 6c 74 68 20 48 54 54 50 2f 31 2e 31 0d 0a 48 6f 73 74 3a 20 61 70 69 0d 0a 0d 0a',
    fields: [
      { name: 'Method', start: 0, end: 2, value: 'GET', desc: 'HTTP request method.' },
      { name: 'Request Target URI', start: 4, end: 14, value: '/api/health', desc: 'Resource path requested from server.' },
      { name: 'HTTP Version + CRLF', start: 16, end: 25, value: 'HTTP/1.1\\r\\n', desc: 'Protocol version terminated by CRLF (0x0d 0x0a).' },
      { name: 'Host Header + Blank Line', start: 26, end: 38, value: 'Host: api\\r\\n\\r\\n', desc: 'Mandatory HTTP/1.1 Host header followed by empty line ending headers.' },
    ],
  },
];

export default function PacketInspectorPage() {
  const [filter, setFilter] = useState('');
  const [selectedId, setSelectedId] = useState(SAMPLE_PACKETS[0].id);
  const [activeFieldIdx, setActiveFieldIdx] = useState(0);

  const visiblePackets = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return SAMPLE_PACKETS;
    return SAMPLE_PACKETS.filter(
      (p) =>
        p.protocol.toLowerCase().includes(q) ||
        p.title.toLowerCase().includes(q) ||
        p.summary.toLowerCase().includes(q)
    );
  }, [filter]);

  const packet = SAMPLE_PACKETS.find((p) => p.id === selectedId) || SAMPLE_PACKETS[0];
  const bytes = useMemo(() => packet.hex.trim().split(/\s+/), [packet.hex]);
  const activeField = packet.fields[activeFieldIdx] || packet.fields[0];

  const selectPacket = (id) => {
    setSelectedId(id);
    setActiveFieldIdx(0);
  };

  return (
    <div className="space-y-6">
      <SeoHead
        canonicalPath="/packet-inspector"
        schemas={[
          buildSoftwareAppSchema({
            name: 'NETPROTOCOL Packet Inspector & Byte Analyzer',
            description:
              'Inspect Ethernet, IPv4, IPv6, TCP, UDP, DNS, and HTTP packet headers with synchronized hex and ASCII offset highlighting.',
            canonicalPath: '/packet-inspector',
          }),
        ]}
      />
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Packet Inspector', to: '/packet-inspector' }]} />
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Packet Inspector
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Click any header field to highlight exact hexadecimal and ASCII byte offsets.
          </p>
        </div>
        <Badge tone="amber">Educational Sample Mode — Simulated Sample Packets</Badge>
      </div>

      <div className="grid gap-6 lg:grid-cols-4">
        <aside className="space-y-3 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
          <SearchInput value={filter} onChange={setFilter} placeholder="Filter sample packets..." />
          <div className="space-y-1">
            {visiblePackets.map((pkt) => (
              <button
                key={pkt.id}
                type="button"
                onClick={() => selectPacket(pkt.id)}
                className={`w-full rounded-lg px-3 py-2 text-left text-xs transition-colors ${
                  pkt.id === selectedId
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <p className="font-semibold">{pkt.protocol}</p>
                <p className={`text-[11px] ${pkt.id === selectedId ? 'text-sky-100' : 'text-slate-400'}`}>
                  {pkt.title}
                </p>
              </button>
            ))}
          </div>
        </aside>

        <div className="space-y-4 lg:col-span-3">
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">{packet.title}</h2>
                <p className="text-sm text-slate-600 dark:text-slate-400">{packet.summary}</p>
              </div>
              <Badge tone="sky">{bytes.length} bytes</Badge>
            </div>

            {/* Synchronized Hex + ASCII Viewers */}
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-slate-950 p-4 dark:border-slate-800">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Hexadecimal Bytes
                </p>
                <div className="flex flex-wrap gap-1.5 font-mono text-xs">
                  {bytes.map((hexByte, idx) => {
                    const highlighted = activeField && idx >= activeField.start && idx <= activeField.end;
                    return (
                      <span
                        key={idx}
                        className={`rounded px-1.5 py-0.5 ${
                          highlighted
                            ? 'bg-sky-500 font-bold text-white'
                            : 'bg-slate-900 text-slate-300'
                        }`}
                      >
                        {hexByte}
                      </span>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-950 p-4 dark:border-slate-800">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  ASCII Representation
                </p>
                <div className="flex flex-wrap gap-1 font-mono text-xs">
                  {bytes.map((hexByte, idx) => {
                    const code = parseInt(hexByte, 16);
                    const ch = code >= 32 && code <= 126 ? String.fromCharCode(code) : '.';
                    const highlighted = activeField && idx >= activeField.start && idx <= activeField.end;
                    return (
                      <span
                        key={idx}
                        className={`rounded px-1 py-0.5 ${
                          highlighted
                            ? 'bg-emerald-500 font-bold text-slate-950'
                            : 'text-slate-300'
                        }`}
                      >
                        {ch}
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Packet Field Explanation */}
            {activeField && (
              <div className="mt-4 rounded-xl border border-sky-500/30 bg-sky-500/10 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-bold text-slate-900 dark:text-slate-100">{activeField.name}</p>
                  <Badge tone="sky">
                    Bytes {activeField.start}–{activeField.end} &bull; {activeField.value}
                  </Badge>
                </div>
                <p className="mt-1.5 text-sm text-slate-700 dark:text-slate-300">{activeField.desc}</p>
              </div>
            )}

            {/* Decoded Fields List */}
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {packet.fields.map((field, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveFieldIdx(idx)}
                  className={`rounded-lg border p-3 text-left transition-colors ${
                    idx === activeFieldIdx
                      ? 'border-sky-500 bg-sky-500/10'
                      : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">{field.name}</span>
                    <span className="font-mono text-[11px] text-sky-600 dark:text-sky-400">
                      [{field.start}:{field.end}]
                    </span>
                  </div>
                  <p className="mt-1 truncate font-mono text-xs text-slate-500 dark:text-slate-400">
                    {field.value}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
