export const SITE_NAME = 'NETPROTOCOL EXPLORER';
export const ORG_NAME = 'NETPROTOCOL EXPLORER PRO';
export const DEFAULT_OG_IMAGE_PATH = '/og-image.png';
export const DEFAULT_OG_IMAGE_ALT =
  'NETPROTOCOL EXPLORER — Networking, Cybersecurity, Protocol Simulators & Bitcoin Learning Platform';

const ADMIN_BASE = (import.meta.env.VITE_ADMIN_BASE_PATH || '/control-center').replace(/\/+$/, '');

export function getSiteOrigin() {
  const configured = (import.meta.env.VITE_SITE_URL || '').trim().replace(/\/+$/, '');
  if (configured) return configured;
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return '';
}

export function normalizePathname(pathname = '/') {
  const clean = String(pathname || '/').split('?')[0].split('#')[0].trim();
  if (!clean || clean === '/') return '/';
  return `/${clean.replace(/^\/+|\/+$/g, '')}`;
}

export function buildAbsoluteUrl(pathOrUrl = '/') {
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  const origin = getSiteOrigin();
  const normalized = normalizePathname(pathOrUrl);
  return origin ? `${origin}${normalized}` : normalized;
}

export function buildMediaUrl(pathOrUrl = DEFAULT_OG_IMAGE_PATH) {
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  const origin = getSiteOrigin();
  const clean = `/${String(pathOrUrl).replace(/^\/+/, '')}`;
  return origin ? `${origin}${clean}` : clean;
}

export function buildBreadcrumbSchema(items = []) {
  const validItems = items.filter((item) => item && item.label);
  if (validItems.length === 0) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: validItems.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.label,
      item: buildAbsoluteUrl(item.to || '/'),
    })),
  };
}

export function buildWebSiteSchemas() {
  const homeUrl = buildAbsoluteUrl('/');
  const logoUrl = buildMediaUrl('/android-chrome-512x512.png');

  return [
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: ORG_NAME,
      alternateName: SITE_NAME,
      url: homeUrl,
      logo: {
        '@type': 'ImageObject',
        url: logoUrl,
      },
      description:
        'Educational network engineering, internet protocol simulation, cybersecurity defense, and Bitcoin cryptography learning platform.',
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: SITE_NAME,
      url: homeUrl,
      potentialAction: {
        '@type': 'SearchAction',
        target: `${buildAbsoluteUrl('/protocols')}?search={search_term_string}`,
        'query-input': 'required name=search_term_string',
      },
    },
  ];
}

export function buildWebPageSchema({ title, description, canonicalPath }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: title,
    description,
    url: buildAbsoluteUrl(canonicalPath || '/'),
    isPartOf: {
      '@type': 'WebSite',
      name: SITE_NAME,
      url: buildAbsoluteUrl('/'),
    },
  };
}

export function buildSoftwareAppSchema({
  name,
  description,
  canonicalPath,
  applicationCategory = 'EducationalApplication',
  featureList = [],
}) {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name,
    description,
    applicationCategory,
    operatingSystem: 'Web Browser',
    url: buildAbsoluteUrl(canonicalPath || '/'),
    publisher: {
      '@type': 'Organization',
      name: ORG_NAME,
    },
  };
  if (featureList.length > 0) {
    schema.featureList = featureList.join(', ');
  }
  return schema;
}

export function buildCourseSchema({ name, description, canonicalPath, educationalLevel = 'Beginner to Advanced' }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Course',
    name,
    description,
    url: buildAbsoluteUrl(canonicalPath || '/'),
    educationalLevel,
    provider: {
      '@type': 'Organization',
      name: ORG_NAME,
      url: buildAbsoluteUrl('/'),
    },
  };
}

export function buildArticleSchema({ headline, description, canonicalPath, section = 'Networking & Security', dateModified = null }) {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'TechArticle',
    headline,
    description,
    articleSection: section,
    mainEntityOfPage: buildAbsoluteUrl(canonicalPath || '/'),
    publisher: {
      '@type': 'Organization',
      name: ORG_NAME,
      url: buildAbsoluteUrl('/'),
    },
  };
  if (dateModified) {
    schema.dateModified = dateModified;
  }
  return schema;
}

export function buildFaqSchema(items = []) {
  if (!Array.isArray(items) || items.length === 0) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  };
}

