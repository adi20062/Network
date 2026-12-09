import { useEffect, useMemo, useState } from 'react';
import { Wrench } from 'lucide-react';
import {
  analyzeIpv6,
  analyzeMac,
  calculateSubnet,
  checkPasswordStrength,
  decodeJwt,
  DNS_RECORDS_REF,
  HTTP_STATUS_CODES,
  planVlsmSubnets,
  WELL_KNOWN_PORTS,
} from '../utils/networkTools';
import { platformApi } from '../services/platformApi';
import Badge from '../components/ui/Badge';
import CodeBlock from '../components/ui/CodeBlock';
import { SkeletonCardGrid } from '../components/ui/Skeleton';
import SeoHead from '../components/seo/SeoHead';
import Breadcrumbs from '../components/seo/Breadcrumbs';
import { buildSoftwareAppSchema } from '../config/seoCatalog';

const TOOL_LIST = [
  { id: 'ipv4', name: '1. IPv4 Calculator', desc: 'Inspect IPv4 class, scope, binary bits, and network boundaries.' },
  { id: 'ipv6', name: '2. IPv6 Explorer', desc: 'Expand, compress, and classify 128-bit IPv6 addresses.' },
  { id: 'subnet', name: '3. Subnet Calculator', desc: 'Calculate subnet mask, network, broadcast, and usable host range.' },
  { id: 'cidr', name: '4. CIDR Calculator', desc: 'Evaluate CIDR prefix blocks, wildcard masks, and total IP counts.' },
  { id: 'binary', name: '5. Binary Converter', desc: 'Convert integers between binary (base-2) and decimal.' },
  { id: 'decimal', name: '6. Decimal Converter', desc: 'Convert decimal numbers into binary, octal, and hexadecimal.' },
  { id: 'hex', name: '7. Hexadecimal Converter', desc: 'Convert hexadecimal bytes (e.g. 0xC0) to decimal and binary.' },
  { id: 'mac', name: '8. MAC Address Explorer', desc: 'Normalize formats and decode OUI, NIC, U/L, and I/G bits.' },
  { id: 'ports', name: '9. Port Number Explorer', desc: 'Search IANA well-known and registered service ports.' },
  { id: 'dns', name: '10. DNS Record Explorer', desc: 'Inspect DNS resource record formats and zone syntax.' },
  { id: 'http-status', name: '11. HTTP Status Explorer', desc: 'Search 2xx, 3xx, 4xx, and 5xx HTTP response codes.' },
  { id: 'url', name: '12. URL Encoder / Decoder', desc: 'Percent-encode or decode query parameters safely.' },
  { id: 'base64', name: '13. Base64 Encoder / Decoder', desc: 'UTF-8 safe Base64 encoding and decoding.' },
  { id: 'json', name: '14. JSON Formatter', desc: 'Validate, pretty-print, or minify JSON payloads.' },
  { id: 'jwt', name: '15. JWT Decoder', desc: 'Inspect JWT header and claims payload (signature not verified).' },
  { id: 'regex', name: '16. Regex Tester', desc: 'Test regular expressions against logs, IPs, or headers.' },
  { id: 'password', name: '17. Password Strength Checker', desc: 'Estimate character-pool entropy and policy readiness.' },
  { id: 'hash', name: '18. Hash Generator', desc: 'Generate SHA-1, SHA-256, SHA-384, and SHA-512 digests via WebCrypto.' },
  { id: 'tls', name: '19. SSL/TLS Concept Explorer', desc: 'Compare TLS 1.2 vs TLS 1.3 handshakes and AEAD suites.' },
  { id: 'vlsm', name: '20. Network Address Planner', desc: 'Allocate VLSM subnets efficiently from a base CIDR block.' },
  { id: 'cli-catalog', name: 'CLI Diagnostic Reference', desc: 'Database-backed Wireshark, tcpdump, curl, Nmap, dig, iperf3 docs.' },
];

