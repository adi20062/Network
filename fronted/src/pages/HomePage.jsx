import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Binary,
  Bitcoin,
  BookOpen,
  Code2,
  Cpu,
  FlaskConical,
  FolderGit2,
  GraduationCap,
  Layers,
  Network,
  RefreshCw,
  Search,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { aiApi } from '../services/aiApi';
import { bitcoinApi } from '../services/bitcoinApi';
import { platformApi, protocolsApi } from '../services/platformApi';
import { useAuth, useToast } from '../context/hooks';
import ProtocolCard from '../components/ui/ProtocolCard';
import Badge from '../components/ui/Badge';
import { CardSkeleton } from '../components/ui/Skeleton';
import NetproAiIcon from '../components/brand/NetproAiIcon';
import SeoHead from '../components/seo/SeoHead';
import {
  buildFaqSchema,
  buildSoftwareAppSchema,
  buildWebSiteSchemas,
} from '../config/seoCatalog';

const HOME_FAQS = [
  {
    question: 'What internet protocols and networking topics can I learn on NETPROTOCOL EXPLORER?',
    answer:
      'You can explore 39+ internet and security protocols across all OSI and TCP/IP layers—including TCP, UDP, HTTP/HTTPS, TLS 1.3, DNS, DHCP, ARP, BGP, OSPF, SSH, and IPsec—complete with header diagrams, packet byte structures, and security postures.',
  },
  {
    question: 'Do the 2D and 3D network protocol simulators require software installation?',
    answer:
      'No. All interactive 2D and 3D network protocol simulators, the network topology builder, the packet byte inspector, and the Bitcoin cryptographic labs run directly in modern desktop and mobile web browsers.',
  },
  {
    question: 'What does the Bitcoin Learning Center teach?',
    answer:
      'The Bitcoin Learning Center includes 18 structured lessons and real browser-computed 3D laboratories covering SHA-256 compression rounds, Merkle tree SPV proofs, BIP 340 Schnorr signatures, UTXO coin selection, SegWit serialization, mempool fee markets, and Proof-of-Work mining.',
  },
  {
    question: 'Can I explore protocols, simulators, and networking tools without creating an account?',
    answer:
      'Yes. All public protocol guides, 2D/3D protocol and topology simulators, packet inspection tools, Bitcoin labs, and networking calculators are freely accessible without logging in. An account is only needed to save personal bookmarks, progress, and graded exam attempts.',
  },
];

const LAB_CARDS = [
  {
    title: 'Packet Inspector',
    desc: 'Dissect Ethernet, IPv4/IPv6, TCP flags, UDP, DNS queries, and HTTP frames byte by byte.',
    to: '/packet-inspector',
    icon: Binary,
    tone: 'text-emerald-500 bg-emerald-500/10',
  },
  {
    title: 'Web Dev & API Labs',
    desc: 'Explore React 19 + PHP 8 REST integration and test HTTP payloads in the SSRF-guarded playground.',
    to: '/web-dev-lab',
    icon: FlaskConical,
    tone: 'text-amber-500 bg-amber-500/10',
  },
  {
    title: '20 Network & CLI Tools',
    desc: 'CIDR/VLSM calculator, subnet analyzer, JWT decoder, regex tester, hash tools & CLI cheat sheets.',
    to: '/tools',
    icon: Wrench,
    tone: 'text-indigo-500 bg-indigo-500/10',
  },
];