export const BITCOIN_ALGO_SEO = {
  sha256: {
    title: 'SHA-256 3D Compression & Avalanche Lab | NETPROTOCOL EXPLORER',
    description:
      'Visualize 64 FIPS 180-4 SHA-256 compression rounds, working registers a-h, message schedule expansion, and avalanche bit flips in 3D.',
    canonicalPath: '/bitcoin/algorithms/sha256',
    label: 'SHA-256 3D Lab',
  },
  'hash-lab': {
    title: 'SHA-256 3D Compression & Avalanche Lab | NETPROTOCOL EXPLORER',
    description:
      'Visualize 64 FIPS 180-4 SHA-256 compression rounds, working registers a-h, message schedule expansion, and avalanche bit flips in 3D.',
    canonicalPath: '/bitcoin/algorithms/sha256',
    label: 'SHA-256 3D Lab',
  },
  'merkle-tree': {
    title: 'Bitcoin Merkle Tree & SPV Proof 3D Lab | NETPROTOCOL EXPLORER',
    description:
      'Explore binary Merkle tree construction, double-SHA256 node hashing, and compact SPV inclusion proofs in interactive 3D.',
    canonicalPath: '/bitcoin/algorithms/merkle-tree',
    label: 'Merkle Tree 3D Lab',
  },
  'block-explorer': {
    title: 'Bitcoin Merkle Tree & SPV Proof 3D Lab | NETPROTOCOL EXPLORER',
    description:
      'Explore binary Merkle tree construction, double-SHA256 node hashing, and compact SPV inclusion proofs in interactive 3D.',
    canonicalPath: '/bitcoin/algorithms/merkle-tree',
    label: 'Merkle Tree 3D Lab',
  },
  signature: {
    title: 'BIP 340 Schnorr Signatures 3D Lab | NETPROTOCOL EXPLORER',
    description:
      'Step through Bitcoin secp256k1 BIP 340 Schnorr key generation, tagged challenge signing, and cryptographic verification.',
    canonicalPath: '/bitcoin/algorithms/signature',
    label: 'BIP 340 Schnorr 3D Lab',
  },
  utxo: {
    title: 'Bitcoin UTXO Selection & Change Output 3D Lab | NETPROTOCOL EXPLORER',
    description:
      'Inspect Unspent Transaction Output (UTXO) coin selection, input summation, miner fee calculation, and change creation in 3D.',
    canonicalPath: '/bitcoin/algorithms/utxo',
    label: 'UTXO 3D Lab',
  },
  'utxo-lab': {
    title: 'Bitcoin UTXO Selection & Change Output 3D Lab | NETPROTOCOL EXPLORER',
    description:
      'Inspect Unspent Transaction Output (UTXO) coin selection, input summation, miner fee calculation, and change creation in 3D.',
    canonicalPath: '/bitcoin/algorithms/utxo',
    label: 'UTXO 3D Lab',
  },
  transaction: {
    title: 'Bitcoin SegWit Transaction Serialization 3D Lab | NETPROTOCOL EXPLORER',
    description:
      'Assemble and serialize SegWit Bitcoin transactions byte by byte, inspecting witness data, virtual bytes, and RBF flags.',
    canonicalPath: '/bitcoin/algorithms/transaction',
    label: 'Transaction Serialization 3D Lab',
  },
  'transaction-lab': {
    title: 'Bitcoin SegWit Transaction Serialization 3D Lab | NETPROTOCOL EXPLORER',
    description:
      'Assemble and serialize SegWit Bitcoin transactions byte by byte, inspecting witness data, virtual bytes, and RBF flags.',
    canonicalPath: '/bitcoin/algorithms/transaction',
    label: 'Transaction Serialization 3D Lab',
  },
  mining: {
    title: 'Bitcoin Proof-of-Work Mining & Nonce 3D Lab | NETPROTOCOL EXPLORER',
    description:
      'Simulate 80-byte block header double-SHA256 hashing, difficulty target comparisons, and Proof-of-Work nonce discovery in 3D.',
    canonicalPath: '/bitcoin/algorithms/mining',
    label: 'Mining & PoW 3D Lab',
  },
  'mining-lab': {
    title: 'Bitcoin Proof-of-Work Mining & Nonce 3D Lab | NETPROTOCOL EXPLORER',
    description:
      'Simulate 80-byte block header double-SHA256 hashing, difficulty target comparisons, and Proof-of-Work nonce discovery in 3D.',
    canonicalPath: '/bitcoin/algorithms/mining',
    label: 'Mining & PoW 3D Lab',
  },
  blockchain: {
    title: 'Blockchain Hash Pointers & Tamper Detection 3D Lab | NETPROTOCOL EXPLORER',
    description:
      'Test cryptographic prev-hash block linking and observe how mutating historical block data invalidates downstream blocks.',
    canonicalPath: '/bitcoin/algorithms/blockchain',
    label: 'Blockchain Links 3D Lab',
  },
};

