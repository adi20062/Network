import { useEffect, useState } from 'react';
import { platformApi } from '../services/platformApi';
import { useToast } from '../context/hooks';
import SearchInput from '../components/ui/SearchInput';
import Badge from '../components/ui/Badge';
import CodeBlock from '../components/ui/CodeBlock';
import Modal from '../components/ui/Modal';
import { CardSkeleton } from '../components/ui/Skeleton';
import EmptyState from '../components/ui/EmptyState';
import SeoHead from '../components/seo/SeoHead';
import Breadcrumbs from '../components/seo/Breadcrumbs';
import { buildCourseSchema } from '../config/seoCatalog';

export default function TechnologiesPage() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(() => {
        if (active) setLoading(true);
        return platformApi.technologies({ search, limit: 20 });
      })
      .then((res) => {
        if (active) setItems(res.data?.items || []);
      })
      .catch((err) => {
        if (active) toast.error(err.message || 'Unable to load API technologies.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [search, toast]);

  return (
    <div className="space-y-6">
      <SeoHead
        canonicalPath="/technologies"
        schemas={[
          buildCourseSchema({
            name: 'API Architectures Explorer (REST, GraphQL, gRPC, WebSockets)',
            description:
              'Compare 10 modern API architectures, transport protocols, payload formats, and authentication patterns.',
            canonicalPath: '/technologies',
          }),
        ]}
      />
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'API Explorer', to: '/technologies' }]} />
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            API Technology Explorer (10 Architectures)
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            REST, GraphQL, SOAP, gRPC, WebSocket API, Webhooks, JSON-RPC, XML-RPC, OpenAPI, and SSE.
          </p>
        </div>
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search API technologies..."
          className="w-full sm:w-72"
        />
      </div>

      {loading ? (
        <CardSkeleton count={4} />
      ) : items.length === 0 ? (
        <EmptyState title="No API technologies found" />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((tech) => (
            <article
              key={tech.id}
              onClick={() => setSelected(tech)}
              className="flex cursor-pointer flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-sky-500/60 dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">{tech.name}</h2>
                  <Badge tone="sky">{tech.architecture_style}</Badge>
                </div>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{tech.summary}</p>
                <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-500">
                  <Badge tone="neutral">Transport: {tech.transport_layer}</Badge>
                  <Badge tone="indigo">Format: {tech.data_format}</Badge>
                </div>
              </div>
              <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                <span className="truncate text-slate-400">Auth: {tech.auth_methods || 'Token / TLS'}</span>
                <span className="font-semibold text-sky-600 dark:text-sky-400">Inspect Spec &rarr;</span>
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal
        isOpen={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.name || ''}
        subtitle={selected ? `${selected.architecture_style} • ${selected.transport_layer}` : ''}
        maxWidth="max-w-3xl"
      >
        {selected && (
          <div className="space-y-4 text-xs">
            <div className="space-y-2 text-sm text-slate-700 dark:text-slate-300">
              <p><strong>Definition:</strong> {selected.definition || selected.summary}</p>
              {selected.architecture && <p><strong>Architecture:</strong> {selected.architecture}</p>}
              {selected.working_process && <p><strong>Working Process:</strong> {selected.working_process}</p>}
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              {selected.request_example && (
                <CodeBlock title="Request Example" language="text" code={selected.request_example} />
              )}
              {selected.response_example && (
                <CodeBlock title="Response Example" language="text" code={selected.response_example} />
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3">
                <p className="font-bold text-emerald-600 dark:text-emerald-400">Advantages</p>
                <p className="mt-1 text-slate-600 dark:text-slate-300">{selected.advantages}</p>
              </div>
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3">
                <p className="font-bold text-amber-600 dark:text-amber-400">Disadvantages</p>
                <p className="mt-1 text-slate-600 dark:text-slate-300">{selected.disadvantages}</p>
              </div>
            </div>

            <p><strong>Authentication Methods:</strong> {selected.auth_methods}</p>
            <p><strong>Use Cases:</strong> {selected.use_cases}</p>
            {selected.security_considerations && (
              <div className="rounded-lg border border-rose-500/30 bg-rose-500/5 p-3">
                <p className="font-bold text-rose-600 dark:text-rose-400">Security Considerations</p>
                <p className="mt-1 text-slate-700 dark:text-slate-300">{selected.security_considerations}</p>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
