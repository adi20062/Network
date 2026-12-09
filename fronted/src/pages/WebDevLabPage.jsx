import { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, Play } from 'lucide-react';
import { platformApi, protocolsApi } from '../services/platformApi';
import { useToast } from '../context/hooks';
import Badge from '../components/ui/Badge';
import CodeBlock from '../components/ui/CodeBlock';
import SeoHead from '../components/seo/SeoHead';
import Breadcrumbs from '../components/seo/Breadcrumbs';
import { buildCourseSchema } from '../config/seoCatalog';

const LAB_MODULES = [
  { id: 'A', label: 'A. Architecture Visualizer' },
  { id: 'B', label: 'B. Frontend Explorer' },
  { id: 'C', label: 'C. HTTP & REST Lab' },
  { id: 'D', label: 'D. PHP Backend Lab' },
  { id: 'E', label: 'E. Database Lab' },
  { id: 'F', label: 'F. Live Request Simulator' },
  { id: 'G', label: 'G. Code Connection Explorer' },
  { id: 'H', label: 'H. Debugging Lab' },
  { id: 'I', label: 'I. 6 Guided Projects' },
  { id: 'J', label: 'J. Deployment Visualizer' },
];

const ARCH_STEPS = [
  { actor: '1. Browser', detail: 'User interacts with React JSX UI at http://localhost:5173.' },
  { actor: '2. Frontend Service', detail: 'src/services/api.js fires fetch("/api/protocols", { credentials: "include" }).' },
  { actor: '3. PHP Router & Middleware', detail: 'api/index.php -> bootstrap.php runs CORS, SessionManager, AuthMiddleware, and RoleMiddleware.' },
  { actor: '4. PHP Controller & Service', detail: 'ProtocolController validates query params and delegates to ProtocolService.' },
  { actor: '5. PDO & MySQL', detail: 'Prepared SQL SELECT executes on netprotocol_explorer_pro and returns JSON envelope.' },
];