const PRIVATE_NOINDEX_ROUTES = [
  {
    prefix: '/login',
    title: `Sign In | ${SITE_NAME}`,
    description: 'Sign in to your NETPROTOCOL EXPLORER PRO learning workspace.',
    canonicalPath: '/login',
  },
  {
    prefix: '/register',
    title: `Create Account | ${SITE_NAME}`,
    description: 'Register an account on NETPROTOCOL EXPLORER PRO to track exams and labs.',
    canonicalPath: '/register',
  },
  {
    prefix: '/forgot-password',
    title: `Forgot Password | ${SITE_NAME}`,
    description: 'Request a password reset link for NETPROTOCOL EXPLORER PRO.',
    canonicalPath: '/forgot-password',
  },
  {
    prefix: '/reset-password',
    title: `Reset Password | ${SITE_NAME}`,
    description: 'Reset your NETPROTOCOL EXPLORER PRO password.',
    canonicalPath: '/reset-password',
  },
  {
    prefix: '/verify-email',
    title: `Verify Email OTP | ${SITE_NAME}`,
    description: 'Complete email OTP verification for your NETPROTOCOL EXPLORER PRO account.',
    canonicalPath: '/verify-email',
  },
  {
    prefix: '/resend-verification',
    title: `Resend Verification | ${SITE_NAME}`,
    description: 'Resend an email verification code for NETPROTOCOL EXPLORER PRO.',
    canonicalPath: '/resend-verification',
  },
  {
    prefix: '/2fa-verify',
    title: `Two-Factor Verification | ${SITE_NAME}`,
    description: 'Verify two-factor authentication to continue signing in.',
    canonicalPath: '/2fa-verify',
  },
  {
    prefix: '/account-recovery',
    title: `Account Recovery | ${SITE_NAME}`,
    description: 'Recover access to your NETPROTOCOL EXPLORER PRO account.',
    canonicalPath: '/account-recovery',
  },
  {
    prefix: '/auth/callback',
    title: `Google Sign-In | ${SITE_NAME}`,
    description: 'Completing Google OAuth authentication.',
    canonicalPath: '/auth/callback',
  },
  {
    prefix: '/dashboard',
    title: `Learning Dashboard | ${SITE_NAME}`,
    description: 'Personal learning dashboard for NETPROTOCOL EXPLORER PRO.',
    canonicalPath: '/dashboard',
  },
  {
    prefix: '/api-playground',
    title: `API Playground | ${SITE_NAME}`,
    description: 'Authenticated HTTP request sandbox and header tester.',
    canonicalPath: '/api-playground',
  },
  {
    prefix: '/exams',
    title: `Exam & Interview Practice | ${SITE_NAME}`,
    description: 'Scenario-based networking and cybersecurity exam tracks.',
    canonicalPath: '/exams',
  },
  {
    prefix: '/bookmarks',
    title: `Bookmarks & Saved Notes | ${SITE_NAME}`,
    description: 'Saved protocols, Bitcoin lessons, and personal study notes.',
    canonicalPath: '/bookmarks',
  },
  {
    prefix: '/settings',
    title: `Settings | ${SITE_NAME}`,
    description: 'Workspace appearance and notification settings.',
    canonicalPath: '/settings',
  },
  {
    prefix: '/profile',
    title: `Profile Settings | ${SITE_NAME}`,
    description: 'Manage profile details and avatar settings.',
    canonicalPath: '/profile',
  },
  {
    prefix: '/account',
    title: `Account Settings | ${SITE_NAME}`,
    description: 'Manage account profile settings.',
    canonicalPath: '/account',
  },
  {
    prefix: '/security-settings',
    title: `Security & Identity Settings | ${SITE_NAME}`,
    description: 'Manage 2FA, password security, and account recovery.',
    canonicalPath: '/security-settings',
  },
  {
    prefix: '/sessions',
    title: `Active Sessions & Devices | ${SITE_NAME}`,
    description: 'Review and revoke active authentication sessions.',
    canonicalPath: '/sessions',
  },
  {
    prefix: '/admin',
    title: `Admin Identity Console | ${SITE_NAME}`,
    description: 'Administrative console.',
    canonicalPath: '/admin',
  },
  {
    prefix: ADMIN_BASE,
    title: `Control Center | ${SITE_NAME}`,
    description: 'Administrative control center.',
    canonicalPath: ADMIN_BASE,
  },
  {
    prefix: '/unauthorized',
    title: `Access Forbidden (403) | ${SITE_NAME}`,
    description: 'You do not have permission to view this resource.',
    canonicalPath: '/unauthorized',
  },
  {
    prefix: '/403',
    title: `Access Forbidden (403) | ${SITE_NAME}`,
    description: 'You do not have permission to view this resource.',
    canonicalPath: '/403',
  },
  {
    prefix: '/404',
    title: `Page Not Found (404) | ${SITE_NAME}`,
    description: 'The requested page could not be found on NETPROTOCOL EXPLORER.',
    canonicalPath: '/404',
  },
];