export default function HomePage() {
  const { isAuthenticated, user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  const [featuredProtocols, setFeaturedProtocols] = useState([]);
  const [totalProtocols, setTotalProtocols] = useState(40);
  const [categories, setCategories] = useState([]);
  const [languages, setLanguages] = useState([]);
  const [totalLanguages, setTotalLanguages] = useState(30);
  const [technologies, setTechnologies] = useState([]);
  const [totalTechnologies, setTotalTechnologies] = useState(10);
  const [totalTools, setTotalTools] = useState(20);
  const [examTracks, setExamTracks] = useState([]);
  const [aiStatus, setAiStatus] = useState(null);
  const [btcStats, setBtcStats] = useState({ total_lessons: 18, completed_lessons: 0, overall_percent: 0, next_lesson_number: 1 });

  // Live homepage search against MySQL /api/protocols
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);

  const fetchHomepageCatalog = useCallback(() => {
    return Promise.all([
      protocolsApi.list({ limit: 6, page: 1 }),
      protocolsApi.categories(),
      platformApi.languages({ limit: 6, page: 1 }),
      platformApi.technologies({ limit: 4, page: 1 }),
      platformApi.tools({ limit: 1, page: 1 }),
      platformApi.examCategories(),
      aiApi.status().catch(() => ({ data: null })),
      bitcoinApi.overview().catch(() => ({ data: null })),
    ]).then(([protRes, catRes, langRes, techRes, toolRes, examRes, aiRes, btcRes]) => {
      setFeaturedProtocols(protRes.data?.items || []);
      if (protRes.data?.pagination?.total) setTotalProtocols(protRes.data.pagination.total);
      setCategories(catRes.data?.items || []);
      setLanguages(langRes.data?.items || []);
      if (langRes.data?.pagination?.total) setTotalLanguages(langRes.data.pagination.total);
      setTechnologies(techRes.data?.items || []);
      if (techRes.data?.pagination?.total) setTotalTechnologies(techRes.data.pagination.total);
      if (toolRes.data?.pagination?.total) setTotalTools(toolRes.data.pagination.total);
      setExamTracks(examRes.data?.items || []);
      if (aiRes?.data) setAiStatus(aiRes.data);
      if (btcRes?.data?.stats) setBtcStats(btcRes.data.stats);
    });
  }, []);

  const loadHomepageData = () => {
    setLoadError(null);
    setLoading(true);
    fetchHomepageCatalog()
      .catch((err) => setLoadError(err.message || 'Unable to load platform catalog from API.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    let active = true;
    fetchHomepageCatalog()
      .catch((err) => {
        if (active) setLoadError(err.message || 'Unable to load platform catalog.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchHomepageCatalog]);

  // Debounced live protocol search
  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      const t = setTimeout(() => setSearchResults([]), 0);
      return () => clearTimeout(t);
    }
    const timer = setTimeout(() => {
      setSearching(true);
      protocolsApi
        .list({ search: q, limit: 6 })
        .then((res) => setSearchResults(res.data?.items || []))
        .catch(() => setSearchResults([]))
        .finally(() => setSearching(false));
    }, 240);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleBookmarkToggle = async (id) => {
    if (!isAuthenticated) {
      toast.info('Please sign in to save protocol bookmarks to your account.');
      navigate('/login');
      return;
    }
    try {
      const res = await protocolsApi.toggleBookmark(id);
      const bookmarked = Boolean(res.data?.bookmarked);
      setFeaturedProtocols((prev) =>
        prev.map((p) => (p.id === id ? { ...p, is_bookmarked: bookmarked } : p))
      );
      toast.success(bookmarked ? 'Protocol bookmarked.' : 'Bookmark removed.');
    } catch (err) {
      toast.error(err.message || 'Bookmark failed.');
    }
  };

  return (
    <div className="space-y-12 pb-6">
      <SeoHead
        canonicalPath="/"
        schemas={[
          ...buildWebSiteSchemas(),
          buildSoftwareAppSchema({
            name: 'NETPROTOCOL EXPLORER PRO',
            description:
              'Interactive web workbench for learning internet protocols, 2D/3D packet simulation, cybersecurity defense, and Bitcoin cryptography.',
            canonicalPath: '/',
            featureList: [
              '39+ Network & Security Protocol Guides',
              '2D & 3D Interactive Protocol Simulators',
              'LAN/WAN Network Topology Builder',
              'Packet Byte Inspector & 20 Networking Tools',
              'Bitcoin 3D Cryptographic Algorithm Labs',
            ],
          }),
          buildFaqSchema(HOME_FAQS),
        ]}
      />
      {/* 1. Hero Section */}
      <section className="np-ambient-glow grid items-center gap-8 rounded-2xl border border-slate-200/70 bg-white/60 p-6 backdrop-blur-xs sm:p-8 lg:grid-cols-12 dark:border-slate-800/80 dark:bg-slate-900/40">
        <div className="space-y-5 lg:col-span-7">
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            <span>Interactive Network Architecture &amp; Cybersecurity Workbench</span>
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl lg:text-5xl dark:text-white">
            Explore the Internet.{' '}
            <span className="bg-gradient-to-r from-cyan-500 via-blue-500 to-emerald-500 bg-clip-text text-transparent">
              Understand Every Protocol.
            </span>
          </h1>

          <p className="max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base dark:text-slate-300">
            An interactive platform to explore network protocols, understand data transmission, simulate network operations, learn cybersecurity and discover blockchain technology.
          </p>

          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              to="/protocols"
              className="inline-flex items-center gap-2 rounded-xl bg-cyan-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-cyan-500"
            >
              <Network className="h-4 w-4" />
              <span>Explore Protocols</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to={isAuthenticated ? '/dashboard' : '/register'}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              <span>{isAuthenticated ? `Start Learning (${user?.full_name?.split(' ')[0]})` : 'Start Learning'}</span>
            </Link>
            <Link
              to="/simulators/protocols"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              <Layers className="h-4 w-4 text-emerald-500" />
              <span>3D &amp; 2D Simulators</span>
            </Link>
          </div>
        </div>

        {/* Live Platform Architecture Stats Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Live MySQL Curriculum Coverage
            </span>
            <Badge tone="emerald">Database Active</Badge>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3">
            {[
              { label: 'Core & Secure Protocols', value: totalProtocols, to: '/protocols', color: 'text-cyan-500' },
              { label: 'Programming Languages', value: totalLanguages, to: '/languages', color: 'text-blue-500' },
              { label: 'API Specifications', value: totalTechnologies, to: '/technologies', color: 'text-emerald-500' },
              { label: 'Network & Sec Tools', value: totalTools, to: '/tools', color: 'text-amber-500' },
            ].map((stat) => (
              <Link
                key={stat.label}
                to={stat.to}
                className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 transition-colors hover:border-cyan-500/50 dark:border-slate-800 dark:bg-slate-950"
              >
                <p className={`text-2xl font-extrabold tabular-nums ${stat.color}`}>{stat.value}+</p>
                <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-400">{stat.label}</p>
              </Link>
            ))}
          </div>

          <div className="mt-4 flex items-center justify-between rounded-xl bg-slate-950 px-4 py-3 text-xs text-slate-200">
            <span className="font-mono text-cyan-300">TCP &bull; TLS 1.3 &bull; DNS &bull; BGP &bull; QUIC</span>
            <Link to="/simulators/protocols" className="font-semibold text-emerald-400 hover:underline">
              34 Simulators &rarr;
            </Link>
          </div>
        </div>
      </section>

      {/* 3. Live Interactive Protocol Search */}
      <section aria-labelledby="home-search-heading" className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <h2 id="home-search-heading" className="text-lg font-bold text-slate-900 dark:text-white">
              Search Any Network Protocol Instantly
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Query MySQL live by protocol name, port number, OSI layer, or RFC topic (e.g., TCP, 443, WireGuard, DHCP).
            </p>
          </div>
          <Link
            to={searchQuery.trim() ? `/protocols?search=${encodeURIComponent(searchQuery.trim())}` : '/protocols'}
            className="text-xs font-semibold text-cyan-600 hover:underline dark:text-cyan-400"
          >
            Open Full Protocol Explorer &rarr;
          </Link>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            navigate(searchQuery.trim() ? `/protocols?search=${encodeURIComponent(searchQuery.trim())}` : '/protocols');
          }}
          className="mt-4 flex flex-col gap-2 sm:flex-row"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search network protocols"
              placeholder="Search TCP, HTTPS, QUIC, BGP, DNSSEC, 443, SSH..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-slate-900 focus:border-cyan-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-cyan-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-cyan-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-cyan-500"
          >
            Search Protocols
          </button>
        </form>

        {searching && (
          <p className="mt-3 text-xs text-cyan-500">Searching MySQL protocol repository...</p>
        )}

        {!searching && searchQuery.trim().length >= 2 && (
          <div className="mt-4">
            {searchResults.length === 0 ? (
              <p className="text-xs text-slate-500">
                No exact protocol matches for &ldquo;{searchQuery}&rdquo;. Try another keyword or open the full explorer.
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {searchResults.map((p) => (
                  <Link
                    key={p.id}
                    to={`/protocols/${p.slug}`}
                    className="flex items-start justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs transition-colors hover:border-cyan-500/60 dark:border-slate-800 dark:bg-slate-950"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 dark:text-white">{p.name}</p>
                      <p className="mt-0.5 line-clamp-1 text-slate-500">{p.summary}</p>
                    </div>
                    <Badge tone="sky">{p.osi_layer}</Badge>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {loadError && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-xs text-rose-500">
          <span>{loadError}</span>
          <button
            type="button"
            onClick={loadHomepageData}
            className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 font-semibold text-white hover:bg-rose-500"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Retry
          </button>
        </div>
      )}

      {/* 4. Featured Protocols Grid */}
      <section aria-labelledby="featured-protocols-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="featured-protocols-heading" className="text-xl font-bold text-slate-900 dark:text-white">
              Featured Protocols
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Complete packet breakdown, header fields, security risks, diagrams &amp; interview questions.
            </p>
          </div>
          <Link to="/protocols" className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-600 hover:underline dark:text-cyan-400">
            View All {totalProtocols} Protocols <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {loading ? (
          <CardSkeleton count={6} />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featuredProtocols.map((p) => (
              <ProtocolCard key={p.id} protocol={p} onToggleBookmark={handleBookmarkToggle} />
            ))}
          </div>
        )}
      </section>

      {/* 5. Protocol Categories */}
      {categories.length > 0 && (
        <section aria-labelledby="categories-heading" className="space-y-4">
          <div>
            <h2 id="categories-heading" className="text-xl font-bold text-slate-900 dark:text-white">
              Protocol Categories by Architecture Layer
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Jump directly into curated OSI &amp; TCP/IP protocol tracks.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                to={`/protocols?category=${encodeURIComponent(cat.slug)}`}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-cyan-500/50 dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm text-slate-900 dark:text-white">{cat.name}</span>
                    <Badge tone="cyan">{cat.protocol_count}</Badge>
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                    {cat.description}
                  </p>
                </div>
                <span className="mt-3 text-[11px] font-semibold text-cyan-600 dark:text-cyan-400">
                  Explore Category &rarr;
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 6. Featured Side-by-Side Simulators & Bitcoin Learning Center */}
      <section aria-labelledby="featured-sims-heading" className="grid gap-6 md:grid-cols-2">
        <div className="np-card-interactive flex flex-col justify-between p-6">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan-500/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
                <Activity className="h-3.5 w-3.5" />
                Protocol Simulators
              </span>
              <span className="font-mono text-xs text-[var(--text-muted)]">34 Network Flows</span>
            </div>
            <h2 id="featured-sims-heading" className="text-xl font-bold text-slate-900 dark:text-white">
              Interactive Network Protocol Simulators
            </h2>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Visualize TCP 3-way handshake, TLS 1.3 key exchange, DNS resolution, DHCP DORA, HTTP/QUIC, BGP, and WireGuard with deterministic state transitions and packet inspection.
            </p>
            <ul className="grid grid-cols-2 gap-2 pt-1 text-[11px] text-slate-600 dark:text-slate-300">
              <li>&bull; TCP, UDP, HTTP &amp; QUIC</li>
              <li>&bull; TLS 1.3 &amp; WireGuard</li>
              <li>&bull; DNS, DoH &amp; DHCP DORA</li>
              <li>&bull; Step, Pause, Replay &amp; Logs</li>
            </ul>
          </div>
          <div className="mt-5 flex flex-wrap gap-3 pt-2">
            <Link
              to="/simulators/protocols"
              className="inline-flex items-center gap-2 rounded-xl bg-cyan-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-cyan-500"
            >
              <span>Launch Protocol Simulators</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              to="/simulators/topology"
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] px-4 py-2.5 text-xs font-semibold hover:bg-[var(--bg-elevated)]"
            >
              <span>Topology Builder</span>
            </Link>
          </div>
        </div>

        <div className="np-card-interactive flex flex-col justify-between border-amber-500/30 p-6">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                <Bitcoin className="h-3.5 w-3.5" />
                BITCOIN
              </span>
              {isAuthenticated && (
                <span className="font-mono text-xs font-semibold text-amber-500">
                  {btcStats.completed_lessons}/{btcStats.total_lessons} Lessons ({btcStats.overall_percent}%)
                </span>
              )}
            </div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              Bitcoin Learning &amp; Algorithm Simulator
            </h2>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Explore how Bitcoin works, from transaction signing to block mining and confirmations across 18 interactive lessons and live cryptographic labs.
            </p>
            <div className="grid grid-cols-2 gap-1.5 pt-1 text-[11px] text-slate-600 dark:text-slate-300">
              <span>&bull; 18 interactive lessons</span>
              <span>&bull; Bitcoin transaction simulator</span>
              <span>&bull; SHA-256 hashing lab</span>
              <span>&bull; UTXO explorer</span>
              <span>&bull; Mining &amp; PoW simulator</span>
              <span>&bull; Block &amp; Merkle explorer</span>
              <span>&bull; Mempool &amp; RBF simulator</span>
              <span>&bull; Final payment capstone lab</span>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-3 pt-2">
            <Link
              to="/bitcoin"
              className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
            >
              <span>Explore Bitcoin</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              to={`/bitcoin/lessons/${btcStats.next_lesson_number || 1}`}
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] px-4 py-2.5 text-xs font-semibold hover:bg-[var(--bg-elevated)]"
            >
              <span>Continue Learning</span>
            </Link>
          </div>
        </div>
      </section>

      {/* 6b. Interactive Simulators & Cybersecurity Labs */}
      <section aria-labelledby="labs-heading" className="space-y-4">
        <div>
          <h2 id="labs-heading" className="text-xl font-bold text-slate-900 dark:text-white">
            Interactive Simulators, Security &amp; Engineering Labs
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Deterministic educational simulations — visualize flows safely inside the browser without external risk.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {LAB_CARDS.map((lab) => {
            const Icon = lab.icon;
            return (
              <Link
                key={lab.to}
                to={lab.to}
                className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-cyan-500/50 dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <div className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${lab.tone}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-3 text-base font-bold text-slate-900 group-hover:text-cyan-600 dark:text-white dark:group-hover:text-cyan-400">
                    {lab.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">{lab.desc}</p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-cyan-600 dark:text-cyan-400">
                  Launch Lab <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 7. Programming Languages & API Technologies Preview */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Code2 className="h-5 w-5 text-cyan-500" />
              <h2 className="text-lg font-bold">{totalLanguages} Networking Languages</h2>
            </div>
            <Link to="/languages" className="text-xs font-semibold text-cyan-500 hover:underline">
              Explore All &rarr;
            </Link>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {languages.map((lang) => (
              <Link
                key={lang.id}
                to="/languages"
                className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs hover:border-cyan-500/50 dark:border-slate-800 dark:bg-slate-950"
              >
                <p className="font-bold text-slate-900 dark:text-white">{lang.name}</p>
                <p className="mt-0.5 line-clamp-1 text-slate-500">{lang.networking_strength}</p>
              </Link>
            ))}
          </div>
        </div>

        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Cpu className="h-5 w-5 text-emerald-500" />
              <h2 className="text-lg font-bold">{totalTechnologies} API Architectures</h2>
            </div>
            <Link to="/technologies" className="text-xs font-semibold text-cyan-500 hover:underline">
              Compare All &rarr;
            </Link>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {technologies.map((tech) => (
              <Link
                key={tech.id}
                to="/technologies"
                className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs hover:border-cyan-500/50 dark:border-slate-800 dark:bg-slate-950"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="font-bold text-slate-900 dark:text-white">{tech.name}</p>
                  <Badge tone="emerald">{tech.architecture_style}</Badge>
                </div>
                <p className="mt-1 line-clamp-1 text-slate-500">{tech.transport_layer}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 8. NETPRO AI Spotlight */}
      <section className="rounded-2xl border border-cyan-500/30 bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 p-6 text-white sm:p-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="flex items-start gap-4">
            <NetproAiIcon size={52} />
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-cyan-400">
                  NETPRO AI Assistant
                </span>
                <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-medium">
                  {aiStatus?.online ? `Provider Ready (${aiStatus.provider})` : 'Server-Configurable LLM + RAG'}
                </span>
              </div>
              <h2 className="text-xl font-bold sm:text-2xl">
                Learn in English, Hindi, or Hinglish with MySQL-Grounded AI
              </h2>
              <p className="max-w-2xl text-xs leading-relaxed text-slate-300 sm:text-sm">
                Switch effortlessly between Beginner ELI5, Detailed Technical breakdowns, Exam Answers,
                Code Debugging, Comparison Tables, and Study Roadmaps — retrieving verified definitions directly
                from NETPROTOCOL EXPLORER&apos;s database.
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap gap-3">
            <Link
              to="/netpro-ai"
              className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-5 py-3 text-sm font-bold text-slate-950 hover:bg-cyan-400"
            >
              <Sparkles className="h-4 w-4" />
              <span>Open NETPRO AI</span>
            </Link>
          </div>
        </div>
      </section>

      {/* 9. Exam Tracks & Projects Call-To-Action */}
      <section className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-6 lg:grid-cols-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="space-y-2 lg:col-span-2">
          <div className="flex items-center gap-2 text-cyan-600 dark:text-cyan-400">
            <GraduationCap className="h-5 w-5" />
            <span className="text-xs font-bold uppercase tracking-wider">Certification &amp; Interview Prep</span>
          </div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            204 Scenario-Based Practice Questions &amp; Guided Projects
          </h2>
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            Test your knowledge across Application Protocols, Core Networking/Routing, and Security Defense tracks
            with instant MySQL-graded feedback and detailed answer explanations.
          </p>
          {examTracks.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-2">
              {examTracks.map((tr) => (
                <Badge key={tr.id} tone="sky">
                  {tr.name}
                </Badge>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-col justify-center gap-2.5">
          <Link
            to={isAuthenticated ? '/exams' : '/login'}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-cyan-500"
          >
            <BookOpen className="h-4 w-4" />
            <span>{isAuthenticated ? 'Take Practice Exam' : 'Sign In for Graded Exams'}</span>
          </Link>
          <Link
            to="/projects"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            <FolderGit2 className="h-4 w-4 text-cyan-500" />
            <span>Explore Hands-On Projects</span>
          </Link>
        </div>
      </section>

      {/* 10. Frequently Asked Questions (Qualifying visible FAQ content for FAQPage JSON-LD) */}
      <section aria-labelledby="home-faq-heading" className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 id="home-faq-heading" className="text-xl font-bold text-slate-900 dark:text-white">
            Frequently Asked Questions
          </h2>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            Quick answers on protocol coverage, browser-based simulators, cybersecurity labs, and Bitcoin tools.
          </p>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {HOME_FAQS.map((faq) => (
            <details
              key={faq.question}
              className="group rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950"
            >
              <summary className="cursor-pointer list-none font-semibold text-sm text-slate-900 dark:text-slate-100">
                {faq.question}
              </summary>
              <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {faq.answer}
              </p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