export default function WebDevLabPage() {
  const toast = useToast();
  const [mod, setMod] = useState('A');
  const [archStep, setArchStep] = useState(0);

  // Live simulator (Module F)
  const [simEndpoint, setSimEndpoint] = useState('/api/health');
  const [simOutput, setSimOutput] = useState(null);
  const [simLoading, setSimLoading] = useState(false);

  // Guided Projects (Module I)
  const [projects, setProjects] = useState([]);

  useEffect(() => {
    platformApi
      .projects()
      .then((res) => setProjects(res.data?.items || []))
      .catch(() => {});
  }, []);

  const runLiveRequest = async () => {
    setSimLoading(true);
    try {
      const res =
        simEndpoint === '/api/health'
          ? await platformApi.health()
          : await protocolsApi.list({ limit: 2, page: 1 });
      setSimOutput(res);
      toast.success('Live PHP + MySQL request succeeded.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSimLoading(false);
    }
  };

  const markProject = async (projectId, status) => {
    try {
      await platformApi.updateProjectProgress(projectId, { status, completed_steps: status === 'completed' ? 4 : 1 });
      setProjects((prev) => prev.map((p) => (p.id === projectId ? { ...p, user_status: status } : p)));
      toast.success('Project progress saved to MySQL.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <SeoHead
        canonicalPath="/web-dev-lab"
        schemas={[
          buildCourseSchema({
            name: 'Full-Stack Web Development Lab (React, PHP 8 & MySQL)',
            description:
              'Hands-on curriculum connecting React JSX, Fetch APIs, PHP 8 REST controllers, PDO, and MySQL architecture.',
            canonicalPath: '/web-dev-lab',
          }),
        ]}
      />
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Web Dev Lab', to: '/web-dev-lab' }]} />
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Full-Stack Web Development Lab (Modules A–J)
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Learn React JSX → Fetch API → PHP 8 REST → PDO → MySQL end-to-end architecture.
          </p>
        </div>
        <Badge tone="sky">10 Interactive Modules</Badge>
      </div>

      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-3 dark:border-slate-800">
        {LAB_MODULES.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setMod(m.id)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              mod === m.id
                ? 'bg-sky-600 text-white'
                : 'border border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      {mod === 'A' && (
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-bold">A. Web Architecture Visualizer</h2>
          <div className="flex flex-wrap items-center gap-2">
            {ARCH_STEPS.map((s, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setArchStep(idx)}
                  className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                    archStep === idx
                      ? 'border-sky-500 bg-sky-600 text-white'
                      : 'border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950'
                  }`}
                >
                  {s.actor}
                </button>
                {idx < ARCH_STEPS.length - 1 && <ArrowRight className="h-4 w-4 text-slate-400" />}
              </div>
            ))}
          </div>
          <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 p-4 text-sm">
            <strong>{ARCH_STEPS[archStep].actor}:</strong> {ARCH_STEPS[archStep].detail}
          </div>
        </div>
      )}

      {mod === 'B' && (
        <div className="grid gap-4 md:grid-cols-2">
          <CodeBlock
            title="HTML5 & Tailwind CSS Semantics"
            language="html"
            code={`<main class="mx-auto max-w-7xl px-4 py-6">\n  <article class="rounded-xl border border-slate-800 p-5">\n    <h1 class="text-2xl font-bold">Protocol Card</h1>\n  </article>\n</main>`}
          />
          <CodeBlock
            title="React 19 JSX State & Fetch Effect"
            language="jsx"
            code={`const [items, setItems] = useState([]);\nuseEffect(() => {\n  protocolsApi.list({ page: 1 }).then((r) => setItems(r.data.items));\n}, []);`}
          />
        </div>
      )}

      {mod === 'C' && (
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-bold">C. HTTP & REST Method Semantics</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
            <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800"><Badge tone="emerald">GET</Badge><p className="mt-1">Read resource (200 OK). Safe &amp; Idempotent.</p></div>
            <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800"><Badge tone="sky">POST</Badge><p className="mt-1">Create resource (201 Created). Non-idempotent.</p></div>
            <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800"><Badge tone="amber">PUT</Badge><p className="mt-1">Replace/Update resource (200 OK). Idempotent.</p></div>
            <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800"><Badge tone="rose">DELETE</Badge><p className="mt-1">Remove resource (200/204). Idempotent.</p></div>
          </div>
        </div>
      )}

      {mod === 'D' && (
        <div className="grid gap-4 md:grid-cols-2">
          <CodeBlock
            title="PHP REST Controller Pattern"
            language="php"
            code={`public static function store(Request $req): void {\n  $errors = Validator::validate($req->body(), ['name' => 'required|min:2']);\n  if (!empty($errors)) Response::error('Validation failed', 422, $errors);\n  // Persist via PDO...\n  Response::created('Created', ['id' => $id]);\n}`}
          />
          <CodeBlock
            title="PHP Session Auth Middleware"
            language="php"
            code={`if (empty($_SESSION['user_id']) || !SessionManager::isSessionValidInDb((int)$_SESSION['user_id'])) {\n  Response::error('Authentication required.', 401);\n}`}
          />
        </div>
      )}

      {mod === 'E' && (
        <div className="grid gap-4 md:grid-cols-2">
          <CodeBlock
            title="Normalized Foreign Keys & Indexes (MySQL)"
            language="sql"
            code={`CREATE TABLE protocol_bookmarks (\n  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,\n  user_id BIGINT UNSIGNED NOT NULL,\n  protocol_id BIGINT UNSIGNED NOT NULL,\n  UNIQUE KEY uk_bm (user_id, protocol_id),\n  CONSTRAINT fk_bm_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE\n);`}
          />
          <CodeBlock
            title="Parameterized PDO JOIN Query"
            language="php"
            code={`$stmt = $pdo->prepare(\n  'SELECT p.name, c.name AS category FROM protocols p\n   INNER JOIN categories c ON c.id = p.category_id\n   WHERE p.slug = :slug LIMIT 1'\n);\n$stmt->execute(['slug' => $slug]);`}
          />
        </div>
      )}

      {mod === 'F' && (
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-bold">F. Live React → Fetch → PHP → MySQL Request Simulator</h2>
          <div className="flex flex-wrap gap-3">
            <select
              value={simEndpoint}
              onChange={(e) => setSimEndpoint(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="/api/health">GET /api/health (Database Connectivity)</option>
              <option value="/api/protocols">GET /api/protocols?limit=2 (MySQL Query)</option>
            </select>
            <button
              type="button"
              disabled={simLoading}
              onClick={runLiveRequest}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500"
            >
              <Play className="h-4 w-4" />
              {simLoading ? 'Executing...' : 'Execute Live Fetch'}
            </button>
          </div>
          {simOutput && (
            <CodeBlock
              title={`Live Response from ${simEndpoint}`}
              language="json"
              code={JSON.stringify(simOutput, null, 2)}
            />
          )}
        </div>
      )}

      {mod === 'G' && (
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 text-xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-bold">G. Code Connection Explorer (File-to-File Trace)</h2>
          <div className="grid gap-3 md:grid-cols-4">
            <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800"><strong>1. React Page</strong><p className="mt-1 font-mono text-sky-500">fronted/src/pages/ProtocolsPage.jsx</p></div>
            <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800"><strong>2. Fetch Service</strong><p className="mt-1 font-mono text-sky-500">fronted/src/services/platformApi.js</p></div>
            <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800"><strong>3. PHP Controller</strong><p className="mt-1 font-mono text-emerald-500">backend/src/Controllers/ProtocolController.php</p></div>
            <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800"><strong>4. MySQL Table</strong><p className="mt-1 font-mono text-amber-500">netprotocol_explorer_pro.protocols</p></div>
          </div>
        </div>
      )}

      {mod === 'H' && (
        <div className="grid gap-4 md:grid-cols-2 text-xs">
          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <Badge tone="rose">HTTP 401 Cookie Missing</Badge>
            <p className="mt-2 font-semibold">Cause: Fetch missing `credentials: "include"` or Vite proxy rewriting origin.</p>
            <p className="mt-1 text-slate-600 dark:text-slate-300">Fix: Set `credentials: &apos;include&apos;` in `api.js` and proxy `/api` through Vite on the same origin.</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <Badge tone="amber">SQLSTATE[HY000] 2002</Badge>
            <p className="mt-2 font-semibold">Cause: MariaDB/MySQL service stopped or wrong `DB_PORT` in `backend/.env`.</p>
            <p className="mt-1 text-slate-600 dark:text-slate-300">Fix: Start MySQL in XAMPP Control Panel and confirm `DB_HOST=127.0.0.1` and `DB_PORT=3306`.</p>
          </div>
        </div>
      )}

      {mod === 'I' && (
        <div className="grid gap-4 md:grid-cols-2">
          {projects.map((p) => (
            <div key={p.id} className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold">{p.title}</h3>
                <Badge tone={p.user_status === 'completed' ? 'emerald' : 'sky'}>
                  {p.user_status || 'not_started'}
                </Badge>
              </div>
              <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">{p.summary}</p>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => markProject(p.id, 'in_progress')}
                  className="rounded border border-slate-200 px-2.5 py-1 text-xs dark:border-slate-700"
                >
                  Start
                </button>
                <button
                  type="button"
                  onClick={() => markProject(p.id, 'completed')}
                  className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white"
                >
                  <CheckCircle2 className="h-3 w-3" /> Complete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {mod === 'J' && (
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 text-xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-bold">J. Production Deployment Pipeline</h2>
          <div className="grid gap-3 md:grid-cols-4">
            <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800"><strong>1. Build React</strong><p className="mt-1">`npm run build` produces static `fronted/dist/` assets served by Nginx/Apache/CDN.</p></div>
            <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800"><strong>2. PHP-FPM / Apache</strong><p className="mt-1">Deploy `api/` + `backend/` with `APP_DEBUG=false` and `SESSION_SECURE=true`.</p></div>
            <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800"><strong>3. Managed MySQL</strong><p className="mt-1">Run `php backend/scripts/migrate.php` using least-privilege DB credentials in `.env`.</p></div>
            <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800"><strong>4. TLS &amp; Headers</strong><p className="mt-1">Terminate HTTPS at reverse proxy with HSTS, strict CORS, and automated ACME certs.</p></div>
          </div>
        </div>
      )}
    </div>
  );
}