const STATIC_PUBLIC_SEO = {
  '/': {
    title: `${SITE_NAME} | Learn Internet Protocols, Networking & Cybersecurity`,
    description:
      'Interactive platform for learning 39+ internet protocols, running 2D/3D network simulations, inspecting packets byte-by-byte, practicing cybersecurity defense, and exploring Bitcoin cryptography.',
    canonicalPath: '/',
    robots: 'index, follow',
    ogType: 'website',
    breadcrumbs: [{ label: 'Home', to: '/' }],
  },
  '/protocols': {
    title: `Internet & Network Protocol Explorer | ${SITE_NAME}`,
    description:
      'Browse and filter core internet and security protocols by OSI layer, TCP/IP stack, port number, RFC specification, packet headers, and threat mitigations.',
    canonicalPath: '/protocols',
    robots: 'index, follow',
    ogType: 'website',
    breadcrumbs: [
      { label: 'Home', to: '/' },
      { label: 'Protocols', to: '/protocols' },
    ],
  },
  '/protocol-explorer': {
    title: `Internet & Network Protocol Explorer | ${SITE_NAME}`,
    description:
      'Browse and filter core internet and security protocols by OSI layer, TCP/IP stack, port number, RFC specification, packet headers, and threat mitigations.',
    canonicalPath: '/protocols',
    robots: 'index, follow',
    ogType: 'website',
    breadcrumbs: [
      { label: 'Home', to: '/' },
      { label: 'Protocols', to: '/protocols' },
    ],
  },
  '/simulators/protocols': {
    title: `2D & 3D Network Protocol Simulators | ${SITE_NAME}`,
    description:
      'Interactive 2D and 3D packet-level simulations for TCP 3-way handshake, TLS 1.3, DNS resolution, DHCP, HTTP/2, BGP, ARP, and MITM security flows.',
    canonicalPath: '/simulators/protocols',
    robots: 'index, follow',
    ogType: 'website',
    breadcrumbs: [
      { label: 'Home', to: '/' },
      { label: 'Protocol Simulators', to: '/simulators/protocols' },
    ],
  },
  '/protocol-simulators': {
    title: `2D & 3D Network Protocol Simulators | ${SITE_NAME}`,
    description:
      'Interactive 2D and 3D packet-level simulations for TCP 3-way handshake, TLS 1.3, DNS resolution, DHCP, HTTP/2, BGP, ARP, and MITM security flows.',
    canonicalPath: '/simulators/protocols',
    robots: 'index, follow',
    ogType: 'website',
    breadcrumbs: [
      { label: 'Home', to: '/' },
      { label: 'Protocol Simulators', to: '/simulators/protocols' },
    ],
  },
  '/simulators/topology': {
    title: `Interactive Network Topology Simulator | ${SITE_NAME}`,
    description:
      'Design LAN/WAN topologies with routers, switches, firewalls, and servers, then simulate shortest-path packet routing, subnet checks, and port filtering.',
    canonicalPath: '/simulators/topology',
    robots: 'index, follow',
    ogType: 'website',
    breadcrumbs: [
      { label: 'Home', to: '/' },
      { label: 'Topology Simulator', to: '/simulators/topology' },
    ],
  },
  '/topology-simulator': {
    title: `Interactive Network Topology Simulator | ${SITE_NAME}`,
    description:
      'Design LAN/WAN topologies with routers, switches, firewalls, and servers, then simulate shortest-path packet routing, subnet checks, and port filtering.',
    canonicalPath: '/simulators/topology',
    robots: 'index, follow',
    ogType: 'website',
    breadcrumbs: [
      { label: 'Home', to: '/' },
      { label: 'Topology Simulator', to: '/simulators/topology' },
    ],
  },
  '/packet-inspector': {
    title: `Packet Inspector & Header Byte Analyzer | ${SITE_NAME}`,
    description:
      'Dissect Ethernet II, IPv4/IPv6, TCP flags, UDP, DNS, and HTTP frames byte-by-byte with synchronized hexadecimal and ASCII offset highlighting.',
    canonicalPath: '/packet-inspector',
    robots: 'index, follow',
    ogType: 'website',
    breadcrumbs: [
      { label: 'Home', to: '/' },
      { label: 'Packet Inspector', to: '/packet-inspector' },
    ],
  },
  '/languages': {
    title: `Programming Languages for Networking & Backend | ${SITE_NAME}`,
    description:
      'Compare 30 programming languages by socket APIs, concurrency models, backend frameworks, syntax patterns, and network engineering strengths.',
    canonicalPath: '/languages',
    robots: 'index, follow',
    ogType: 'website',
    breadcrumbs: [
      { label: 'Home', to: '/' },
      { label: 'Languages', to: '/languages' },
    ],
  },
  '/technologies': {
    title: `API Architectures Explorer (REST, GraphQL, gRPC) | ${SITE_NAME}`,
    description:
      'Compare 10 API architectures including REST, GraphQL, gRPC, WebSockets, Webhooks, SOAP, JSON-RPC, XML-RPC, OpenAPI, and Server-Sent Events.',
    canonicalPath: '/technologies',
    robots: 'index, follow',
    ogType: 'website',
    breadcrumbs: [
      { label: 'Home', to: '/' },
      { label: 'API Explorer', to: '/technologies' },
    ],
  },
  '/api-explorer': {
    title: `API Architectures Explorer (REST, GraphQL, gRPC) | ${SITE_NAME}`,
    description:
      'Compare 10 API architectures including REST, GraphQL, gRPC, WebSockets, Webhooks, SOAP, JSON-RPC, XML-RPC, OpenAPI, and Server-Sent Events.',
    canonicalPath: '/technologies',
    robots: 'index, follow',
    ogType: 'website',
    breadcrumbs: [
      { label: 'Home', to: '/' },
      { label: 'API Explorer', to: '/technologies' },
    ],
  },
  '/web-dev-lab': {
    title: `Full-Stack Web Development Lab (React & PHP 8) | ${SITE_NAME}`,
    description:
      'Explore end-to-end modern web development modules covering React 19 UI architecture, Fetch API requests, PHP 8 REST endpoints, PDO, and MySQL design.',
    canonicalPath: '/web-dev-lab',
    robots: 'index, follow',
    ogType: 'website',
    breadcrumbs: [
      { label: 'Home', to: '/' },
      { label: 'Web Dev Lab', to: '/web-dev-lab' },
    ],
  },
  '/tools': {
    title: `20 Networking & Security Utilities (CIDR, Subnet, DNS) | ${SITE_NAME}`,
    description:
      'Use 20 interactive networking and security tools including CIDR/VLSM subnet calculators, Base64/JWT decoders, hash generators, regex testers, and CLI guides.',
    canonicalPath: '/tools',
    robots: 'index, follow',
    ogType: 'website',
    breadcrumbs: [
      { label: 'Home', to: '/' },
      { label: 'Network Tools', to: '/tools' },
    ],
  },
  '/projects': {
    title: `Hands-On Networking & Protocol Projects | ${SITE_NAME}`,
    description:
      'Build real-world network engineering projects covering socket framing, HTTP servers, DNS parsers, TLS security auditing, and packet telemetry.',
    canonicalPath: '/projects',
    robots: 'index, follow',
    ogType: 'website',
    breadcrumbs: [
      { label: 'Home', to: '/' },
      { label: 'Guided Projects', to: '/projects' },
    ],
  },
  '/netpro-ai': {
    title: `NETPRO AI Networking & Security Study Assistant | ${SITE_NAME}`,
    description:
      'Ask technical questions about TCP/IP, DNS, TLS, cybersecurity, and programming with NETPRO AI grounded in NETPROTOCOL EXPLORER knowledge data.',
    canonicalPath: '/netpro-ai',
    robots: 'index, follow',
    ogType: 'website',
    breadcrumbs: [
      { label: 'Home', to: '/' },
      { label: 'NETPRO AI', to: '/netpro-ai' },
    ],
  },
  '/bitcoin': {
    title: `Bitcoin Learning Center — Cryptography & 3D Labs | ${SITE_NAME}`,
    description:
      'Master Bitcoin fundamentals across 18 interactive lessons and 3D algorithm labs covering SHA-256, Merkle trees, BIP 340 Schnorr signatures, UTXOs, and Proof of Work.',
    canonicalPath: '/bitcoin',
    robots: 'index, follow',
    ogType: 'website',
    breadcrumbs: [
      { label: 'Home', to: '/' },
      { label: 'Bitcoin Explorer', to: '/bitcoin' },
    ],
  },
  '/bitcoin/lessons': {
    title: `Bitcoin Learning Center — Cryptography & 3D Labs | ${SITE_NAME}`,
    description:
      'Master Bitcoin fundamentals across 18 interactive lessons and 3D algorithm labs covering SHA-256, Merkle trees, BIP 340 Schnorr signatures, UTXOs, and Proof of Work.',
    canonicalPath: '/bitcoin',
    robots: 'index, follow',
    ogType: 'website',
    breadcrumbs: [
      { label: 'Home', to: '/' },
      { label: 'Bitcoin Explorer', to: '/bitcoin' },
    ],
  },
  '/bitcoin/algorithms': {
    title: `3D Bitcoin Algorithm Laboratory | ${SITE_NAME}`,
    description:
      'Interactive 3D visualizations for SHA-256 hashing, Merkle trees, BIP 340 Schnorr signatures, UTXO coin selection, SegWit transactions, PoW mining, and blockchain links.',
    canonicalPath: '/bitcoin/algorithms/sha256',
    robots: 'index, follow',
    ogType: 'website',
    breadcrumbs: [
      { label: 'Home', to: '/' },
      { label: 'Bitcoin Explorer', to: '/bitcoin' },
      { label: '3D Algorithm Lab', to: '/bitcoin/algorithms/sha256' },
    ],
  },
  '/bitcoin/simulator': {
    title: `Bitcoin P2P Network & Payment Simulator | ${SITE_NAME}`,
    description:
      'Simulate Bitcoin peer-to-peer wallet broadcast, node validation, mempool relay, Stratum V2 mining jobs, and confirmed UTXO settlement in 3D.',
    canonicalPath: '/bitcoin/simulator',
    robots: 'index, follow',
    ogType: 'website',
    breadcrumbs: [
      { label: 'Home', to: '/' },
      { label: 'Bitcoin Explorer', to: '/bitcoin' },
      { label: 'P2P Network Simulator', to: '/bitcoin/simulator' },
    ],
  },
  '/bitcoin/mempool': {
    title: `Bitcoin Mempool, RBF & CPFP Fee Market Lab | ${SITE_NAME}`,
    description:
      'Experiment with mempool fee rate ordering, BIP 125 Replace-by-Fee (RBF), and Child-Pays-for-Parent (CPFP) transaction acceleration.',
    canonicalPath: '/bitcoin/mempool',
    robots: 'index, follow',
    ogType: 'website',
    breadcrumbs: [
      { label: 'Home', to: '/' },
      { label: 'Bitcoin Explorer', to: '/bitcoin' },
      { label: 'Mempool & Fees Lab', to: '/bitcoin/mempool' },
    ],
  },
  '/bitcoin/final-lab': {
    title: `Bitcoin End-to-End Payment Capstone Lab | ${SITE_NAME}`,
    description:
      'Run a complete educational Bitcoin payment lifecycle from keypair generation and SegWit signing to mempool prioritization and Proof-of-Work confirmation.',
    canonicalPath: '/bitcoin/final-lab',
    robots: 'index, follow',
    ogType: 'website',
    breadcrumbs: [
      { label: 'Home', to: '/' },
      { label: 'Bitcoin Explorer', to: '/bitcoin' },
      { label: 'Final Payment Lab', to: '/bitcoin/final-lab' },
    ],
  },
  '/cookie-policy': {
    title: `Cookie & Privacy Policy | ${SITE_NAME}`,
    description:
      'Review strictly necessary session cookies, optional analytics and functional preferences, and consent withdrawal controls for NETPROTOCOL EXPLORER.',
    canonicalPath: '/cookie-policy',
    robots: 'index, follow',
    ogType: 'website',
    breadcrumbs: [
      { label: 'Home', to: '/' },
      { label: 'Cookie Policy', to: '/cookie-policy' },
    ],
  },
};

