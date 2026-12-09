import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  HelpCircle,
  Lock,
  Network,
  ShieldAlert,
  Unlock,
} from 'lucide-react';
import { platformApi, protocolsApi } from '../services/platformApi';
import { useToast } from '../context/hooks';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import Badge from '../components/ui/Badge';
import CodeBlock from '../components/ui/CodeBlock';
import { SkeletonProtocolDetail } from '../components/ui/Skeleton';
import SeoHead from '../components/seo/SeoHead';
import Breadcrumbs from '../components/seo/Breadcrumbs';
import { SITE_NAME, buildArticleSchema } from '../config/seoCatalog';

const TABS = [
  { id: 'overview', label: 'Overview & Mechanism' },
  { id: 'packet', label: 'Packet & Header Fields' },
  { id: 'flow', label: 'Step-by-Step & Diagram' },
  { id: 'security', label: 'Security & Applications' },
  { id: 'practice', label: 'Examples & Interview Q&A' },
];

export default function ProtocolDetailPage() {
  const { slug } = useParams();
  const toast = useToast();

  const [protocol, setProtocol] = useState(null);
  const [loading, setLoading] = useState(true);
  const [savingStatus, setSavingStatus] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');

  useDocumentTitle(protocol?.name ? `${protocol.name} Protocol` : 'Protocol Explorer');

  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(() => {
        if (active) setLoading(true);
        return protocolsApi.get(slug);
      })
      .then((res) => {
        if (active) {
          setProtocol(res.data?.protocol || null);
          setActiveTab('overview');
        }
      })
      .catch((err) => {
        if (active) toast.error(err.message || 'Protocol not found.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug, toast]);

  const handleBookmark = async () => {
    if (!protocol) return;
    try {
      const res = await protocolsApi.toggleBookmark(protocol.id);
      const bookmarked = Boolean(res.data?.bookmarked);
      setProtocol((prev) => ({ ...prev, is_bookmarked: bookmarked }));
      toast.success(bookmarked ? 'Protocol bookmarked.' : 'Bookmark removed.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleLearningStatus = async (status) => {
    if (!protocol) return;
    setSavingStatus(true);
    try {
      const res = await platformApi.updateLearningProgress({
        protocol_id: protocol.id,
        status,
        study_minutes: 15,
      });
      setProtocol((prev) => ({
        ...prev,
        learning_progress: {
          ...(prev.learning_progress || {}),
          status: res.data.status,
          progress_percent: res.data.progress_percent,
        },
      }));
      toast.success(`Marked as ${status.replace('_', ' ')}.`);
    } catch (err) {
      toast.error(err.message || 'Unable to save learning progress.');
    } finally {
      setSavingStatus(false);
    }
  };

  if (loading) return <SkeletonProtocolDetail />;

  if (!protocol) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
        <SeoHead
          title={`Protocol Not Found | ${SITE_NAME}`}
          description="The requested network protocol specification could not be found."
          robots="noindex, nofollow"
        />
        <p className="text-base font-semibold">Protocol not found</p>
        <Link to="/protocols" className="mt-3 inline-block text-sm text-sky-600 hover:underline dark:text-sky-400">
          &larr; Return to Protocols
        </Link>
      </div>
    );
  }

  const currentStatus = protocol.learning_progress?.status || 'not_started';
  const steps = protocol.step_by_step_flow?.length ? protocol.step_by_step_flow : protocol.diagram_steps || [];
  const canonicalProtocolPath = `/protocols/${protocol.slug || slug}`;
  const detailTitle = `${protocol.name}${protocol.acronym && protocol.acronym !== protocol.name ? ` (${protocol.acronym})` : ''} Protocol Guide | ${SITE_NAME}`;
  const detailDescription =
    protocol.summary ||
    `Inspect ${protocol.name} architecture, OSI/TCP-IP layer, header fields, packet flow, and security posture.`;
  const detailBreadcrumbs = [
    { label: 'Home', to: '/' },
    { label: 'Protocols', to: '/protocols' },
    { label: protocol.name, to: canonicalProtocolPath },
  ];

  return (
    <div className="space-y-6">
      <SeoHead
        title={detailTitle}
        description={detailDescription}
        canonicalPath={canonicalProtocolPath}
        ogType="article"
        breadcrumbs={detailBreadcrumbs}
        schemas={[
          buildArticleSchema({
            headline: detailTitle,
            description: detailDescription,
            canonicalPath: canonicalProtocolPath,
            section: protocol.category_name || 'Network Protocols',
            dateModified: protocol.updated_at || null,
          }),
        ]}
      />
      <Breadcrumbs items={detailBreadcrumbs} />
      <Link
        to="/protocols"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Protocols
      </Link>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="sky">{protocol.category_name}</Badge>
              <Badge tone="indigo">OSI: {protocol.osi_layer}</Badge>
              <Badge tone="neutral">TCP/IP: {protocol.tcp_ip_layer}</Badge>
              {protocol.is_secure ? (
                <Badge tone="emerald">
                  <Lock className="h-3 w-3" /> Encrypted / Secure
                </Badge>
              ) : (
                <Badge tone="amber">
                  <Unlock className="h-3 w-3" /> Core / Plaintext
                </Badge>
              )}
            </div>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {protocol.name}
            </h1>
            {protocol.full_form && (
              <p className="text-xs font-medium text-sky-600 dark:text-sky-400">
                Full Form: {protocol.full_form}
              </p>
            )}
            <p className="mt-2 max-w-3xl text-sm text-slate-600 dark:text-slate-300">{protocol.summary}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleBookmark}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                protocol.is_bookmarked
                  ? 'border-amber-400/50 bg-amber-500/10 text-amber-500'
                  : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <Bookmark className={`h-4 w-4 ${protocol.is_bookmarked ? 'fill-current' : ''}`} />
              {protocol.is_bookmarked ? 'Bookmarked' : 'Bookmark'}
            </button>

            <button
              type="button"
              disabled={savingStatus}
              onClick={() => handleLearningStatus(currentStatus === 'completed' ? 'in_progress' : 'completed')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                currentStatus === 'completed'
                  ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                  : 'bg-sky-600 text-white hover:bg-sky-500'
              }`}
            >
              <CheckCircle2 className="h-4 w-4" />
              {currentStatus === 'completed' ? 'Completed' : 'Mark Completed'}
            </button>
          </div>
        </div>

        <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-slate-100 pt-4 text-xs sm:grid-cols-4 dark:border-slate-800">
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Default Port</dt>
            <dd className="mt-0.5 font-semibold text-slate-900 dark:text-slate-100">{protocol.default_port || 'N/A'}</dd>
          </div>
          <div>
            <dt className="text-slate-500 dark:text-slate-400">TCP / UDP Usage</dt>
            <dd className="mt-0.5 font-semibold text-slate-900 dark:text-slate-100">
              {protocol.tcp_udp_usage || protocol.transport_protocol || 'N/A'}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Specification</dt>
            <dd className="mt-0.5 font-semibold text-slate-900 dark:text-slate-100">{protocol.rfc_number || 'Standard'}</dd>
          </div>
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Difficulty</dt>
            <dd className="mt-0.5 font-semibold text-slate-900 dark:text-slate-100">{protocol.difficulty}</dd>
          </div>
        </dl>
      </div>

      {/* Tab Navigation */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2 dark:border-slate-800">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              activeTab === tab.id
                ? 'bg-sky-600 text-white'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'overview' && (
        <div className="grid gap-4 md:grid-cols-2">
          <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-sky-600 dark:text-sky-400">
              Description & Purpose
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {protocol.purpose || protocol.overview}
            </p>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-sky-600 dark:text-sky-400">
              Working Mechanism
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {protocol.how_it_works}
            </p>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              Advantages
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {protocol.advantages || 'Standardized interoperability across heterogeneous systems.'}
            </p>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              Disadvantages & Tradeoffs
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {protocol.limitations || 'Requires proper tuning and security configuration.'}
            </p>
          </section>
        </div>
      )}

      {activeTab === 'packet' && (
        <div className="space-y-4">
          <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-sky-600 dark:text-sky-400">
              Packet / Frame Structure
            </h2>
            <p className="mt-2 font-mono text-xs leading-relaxed text-slate-800 dark:text-slate-200 sm:text-sm">
              {protocol.packet_structure || 'Layered protocol header + payload.'}
            </p>
          </section>

          {protocol.header_fields?.length > 0 && (
            <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <div className="border-b border-slate-200 px-5 py-3 dark:border-slate-800">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Key Header Fields</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-left text-sm dark:divide-slate-800">
                  <thead className="bg-slate-50 dark:bg-slate-950/60">
                    <tr>
                      <th className="px-4 py-2.5 text-xs font-semibold uppercase text-slate-500">Field</th>
                      <th className="px-4 py-2.5 text-xs font-semibold uppercase text-slate-500">Size / Format</th>
                      <th className="px-4 py-2.5 text-xs font-semibold uppercase text-slate-500">Purpose</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {protocol.header_fields.map((hf, idx) => (
                      <tr key={idx}>
                        <td className="px-4 py-2.5 font-mono text-xs font-semibold text-sky-600 dark:text-sky-400">
                          {hf.name}
                        </td>
                        <td className="px-4 py-2.5 text-xs text-slate-600 dark:text-slate-400">{hf.bits}</td>
                        <td className="px-4 py-2.5 text-xs text-slate-700 dark:text-slate-300">{hf.desc}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      )}

      {activeTab === 'flow' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Step-by-Step Execution Flow</h2>
            <ol className="mt-4 space-y-3">
              {steps.map((step, idx) => (
                <li key={idx} className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-sky-600 text-xs font-bold text-white">
                    {idx + 1}
                  </span>
                  <p className="pt-0.5 text-sm text-slate-700 dark:text-slate-300">{step}</p>
                </li>
              ))}
            </ol>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Visual Protocol Sequence Diagram</h2>
            <div className="mt-4 flex flex-col items-center space-y-2">
              {steps.map((step, idx) => (
                <div key={idx} className="flex w-full flex-col items-center">
                  <div className="w-full rounded-lg border border-sky-500/30 bg-sky-500/10 px-4 py-2.5 text-center text-xs font-medium text-slate-800 dark:text-slate-200">
                    {step}
                  </div>
                  {idx < steps.length - 1 && <ArrowDown className="my-1 h-4 w-4 text-sky-500" />}
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {activeTab === 'security' && (
        <div className="grid gap-4 md:grid-cols-2">
          <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-sky-600 dark:text-sky-400">
              Real-World Applications
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {protocol.real_world_applications || protocol.use_cases}
            </p>
          </section>

          <section className="rounded-xl border border-rose-500/30 bg-rose-50/50 p-5 dark:bg-rose-950/20">
            <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-rose-600 dark:text-rose-400">
              <ShieldAlert className="h-4 w-4" />
              Security Risks
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {protocol.security_risks || 'Potential eavesdropping or spoofing if deployed without transport security.'}
            </p>
          </section>

          <section className="rounded-xl border border-emerald-500/30 bg-emerald-50/50 p-5 md:col-span-2 dark:bg-emerald-950/20">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              Security Recommendations & Hardening
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {protocol.security_notes}
            </p>
          </section>

          {protocol.related_protocols?.length > 0 && (
            <section className="rounded-xl border border-slate-200 bg-white p-5 md:col-span-2 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                <Network className="h-4 w-4 text-sky-500" />
                Related Protocols
              </h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {protocol.related_protocols.map((rel) => (
                  <Link
                    key={rel.slug}
                    to={`/protocols/${rel.slug}`}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-sky-500 hover:text-sky-600 dark:border-slate-700 dark:text-slate-200 dark:hover:border-sky-500"
                  >
                    <span>{rel.name}</span>
                    <span className="text-slate-400">({rel.osi_layer})</span>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {activeTab === 'practice' && (
        <div className="space-y-6">
          {protocol.examples?.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Practical Code & CLI Examples
              </h2>
              {protocol.examples.map((ex) => (
                <div key={ex.id} className="space-y-2">
                  <CodeBlock title={ex.title} language={ex.language} code={ex.code_snippet} />
                  {ex.explanation && <p className="text-xs text-slate-600 dark:text-slate-400">{ex.explanation}</p>}
                </div>
              ))}
            </section>
          )}

          {protocol.interview_questions?.length > 0 && (
            <section className="space-y-3">
              <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-slate-100">
                <HelpCircle className="h-4 w-4 text-sky-500" />
                Interview Questions & Model Answers
              </h2>
              <div className="space-y-3">
                {protocol.interview_questions.map((iq, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{iq.q}</p>
                    <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">{iq.a}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {protocol.related_exam_questions?.length > 0 && (
            <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Linked Certification Exam Topics
                </h2>
                <Link
                  to="/exams"
                  className="rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-500"
                >
                  Practice in Exam System
                </Link>
              </div>
              <ul className="mt-3 space-y-2 text-xs text-slate-600 dark:text-slate-300">
                {protocol.related_exam_questions.map((eq) => (
                  <li key={eq.id} className="rounded-lg border border-slate-100 p-2.5 dark:border-slate-800">
                    <span className="font-semibold text-sky-600 dark:text-sky-400">[{eq.topic}]</span> {eq.question_text}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
