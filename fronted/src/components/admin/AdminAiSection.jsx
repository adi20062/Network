import { useCallback, useEffect, useState } from 'react';
import { Bot, Database, KeyRound, Plus, Save, Trash2 } from 'lucide-react';
import { aiApi } from '../../services/aiApi';
import { useToast } from '../../context/hooks';
import Badge from '../ui/Badge';
import DashboardCard from '../ui/DashboardCard';
import DataTable from '../ui/DataTable';
import { SkeletonDashboard } from '../ui/Skeleton';

export default function AdminAiSection() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [health, setHealth] = useState(null);
  const [form, setForm] = useState({
    enabled: true,
    provider: 'gemini',
    model: 'gemini-2.5-flash',
    base_url: '',
    api_key: '',
    streaming_enabled: true,
    guest_enabled: true,
    guest_daily_limit: 8,
    student_daily_limit: 40,
    premium_daily_limit: 200,
    admin_daily_limit: 500,
    max_input_chars: 4000,
    max_context_messages: 10,
    retention_days: 90,
    timeout_seconds: 30,
    price_input_per_1k: '',
    price_output_per_1k: '',
  });
  const [keyMeta, setKeyMeta] = useState({ has_api_key: false, key_hint: null });

  const [usage, setUsage] = useState(null);
  const [logs, setLogs] = useState([]);
  const [knowledge, setKnowledge] = useState([]);
  const [newDoc, setNewDoc] = useState({ title: '', category: 'Platform Guide', tags: '', content: '' });

  const loadAll = useCallback(async () => {
    try {
      const [setRes, usRes, logRes, kbRes] = await Promise.all([
        aiApi.adminSettings(),
        aiApi.adminUsage().catch(() => ({ data: null })),
        aiApi.adminLogs({ limit: 30 }).catch(() => ({ data: { items: [] } })),
        aiApi.adminKnowledge().catch(() => ({ data: { items: [] } })),
      ]);

      const s = setRes.data?.settings;
      if (s) {
        setForm({
          enabled: Boolean(s.enabled),
          provider: s.provider || 'gemini',
          model: s.model || 'gemini-2.5-flash',
          base_url: s.base_url || '',
          api_key: '',
          streaming_enabled: Boolean(s.streaming_enabled),
          guest_enabled: Boolean(s.guest_enabled),
          guest_daily_limit: s.limits?.guest ?? 8,
          student_daily_limit: s.limits?.student ?? 40,
          premium_daily_limit: s.limits?.premium ?? 200,
          admin_daily_limit: s.limits?.admin ?? 500,
          max_input_chars: s.max_input_chars ?? 4000,
          max_context_messages: s.max_context_messages ?? 10,
          retention_days: s.retention_days ?? 90,
          timeout_seconds: s.timeout_seconds ?? 30,
          price_input_per_1k: s.price_input_per_1k ?? '',
          price_output_per_1k: s.price_output_per_1k ?? '',
        });
        setKeyMeta({ has_api_key: Boolean(s.has_api_key), key_hint: s.key_hint || null });
      }
      setHealth(setRes.data?.health || null);
      if (usRes.data) setUsage(usRes.data);
      setLogs(logRes.data?.items || []);
      setKnowledge(kbRes.data?.items || []);
    } catch (err) {
      toast.error(err.message || 'Unable to load AI governance console.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    let active = true;
    Promise.all([
      aiApi.adminSettings(),
      aiApi.adminUsage().catch(() => ({ data: null })),
      aiApi.adminLogs({ limit: 30 }).catch(() => ({ data: { items: [] } })),
      aiApi.adminKnowledge().catch(() => ({ data: { items: [] } })),
    ])
      .then(([setRes, usRes, logRes, kbRes]) => {
        if (!active) return;
        const s = setRes.data?.settings;
        if (s) {
          setForm({
            enabled: Boolean(s.enabled),
            provider: s.provider || 'gemini',
            model: s.model || 'gemini-2.5-flash',
            base_url: s.base_url || '',
            api_key: '',
            streaming_enabled: Boolean(s.streaming_enabled),
            guest_enabled: Boolean(s.guest_enabled),
            guest_daily_limit: s.limits?.guest ?? 8,
            student_daily_limit: s.limits?.student ?? 40,
            premium_daily_limit: s.limits?.premium ?? 200,
            admin_daily_limit: s.limits?.admin ?? 500,
            max_input_chars: s.max_input_chars ?? 4000,
            max_context_messages: s.max_context_messages ?? 10,
            retention_days: s.retention_days ?? 90,
            timeout_seconds: s.timeout_seconds ?? 30,
            price_input_per_1k: s.price_input_per_1k ?? '',
            price_output_per_1k: s.price_output_per_1k ?? '',
          });
          setKeyMeta({ has_api_key: Boolean(s.has_api_key), key_hint: s.key_hint || null });
        }
        setHealth(setRes.data?.health || null);
        if (usRes.data) setUsage(usRes.data);
        setLogs(logRes.data?.items || []);
        setKnowledge(kbRes.data?.items || []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form };
      if (!payload.api_key) delete payload.api_key;
      await aiApi.adminUpdateSettings(payload);
      toast.success('NETPRO AI governance settings updated.');
      await loadAll();
    } catch (err) {
      toast.error(err.message || 'Failed to save AI settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleClearKey = async () => {
    setSaving(true);
    try {
      await aiApi.adminUpdateSettings({ clear_api_key: true });
      toast.info('Stored API key cleared (falls back to server env if set).');
      await loadAll();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleAddKnowledge = async (e) => {
    e.preventDefault();
    try {
      await aiApi.adminCreateKnowledge(newDoc);
      setNewDoc({ title: '', category: 'Platform Guide', tags: '', content: '' });
      toast.success('Knowledge document indexed cleanly for RAG.');
      await loadAll();
    } catch (err) {
      toast.error(err.message || 'Unable to add document.');
    }
  };

  const handleDeleteKnowledge = async (id) => {
    try {
      await aiApi.adminDeleteKnowledge(id);
      setKnowledge((prev) => prev.filter((k) => k.id !== id));
      toast.info('Knowledge document removed.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (loading) {
    return <SkeletonDashboard label="Loading NETPRO AI management console..." />;
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <DashboardCard
          title="Provider Health"
          value={health?.online ? 'Ready' : health?.status || 'Unconfigured'}
          subtitle={`${form.provider} / ${form.model}`}
          icon={Bot}
          tone={health?.online ? 'emerald' : 'amber'}
        />
        <DashboardCard
          title="AI Requests"
          value={usage?.summary?.total_requests ?? 0}
          subtitle={`${usage?.summary?.success_requests ?? 0} succeeded`}
          icon={Database}
          tone="sky"
        />
        <DashboardCard
          title="Tokens Tracked"
          value={(Number(usage?.summary?.total_input_tokens ?? 0) + Number(usage?.summary?.total_output_tokens ?? 0)).toLocaleString()}
          subtitle={`Avg latency: ${usage?.summary?.avg_latency_ms ?? 0} ms`}
          icon={KeyRound}
          tone="indigo"
        />
        <DashboardCard
          title="Conversations / Docs"
          value={`${usage?.counts?.conversations ?? 0} / ${knowledge.length}`}
          subtitle={`${usage?.counts?.messages ?? 0} stored turns`}
          icon={Database}
          tone="emerald"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* AI Provider Configuration */}
        <form
          onSubmit={handleSaveSettings}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">Provider &amp; Quota Governance</h2>
            <Badge tone={keyMeta.has_api_key ? 'emerald' : 'amber'}>
              {keyMeta.has_api_key ? `Key Set (${keyMeta.key_hint})` : 'No API Key Configured'}
            </Badge>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 text-xs">
            <label className="flex items-center justify-between rounded-lg border border-slate-200 p-2.5 dark:border-slate-800">
              <span>NETPRO AI Enabled</span>
              <input
                type="checkbox"
                checked={form.enabled}
                onChange={(e) => setForm((p) => ({ ...p, enabled: e.target.checked }))}
              />
            </label>
            <label className="flex items-center justify-between rounded-lg border border-slate-200 p-2.5 dark:border-slate-800">
              <span>Allow Guest Mode</span>
              <input
                type="checkbox"
                checked={form.guest_enabled}
                onChange={(e) => setForm((p) => ({ ...p, guest_enabled: e.target.checked }))}
              />
            </label>
            <label className="flex items-center justify-between rounded-lg border border-slate-200 p-2.5 dark:border-slate-800 sm:col-span-2">
              <span>SSE Streaming Enabled (real-time partial chunks)</span>
              <input
                type="checkbox"
                checked={form.streaming_enabled}
                onChange={(e) => setForm((p) => ({ ...p, streaming_enabled: e.target.checked }))}
              />
            </label>

            <div>
              <label className="block font-medium text-slate-500">Provider</label>
              <select
                value={form.provider}
                onChange={(e) => setForm((p) => ({ ...p, provider: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="gemini">Google Gemini</option>
                <option value="openai_compatible">OpenAI-Compatible API</option>
                <option value="ollama">Ollama (Self-Hosted)</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-500">Model</label>
              <input
                type="text"
                value={form.model}
                onChange={(e) => setForm((p) => ({ ...p, model: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block font-medium text-slate-500">Custom Base URL (optional)</label>
              <input
                type="url"
                placeholder="Blank for official endpoint (e.g., https://generativelanguage.googleapis.com)"
                value={form.base_url}
                onChange={(e) => setForm((p) => ({ ...p, base_url: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div className="sm:col-span-2">
              <div className="flex items-center justify-between">
                <label className="block font-medium text-slate-500">
                  Update API Key (stored encrypted via AES-256-GCM; never exposed)
                </label>
                {keyMeta.has_api_key && (
                  <button type="button" onClick={handleClearKey} className="text-[11px] text-rose-500 hover:underline">
                    Clear DB Key
                  </button>
                )}
              </div>
              <input
                type="password"
                placeholder="Paste new API key to encrypt & store (leave blank to keep current)"
                value={form.api_key}
                onChange={(e) => setForm((p) => ({ ...p, api_key: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-500">Guest Daily Limit</label>
              <input type="number" min={0} value={form.guest_daily_limit} onChange={(e) => setForm((p) => ({ ...p, guest_daily_limit: Number(e.target.value) }))} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950" />
            </div>
            <div>
              <label className="block font-medium text-slate-500">Student Daily Limit</label>
              <input type="number" min={1} value={form.student_daily_limit} onChange={(e) => setForm((p) => ({ ...p, student_daily_limit: Number(e.target.value) }))} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950" />
            </div>
            <div>
              <label className="block font-medium text-slate-500">Premium Daily Limit</label>
              <input type="number" min={1} value={form.premium_daily_limit} onChange={(e) => setForm((p) => ({ ...p, premium_daily_limit: Number(e.target.value) }))} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950" />
            </div>
            <div>
              <label className="block font-medium text-slate-500">Memory Turns / Retention (days)</label>
              <div className="mt-1 grid grid-cols-2 gap-1.5">
                <input type="number" min={2} max={30} value={form.max_context_messages} onChange={(e) => setForm((p) => ({ ...p, max_context_messages: Number(e.target.value) }))} className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 dark:border-slate-700 dark:bg-slate-950" />
                <input type="number" min={7} max={3650} value={form.retention_days} onChange={(e) => setForm((p) => ({ ...p, retention_days: Number(e.target.value) }))} className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 dark:border-slate-700 dark:bg-slate-950" />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? 'Saving...' : 'Save AI Settings'}
          </button>
        </form>

        {/* RAG Knowledge Documents Manager */}
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-bold">RAG Educational Knowledge Base ({knowledge.length})</h2>
          <form onSubmit={handleAddKnowledge} className="space-y-2.5 text-xs">
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                required
                placeholder="Document Title"
                value={newDoc.title}
                onChange={(e) => setNewDoc((d) => ({ ...d, title: e.target.value }))}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
              />
              <input
                required
                placeholder="Category"
                value={newDoc.category}
                onChange={(e) => setNewDoc((d) => ({ ...d, category: e.target.value }))}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <input
              placeholder="Keywords / Tags (comma-separated)"
              value={newDoc.tags}
              onChange={(e) => setNewDoc((d) => ({ ...d, tags: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
            />
            <textarea
              required
              rows={3}
              placeholder="Educational knowledge snippet indexed for MySQL full-text RAG..."
              value={newDoc.content}
              onChange={(e) => setNewDoc((d) => ({ ...d, content: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
            >
              <Plus className="h-3.5 w-3.5" /> Add RAG Document
            </button>
          </form>

          <div className="max-h-60 divide-y divide-slate-200 overflow-y-auto text-xs dark:divide-slate-800">
            {knowledge.map((doc) => (
              <div key={doc.id} className="flex items-center justify-between gap-2 py-2">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{doc.title}</p>
                  <p className="text-[11px] text-slate-500">{doc.category} &bull; {doc.source_reference}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteKnowledge(doc.id)}
                  className="rounded p-1 text-rose-500 hover:bg-rose-500/10"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Request & Error Logs */}
      <div className="space-y-3">
        <h2 className="text-base font-bold">Recent NETPRO AI Request &amp; Quota Logs</h2>
        <DataTable
          columns={[
            {
              key: 'request_status',
              label: 'Status',
              render: (r) => (
                <Badge tone={r.request_status === 'success' ? 'emerald' : 'rose'}>
                  {r.request_status}
                </Badge>
              ),
            },
            { key: 'username', label: 'User', render: (r) => r.username || r.ip_address || 'guest' },
            { key: 'provider', label: 'Provider / Model', render: (r) => `${r.provider} (${r.model})` },
            {
              key: 'input_usage',
              label: 'Tokens (In/Out)',
              render: (r) => `${r.input_usage} / ${r.output_usage}`,
            },
            { key: 'latency_ms', label: 'Latency', render: (r) => (r.latency_ms ? `${r.latency_ms} ms` : '—') },
            { key: 'error_message', label: 'Detail', render: (r) => <span className="text-[11px] text-slate-500">{r.error_message || 'OK'}</span> },
          ]}
          data={logs}
        />
      </div>
    </div>
  );
}