export function resolveRouteSeo(pathname = '/') {
  const cleanPath = normalizePathname(pathname);

  if (STATIC_PUBLIC_SEO[cleanPath]) {
    return STATIC_PUBLIC_SEO[cleanPath];
  }

  if (cleanPath.startsWith('/protocols/')) {
    const slug = cleanPath.slice('/protocols/'.length);
    const label = slug.toUpperCase();
    return {
      title: `${label} Protocol Guide — Architecture, Ports & Security | ${SITE_NAME}`,
      description: `Technical breakdown of the ${label} network protocol including OSI/TCP-IP layer, packet header layout, step-by-step message flow, and security posture.`,
      canonicalPath: cleanPath,
      robots: 'index, follow',
      ogType: 'article',
      breadcrumbs: [
        { label: 'Home', to: '/' },
        { label: 'Protocols', to: '/protocols' },
        { label, to: cleanPath },
      ],
    };
  }

  if (cleanPath.startsWith('/bitcoin/lessons/')) {
    const lessonId = cleanPath.slice('/bitcoin/lessons/'.length);
    return {
      title: `Bitcoin Lesson ${lessonId} — Cryptography & Consensus | ${SITE_NAME}`,
      description: `Interactive Bitcoin Lesson ${lessonId} covering protocol mechanics, cryptographic verification, and hands-on study steps.`,
      canonicalPath: cleanPath,
      robots: 'index, follow',
      ogType: 'article',
      breadcrumbs: [
        { label: 'Home', to: '/' },
        { label: 'Bitcoin Explorer', to: '/bitcoin' },
        { label: `Lesson ${lessonId}`, to: cleanPath },
      ],
    };
  }

  if (cleanPath.startsWith('/bitcoin/algorithms/')) {
    const slug = cleanPath.slice('/bitcoin/algorithms/'.length);
    const algo = BITCOIN_ALGO_SEO[slug];
    if (algo) {
      return {
        title: algo.title,
        description: algo.description,
        canonicalPath: algo.canonicalPath,
        robots: 'index, follow',
        ogType: 'website',
        breadcrumbs: [
          { label: 'Home', to: '/' },
          { label: 'Bitcoin Explorer', to: '/bitcoin' },
          { label: algo.label, to: algo.canonicalPath },
        ],
      };
    }
  }

  const tail = cleanPath.split('/').pop();
  if (cleanPath.startsWith('/bitcoin/') && BITCOIN_ALGO_SEO[tail]) {
    const algo = BITCOIN_ALGO_SEO[tail];
    return {
      title: algo.title,
      description: algo.description,
      canonicalPath: algo.canonicalPath,
      robots: 'index, follow',
      ogType: 'website',
      breadcrumbs: [
        { label: 'Home', to: '/' },
        { label: 'Bitcoin Explorer', to: '/bitcoin' },
        { label: algo.label, to: algo.canonicalPath },
      ],
    };
  }

  for (const item of PRIVATE_NOINDEX_ROUTES) {
    if (cleanPath === item.prefix || cleanPath.startsWith(`${item.prefix}/`)) {
      return {
        title: item.title,
        description: item.description,
        canonicalPath: item.canonicalPath,
        robots: 'noindex, nofollow',
        ogType: 'website',
        breadcrumbs: [],
      };
    }
  }

  return {
    title: `Page Not Found (404) | ${SITE_NAME}`,
    description: 'The requested page does not exist on NETPROTOCOL EXPLORER.',
    canonicalPath: cleanPath,
    robots: 'noindex, nofollow',
    ogType: 'website',
    breadcrumbs: [],
  };
}

