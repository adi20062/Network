import { useEffect, useState } from 'react';
import { History, Play, ShieldAlert, Trash2 } from 'lucide-react';
import { platformApi } from '../services/platformApi';
import { useToast } from '../context/hooks';
import Badge from '../components/ui/Badge';
import CodeBlock from '../components/ui/CodeBlock';
import { SkeletonList, SkeletonResponsePanel } from '../components/ui/Skeleton';

export default function ApiPlaygroundPage() {
  const toast = useToast();

  const [mode, setMode] = useState('mock'); // 'live' or 'mock'
  const [method, setMethod] = useState('GET');
  const [url, setUrl] = useState('https://httpbin.org/get');
  const [queryText, setQueryText] = useState('{"protocol":"https","version":"1.3"}');
  const [headersText, setHeadersText] = useState('{"Accept":"application/json"}');
  const [bodyText, setBodyText] = useState('{"message":"Hello from NETPROTOCOL EXPLORER"}');

  const [sending, setSending] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [response, setResponse] = useState(null);
  const [history, setHistory] = useState([]);

  const loadHistory = () => {
    setLoadingHistory(true);
    platformApi
      .playgroundHistory()
      .then((res) => setHistory(res.data?.items || []))
      .catch(() => {})
      .finally(() => setLoadingHistory(false));
  };

  useEffect(() => {
    let active = true;
    platformApi
      .playgroundHistory()
      .then((res) => {
        if (active) setHistory(res.data?.items || []);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingHistory(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const parseJsonMap = (txt, label) => {
    if (!txt.trim()) return {};
    try {
      const obj = JSON.parse(txt);
      if (typeof obj !== 'object' || obj === null || Array.isArray(obj)) {
        throw new Error(`${label} must be a JSON object.`);
      }
      return obj;
    } catch (e) {
      throw new Error(`Invalid ${label}: ${e.message}`, { cause: e });
    }
  };

  const handleSend = async (e) => {
    e.preventDefault();
    let queryParams;
    let headers;
    try {
      queryParams = parseJsonMap(queryText, 'Query Params');
      headers = parseJsonMap(headersText, 'Headers');
    } catch (err) {
      toast.error(err.message);
      return;
    }

    setSending(true);
    try {
      const payload = {
        method,
        url: url.trim(),
        query_params: queryParams,
        headers,
        body: ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) ? bodyText : '',
      };

      const res =
        mode === 'live'
          ? await platformApi.playgroundExecute(payload)
          : await platformApi.playgroundDemoEcho(payload);

      setResponse(res.data);
      loadHistory();
      toast.success(`Completed (${res.data.status_code}) in ${res.data.response_time_ms}ms`);
    } catch (err) {
      toast.error(err.message || 'Request failed.');
    } finally {
      setSending(false);
    }
  };

  const replayHistory = (item) => {
    setMethod(item.method);
    setUrl(item.url);
    setQueryText(JSON.stringify(item.request_query || {}, null, 2));
    setHeadersText(JSON.stringify(item.request_headers || {}, null, 2));
    setBodyText(item.request_body || '');
    setResponse({
      status_code: item.status_code,
      response_time_ms: item.response_time_ms,
      headers: item.response_headers || {},
      body: item.response_preview || '',
    });
  };

  const deleteHistoryItem = async (id) => {
    try {
      await platformApi.playgroundDeleteHistory(id);
      setHistory((prev) => prev.filter((h) => h.id !== id));
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            API Testing Playground
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Build HTTP requests, inspect response headers/latency, and track history in MySQL.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMode('mock')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              mode === 'mock' ? 'bg-sky-600 text-white' : 'border border-slate-200 dark:border-slate-700'
            }`}
          >
            Educational Mock Sandbox
          </button>
          <button
            type="button"
            onClick={() => setMode('live')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              mode === 'live' ? 'bg-emerald-600 text-white' : 'border border-slate-200 dark:border-slate-700'
            }`}
          >
            Live Public Proxy (SSRF Protected)
          </button>
        </div>
      </div>

      <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-800 dark:text-amber-200">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          <strong>SSRF Security Policy:</strong> Live Proxy mode strictly enforces http/https, disables redirects, caps responses at 512 KB / 8s timeout, and blocks all private, loopback (`127.0.0.1`), link-local (`169.254.0.0/16`), and reserved IP destinations. Use <em>Educational Mock Sandbox</em> when offline.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <form
            onSubmit={handleSend}
            className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex flex-col gap-2 sm:flex-row">
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold dark:border-slate-700 dark:bg-slate-950"
              >
                {['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'].map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
              <input
                required
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://api.example.com/resource"
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950"
              />
              <button
                type="submit"
                disabled={sending}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-sky-600 px-5 py-2 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-60"
              >
                <Play className="h-4 w-4" />
                {sending ? 'Sending...' : 'Send'}
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs font-medium text-slate-500">Query Parameters (JSON)</label>
                <textarea
                  rows={3}
                  value={queryText}
                  onChange={(e) => setQueryText(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-500">Headers (JSON)</label>
                <textarea
                  rows={3}
                  value={headersText}
                  onChange={(e) => setHeadersText(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </div>

            {['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) && (
              <div>
                <label className="text-xs font-medium text-slate-500">JSON Request Body</label>
                <textarea
                  rows={4}
                  value={bodyText}
                  onChange={(e) => setBodyText(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            )}
          </form>

          {sending ? (
            <SkeletonResponsePanel label="Executing API request..." />
          ) : (
            response && (
            <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold">Response</h2>
                <div className="flex items-center gap-2">
                  <Badge tone={response.status_code >= 400 ? 'rose' : 'emerald'}>
                    HTTP {response.status_code}
                  </Badge>
                  <Badge tone="sky">{response.response_time_ms} ms</Badge>
                  {response.mode && <Badge tone="neutral">{response.mode}</Badge>}
                </div>
              </div>

              <CodeBlock
                title="Response Body"
                language="json"
                code={response.body || '(Empty response body)'}
              />

              {response.headers && Object.keys(response.headers).length > 0 && (
                <CodeBlock
                  title="Response Headers"
                  language="json"
                  code={JSON.stringify(response.headers, null, 2)}
                />
              )}
            </div>
          )
          )}
        </div>

        <aside className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-sky-500" />
            <h2 className="text-sm font-semibold">Request History (MySQL)</h2>
          </div>
          <div className="max-h-[480px] space-y-2 overflow-y-auto">
            {loadingHistory ? (
              <SkeletonList rows={3} label="Loading request history..." />
            ) : history.length === 0 ? (
              <p className="text-xs text-slate-500">No requests recorded yet.</p>
            ) : (
              history.map((h) => (
                <div
                  key={h.id}
                  className="flex items-start justify-between gap-2 rounded-lg border border-slate-200 p-2.5 text-xs dark:border-slate-800"
                >
                  <button
                    type="button"
                    onClick={() => replayHistory(h)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex items-center gap-1.5">
                      <Badge tone="sky">{h.method}</Badge>
                      <span className="font-mono text-[11px] text-slate-500">{h.status_code}</span>
                      <span className="text-[11px] text-slate-400">{h.response_time_ms}ms</span>
                    </div>
                    <p className="mt-1 truncate font-mono text-[11px] text-slate-700 dark:text-slate-300">
                      {h.url}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteHistoryItem(h.id)}
                    aria-label="Delete history item"
                    className="p-1 text-slate-400 hover:text-rose-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