export default function ToolsPage() {
  const [activeTool, setActiveTool] = useState('ipv4');
  const [cliTools, setCliTools] = useState([]);
  const [loadingTools, setLoadingTools] = useState(true);

  // Shared tool states
  const [ipInput, setIpInput] = useState('192.168.10.42');
  const [cidrInput, setCidrInput] = useState(24);
  const [ipv6Input, setIpv6Input] = useState('2001:0db8:0000:0000:0000:0000:0000:0001');
  const [binInput, setBinInput] = useState('11000000');
  const [decInput, setDecInput] = useState('443');
  const [hexInput, setHexInput] = useState('1bb');
  const [macInput, setMacInput] = useState('00:1a:2b:3c:4d:5e');
  const [searchFilter, setSearchFilter] = useState('');
  const [textInput, setTextInput] = useState('https://netprotocol.dev/api/protocols?layer=Transport&q=tcp syn');
  const [jsonInput, setJsonInput] = useState('{"protocol":"QUIC","port":443,"secure":true}');
  const [jwtInput, setJwtInput] = useState(
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMDAxIiwicm9sZSI6ImxlYXJuZXIiLCJpc3MiOiJuZXRwcm90b2NvbCJ9.demo_sig'
  );
  const [regexPattern, setRegexPattern] = useState('\\b(?:\\d{1,3}\\.){3}\\d{1,3}\\b');
  const [regexSample, setRegexSample] = useState('Client 192.168.1.10 connected to server 10.0.0.50 via port 443');
  const [pwInput, setPwInput] = useState('NetPr0tocol!2026');
  const [hashInput, setHashInput] = useState('NETPROTOCOL EXPLORER');
  const [hashAlgo, setHashAlgo] = useState('SHA-256');
  const [hashDigest, setHashDigest] = useState('');
  const [vlsmBase, setVlsmBase] = useState('192.168.10.0/24');
  const [vlsmHosts, setVlsmHosts] = useState('100, 50, 20, 10');

  useEffect(() => {
    let active = true;
    platformApi
      .tools({ limit: 20 })
      .then((res) => {
        if (active) setCliTools(res.data?.items || []);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingTools(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const bytes = new TextEncoder().encode(hashInput);
    window.crypto.subtle
      .digest(hashAlgo, bytes)
      .then((buf) => {
        if (!active) return;
        const hex = Array.from(new Uint8Array(buf))
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('');
        setHashDigest(hex);
      })
      .catch(() => {
        if (active) setHashDigest('Hashing unavailable in current context.');
      });
    return () => {
      active = false;
    };
  }, [hashInput, hashAlgo]);

  const subnetResult = useMemo(() => calculateSubnet(ipInput, cidrInput), [ipInput, cidrInput]);
  const ipv6Result = useMemo(() => analyzeIpv6(ipv6Input), [ipv6Input]);
  const macResult = useMemo(() => analyzeMac(macInput), [macInput]);
  const jwtResult = useMemo(() => decodeJwt(jwtInput), [jwtInput]);
  const pwResult = useMemo(() => checkPasswordStrength(pwInput), [pwInput]);
  const vlsmResult = useMemo(() => planVlsmSubnets(vlsmBase, vlsmHosts), [vlsmBase, vlsmHosts]);

  const currentMeta = TOOL_LIST.find((t) => t.id === activeTool) || TOOL_LIST[0];

  const renderToolBody = () => {
    if (activeTool === 'ipv4' || activeTool === 'subnet' || activeTool === 'cidr') {
      return (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-medium text-slate-500">IPv4 Address</label>
              <input
                value={ipInput}
                onChange={(e) => setIpInput(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-500">CIDR Prefix (/{cidrInput})</label>
              <input
                type="number"
                min={0}
                max={32}
                value={cidrInput}
                onChange={(e) => setCidrInput(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>
          {subnetResult.error ? (
            <p className="text-sm text-rose-500">{subnetResult.error}</p>
          ) : (
            <dl className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs sm:grid-cols-3 dark:border-slate-800 dark:bg-slate-950">
              <div><dt className="text-slate-500">Network Address</dt><dd className="mt-0.5 font-mono font-bold">{subnetResult.network}/{subnetResult.cidr}</dd></div>
              <div><dt className="text-slate-500">Subnet Mask</dt><dd className="mt-0.5 font-mono font-bold">{subnetResult.mask}</dd></div>
              <div><dt className="text-slate-500">Wildcard Mask</dt><dd className="mt-0.5 font-mono font-bold">{subnetResult.wildcard}</dd></div>
              <div><dt className="text-slate-500">Broadcast Address</dt><dd className="mt-0.5 font-mono font-bold">{subnetResult.broadcast}</dd></div>
              <div><dt className="text-slate-500">Usable Host Range</dt><dd className="mt-0.5 font-mono font-bold">{subnetResult.firstHost} – {subnetResult.lastHost}</dd></div>
              <div><dt className="text-slate-500">Usable Hosts</dt><dd className="mt-0.5 font-mono font-bold">{subnetResult.usableHosts.toLocaleString()} ({subnetResult.totalAddrs.toLocaleString()} total)</dd></div>
              <div><dt className="text-slate-500">Class / Scope</dt><dd className="mt-0.5 font-semibold">{subnetResult.ipClass} &bull; {subnetResult.scope}</dd></div>
              <div className="sm:col-span-2"><dt className="text-slate-500">Binary Octets</dt><dd className="mt-0.5 font-mono">{subnetResult.binaryIp}</dd></div>
            </dl>
          )}
        </div>
      );
    }

    if (activeTool === 'ipv6') {
      return (
        <div className="space-y-4">
          <input
            value={ipv6Input}
            onChange={(e) => setIpv6Input(e.target.value)}
            placeholder="Enter IPv6 address (e.g. 2001:db8::1 or fe80::1)"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          {ipv6Result.error ? (
            <p className="text-sm text-rose-500">{ipv6Result.error}</p>
          ) : (
            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 font-mono text-xs dark:border-slate-800 dark:bg-slate-950">
              <p><span className="text-slate-500">Expanded: </span>{ipv6Result.expanded}</p>
              <p><span className="text-slate-500">Compressed: </span>{ipv6Result.compressed}</p>
              <p className="font-sans font-semibold text-sky-600 dark:text-sky-400">Scope: {ipv6Result.type}</p>
            </div>
          )}
        </div>
      );
    }

    if (activeTool === 'binary' || activeTool === 'decimal' || activeTool === 'hex') {
      const val =
        activeTool === 'binary'
          ? (/^[01]+$/.test(binInput.trim()) ? parseInt(binInput.trim(), 2) : NaN)
          : activeTool === 'decimal'
          ? (/^\d+$/.test(decInput.trim()) ? parseInt(decInput.trim(), 10) : NaN)
          : (/^(0x)?[0-9a-fA-F]+$/.test(hexInput.trim()) ? parseInt(hexInput.trim(), 16) : NaN);

      return (
        <div className="space-y-4">
          <input
            value={activeTool === 'binary' ? binInput : activeTool === 'decimal' ? decInput : hexInput}
            onChange={(e) => {
              if (activeTool === 'binary') setBinInput(e.target.value);
              else if (activeTool === 'decimal') setDecInput(e.target.value);
              else setHexInput(e.target.value);
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          {Number.isNaN(val) ? (
            <p className="text-sm text-rose-500">Enter a valid {activeTool} integer.</p>
          ) : (
            <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 font-mono text-xs sm:grid-cols-4 dark:border-slate-800 dark:bg-slate-950">
              <div><p className="text-slate-500">Decimal</p><p className="mt-1 font-bold">{val}</p></div>
              <div><p className="text-slate-500">Binary</p><p className="mt-1 font-bold">{val.toString(2)}</p></div>
              <div><p className="text-slate-500">Hexadecimal</p><p className="mt-1 font-bold">0x{val.toString(16).toUpperCase()}</p></div>
              <div><p className="text-slate-500">Octal</p><p className="mt-1 font-bold">0o{val.toString(8)}</p></div>
            </div>
          )}
        </div>
      );
    }

    if (activeTool === 'mac') {
      return (
        <div className="space-y-4">
          <input
            value={macInput}
            onChange={(e) => setMacInput(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          {macResult.error ? (
            <p className="text-sm text-rose-500">{macResult.error}</p>
          ) : (
            <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs sm:grid-cols-2 dark:border-slate-800 dark:bg-slate-950">
              <p><span className="text-slate-500">IEEE Colon:</span> <span className="font-mono font-bold">{macResult.colonFormat}</span></p>
              <p><span className="text-slate-500">Cisco Dotted:</span> <span className="font-mono font-bold">{macResult.ciscoFormat}</span></p>
              <p><span className="text-slate-500">OUI Vendor Prefix:</span> <span className="font-mono font-bold">{macResult.oui}</span></p>
              <p><span className="text-slate-500">NIC Specific:</span> <span className="font-mono font-bold">{macResult.nic}</span></p>
              <p><span className="text-slate-500">Transmission:</span> {macResult.castType}</p>
              <p><span className="text-slate-500">Administration:</span> {macResult.adminScope}</p>
            </div>
          )}
        </div>
      );
    }

    if (activeTool === 'ports' || activeTool === 'http-status' || activeTool === 'dns') {
      const q = searchFilter.trim().toLowerCase();
      const rows =
        activeTool === 'ports'
          ? WELL_KNOWN_PORTS.filter((p) => !q || String(p.port).includes(q) || p.service.toLowerCase().includes(q) || p.desc.toLowerCase().includes(q))
          : activeTool === 'http-status'
          ? HTTP_STATUS_CODES.filter((s) => !q || String(s.code).includes(q) || s.text.toLowerCase().includes(q) || s.desc.toLowerCase().includes(q))
          : DNS_RECORDS_REF.filter((d) => !q || d.type.toLowerCase().includes(q) || d.purpose.toLowerCase().includes(q));

      return (
        <div className="space-y-3">
          <input
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            placeholder="Filter entries..."
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          <div className="max-h-80 space-y-2 overflow-y-auto">
            {rows.map((r, i) => (
              <div key={i} className="rounded-lg border border-slate-200 p-3 text-xs dark:border-slate-800">
                {activeTool === 'ports' && (
                  <p><Badge tone="sky">Port {r.port} ({r.proto})</Badge> <strong className="ml-2">{r.service}</strong> — {r.desc}</p>
                )}
                {activeTool === 'http-status' && (
                  <p><Badge tone={r.code >= 500 ? 'rose' : r.code >= 400 ? 'amber' : 'emerald'}>{r.code} {r.text}</Badge> <span className="ml-2">{r.desc}</span></p>
                )}
                {activeTool === 'dns' && (
                  <div>
                    <p><Badge tone="indigo">{r.type}</Badge> <span className="ml-2 font-medium">{r.purpose}</span></p>
                    <p className="mt-1 font-mono text-[11px] text-slate-500">{r.example}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (activeTool === 'url' || activeTool === 'base64') {
      let encoded = '';
      let decoded;
      try {
        if (activeTool === 'url') {
          encoded = encodeURIComponent(textInput);
          decoded = decodeURIComponent(textInput);
        } else {
          encoded = btoa(unescape(encodeURIComponent(textInput)));
          decoded = decodeURIComponent(escape(atob(textInput.trim())));
        }
      } catch {
        decoded = 'Input is not valid encoded text for decoding.';
      }
      return (
        <div className="space-y-3">
          <textarea
            rows={3}
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
          />
          <div className="grid gap-3 md:grid-cols-2">
            <CodeBlock title="Encoded Output" language="text" code={encoded} />
            <CodeBlock title="Decoded Output" language="text" code={decoded} />
          </div>
        </div>
      );
    }

    if (activeTool === 'json') {
      let formatted = '';
      let error = '';
      try {
        formatted = JSON.stringify(JSON.parse(jsonInput), null, 2);
      } catch (e) {
        error = e.message;
      }
      return (
        <div className="space-y-3">
          <textarea
            rows={4}
            value={jsonInput}
            onChange={(e) => setJsonInput(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
          />
          {error ? (
            <p className="text-xs font-medium text-rose-500">Invalid JSON: {error}</p>
          ) : (
            <CodeBlock title="Validated & Formatted JSON" language="json" code={formatted} />
          )}
        </div>
      );
    }

    if (activeTool === 'jwt') {
      return (
        <div className="space-y-3">
          <textarea
            rows={3}
            value={jwtInput}
            onChange={(e) => setJwtInput(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
          />
          <p className="text-xs text-amber-600 dark:text-amber-400">
            Educational Note: JWT decoding reveals Base64Url header/claims only; cryptographic signature verification requires the server secret/public key.
          </p>
          {jwtResult.error ? (
            <p className="text-xs text-rose-500">{jwtResult.error}</p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              <CodeBlock title="Header" language="json" code={JSON.stringify(jwtResult.header, null, 2)} />
              <CodeBlock title="Payload Claims" language="json" code={JSON.stringify(jwtResult.payload, null, 2)} />
            </div>
          )}
        </div>
      );
    }

    if (activeTool === 'regex') {
      let matches = [];
      let regexErr = '';
      try {
        const re = new RegExp(regexPattern, 'g');
        matches = Array.from(regexSample.matchAll(re)).map((m) => m[0]);
      } catch (e) {
        regexErr = e.message;
      }
      return (
        <div className="space-y-3">
          <input
            value={regexPattern}
            onChange={(e) => setRegexPattern(e.target.value)}
            placeholder="Regular expression pattern"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
          />
          <textarea
            rows={3}
            value={regexSample}
            onChange={(e) => setRegexSample(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
          />
          {regexErr ? (
            <p className="text-xs text-rose-500">{regexErr}</p>
          ) : (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950">
              <p className="font-semibold">Matches ({matches.length}):</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {matches.map((m, idx) => (
                  <Badge key={idx} tone="emerald">{m}</Badge>
                ))}
              </div>
            </div>
          )}
        </div>
      );
    }

    if (activeTool === 'password') {
      return (
        <div className="space-y-4">
          <input
            type="text"
            value={pwInput}
            onChange={(e) => setPwInput(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs dark:border-slate-800 dark:bg-slate-950">
            <p className="text-sm font-bold">
              Strength: {pwResult.label} (~{pwResult.entropyBits} bits entropy)
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Badge tone={pwResult.checks.minLength ? 'emerald' : 'rose'}>12+ chars</Badge>
              <Badge tone={pwResult.checks.upper ? 'emerald' : 'rose'}>Uppercase</Badge>
              <Badge tone={pwResult.checks.lower ? 'emerald' : 'rose'}>Lowercase</Badge>
              <Badge tone={pwResult.checks.digit ? 'emerald' : 'rose'}>Digit</Badge>
              <Badge tone={pwResult.checks.symbol ? 'emerald' : 'rose'}>Symbol</Badge>
            </div>
          </div>
        </div>
      );
    }

    if (activeTool === 'hash') {
      return (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-3">
            <input
              value={hashInput}
              onChange={(e) => setHashInput(e.target.value)}
              className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
            <select
              value={hashAlgo}
              onChange={(e) => setHashAlgo(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="SHA-256">SHA-256</option>
              <option value="SHA-384">SHA-384</option>
              <option value="SHA-512">SHA-512</option>
              <option value="SHA-1">SHA-1 (Legacy Only)</option>
            </select>
          </div>
          <CodeBlock title={`${hashAlgo} Digest (Hex)`} language="text" code={hashDigest} />
        </div>
      );
    }

    if (activeTool === 'tls') {
      return (
        <div className="grid gap-4 md:grid-cols-2 text-xs">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
            <h3 className="font-bold text-sky-500">TLS 1.3 (RFC 8446 — Recommended)</h3>
            <ul className="mt-2 space-y-1.5 text-slate-600 dark:text-slate-300">
              <li>• 1-RTT Handshake (0-RTT optional resumption)</li>
              <li>• Mandatory Perfect Forward Secrecy (ECDHE)</li>
              <li>• AEAD Ciphers Only (AES-GCM, ChaCha20-Poly1305)</li>
              <li>• Encrypts server certificates after ServerHello</li>
            </ul>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
            <h3 className="font-bold text-amber-500">TLS 1.2 vs Deprecated SSL</h3>
            <ul className="mt-2 space-y-1.5 text-slate-600 dark:text-slate-300">
              <li>• TLS 1.2 takes 2-RTT; safe ONLY with ECDHE + GCM suites</li>
              <li>• TLS 1.0 / 1.1 &amp; SSLv3 (POODLE/BEAST) must be disabled</li>
              <li>• Always enable HSTS and automated X.509 ACME renewal</li>
            </ul>
          </div>
        </div>
      );
    }

    if (activeTool === 'vlsm') {
      return (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs text-slate-500">Base CIDR Block</label>
              <input
                value={vlsmBase}
                onChange={(e) => setVlsmBase(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="text-xs text-slate-500">Required Hosts per Subnet (comma-separated)</label>
              <input
                value={vlsmHosts}
                onChange={(e) => setVlsmHosts(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>
          {vlsmResult.error ? (
            <p className="text-sm text-rose-500">{vlsmResult.error}</p>
          ) : (
            <div className="space-y-2">
              {vlsmResult.allocations.map((a, idx) => (
                <div key={idx} className="rounded-lg border border-slate-200 p-3 text-xs dark:border-slate-800">
                  <p className="font-semibold text-sky-600 dark:text-sky-400">
                    {a.name}: <span className="font-mono">{a.network}/{a.cidr}</span>
                  </p>
                  <p className="mt-0.5 text-slate-600 dark:text-slate-400">
                    Mask: {a.mask} &bull; Range: {a.firstHost} – {a.lastHost} &bull; Usable: {a.usableHosts}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      );
    }

    return loadingTools ? (
      <SkeletonCardGrid count={4} colsClass="grid gap-4 md:grid-cols-2" label="Loading CLI tool catalog..." />
    ) : (
      <div className="grid gap-4 md:grid-cols-2">
        {cliTools.map((t) => (
          <div key={t.id} className="space-y-2 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold">{t.name}</h3>
              <Badge tone="sky">{t.category}</Badge>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">{t.summary}</p>
            {t.cli_syntax && <CodeBlock title="Syntax" language="bash" code={t.cli_syntax} />}
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <SeoHead
        canonicalPath="/tools"
        schemas={[
          buildSoftwareAppSchema({
            name: 'NETPROTOCOL 20 Networking & Security Utilities',
            description:
              'Interactive CIDR/VLSM subnet calculator, IPv4/IPv6 analyzer, JWT decoder, hash tools, and CLI syntax guides.',
            canonicalPath: '/tools',
          }),
        ]}
      />
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Network Tools', to: '/tools' }]} />
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Educational Network Tools (20 Utilities + CLI Reference)
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Interactive calculators, encoders, parsers, and subnet planners with live validation.
          </p>
        </div>
        <Badge tone="sky">20 Interactive Tools</Badge>
      </div>

      <div className="grid gap-6 lg:grid-cols-4">
        <aside className="max-h-[540px] space-y-1 overflow-y-auto rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-900">
          {TOOL_LIST.map((tool) => (
            <button
              key={tool.id}
              type="button"
              onClick={() => setActiveTool(tool.id)}
              className={`w-full rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors ${
                activeTool === tool.id
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {tool.name}
            </button>
          ))}
        </aside>

        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-3 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
            <Wrench className="h-5 w-5 text-sky-500" />
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">{currentMeta.name}</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">{currentMeta.desc}</p>
            </div>
          </div>
          {renderToolBody()}
        </div>
      </div>
    </div>
  );
}