function upsertMeta(selector, attrs, content) {
  if (typeof document === 'undefined' || !document.head) return;
  let el = document.head.querySelector(selector);
  if (!el) {
    el = document.createElement('meta');
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
    el.setAttribute('data-np-seo', 'managed');
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertLink(rel, href) {
  if (typeof document === 'undefined' || !document.head) return;
  let el = document.head.querySelector(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    el.setAttribute('data-np-seo', 'managed');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

function replaceJsonLdSchemas(schemas = []) {
  if (typeof document === 'undefined' || !document.head) return;
  document.head
    .querySelectorAll('script[type="application/ld+json"][data-np-seo-schema="true"]')
    .forEach((node) => node.remove());

  const valid = schemas.filter(Boolean);
  for (const schema of valid) {
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.setAttribute('data-np-seo-schema', 'true');
    script.textContent = JSON.stringify(schema);
    document.head.appendChild(script);
  }
}

export function applyDocumentSeo({
  title,
  description,
  canonicalPath,
  robots = 'index, follow',
  ogType = 'website',
  ogImage = DEFAULT_OG_IMAGE_PATH,
  ogImageAlt = DEFAULT_OG_IMAGE_ALT,
  schemas = [],
  breadcrumbs = [],
}) {
  if (typeof document === 'undefined') return;

  const fullTitle = title || `${SITE_NAME} | Learn Networking & Cybersecurity`;
  const finalDescription =
    description ||
    'Interactive platform for learning network protocols, cybersecurity labs, API testing, topology simulators, and distributed architecture.';
  const canonicalUrl = buildAbsoluteUrl(canonicalPath || '/');
  const imageUrl = buildMediaUrl(ogImage || DEFAULT_OG_IMAGE_PATH);

  document.title = fullTitle;

  upsertMeta('meta[name="description"]', { name: 'description' }, finalDescription);
  upsertMeta('meta[name="robots"]', { name: 'robots' }, robots);
  upsertLink('canonical', canonicalUrl);

  upsertMeta('meta[property="og:type"]', { property: 'og:type' }, ogType);
  upsertMeta('meta[property="og:site_name"]', { property: 'og:site_name' }, SITE_NAME);
  upsertMeta('meta[property="og:title"]', { property: 'og:title' }, fullTitle);
  upsertMeta('meta[property="og:description"]', { property: 'og:description' }, finalDescription);
  upsertMeta('meta[property="og:url"]', { property: 'og:url' }, canonicalUrl);
  upsertMeta('meta[property="og:image"]', { property: 'og:image' }, imageUrl);
  upsertMeta('meta[property="og:image:alt"]', { property: 'og:image:alt' }, ogImageAlt);

  upsertMeta('meta[name="twitter:card"]', { name: 'twitter:card' }, 'summary_large_image');
  upsertMeta('meta[name="twitter:title"]', { name: 'twitter:title' }, fullTitle);
  upsertMeta('meta[name="twitter:description"]', { name: 'twitter:description' }, finalDescription);
  upsertMeta('meta[name="twitter:image"]', { name: 'twitter:image' }, imageUrl);
  upsertMeta('meta[name="twitter:image:alt"]', { name: 'twitter:image:alt' }, ogImageAlt);

  const gscCode = (import.meta.env.VITE_GSC_VERIFICATION || '').trim();
  if (gscCode) {
    upsertMeta('meta[name="google-site-verification"]', { name: 'google-site-verification' }, gscCode);
  }

  const allSchemas = [...schemas];
  if (robots.startsWith('index') && breadcrumbs.length > 0) {
    const bcSchema = buildBreadcrumbSchema(breadcrumbs);
    if (bcSchema) allSchemas.push(bcSchema);
  }
  if (robots.startsWith('index') && allSchemas.every((s) => s?.['@type'] !== 'WebPage')) {
    allSchemas.push(buildWebPageSchema({ title: fullTitle, description: finalDescription, canonicalPath }));
  }

  replaceJsonLdSchemas(allSchemas);
}
