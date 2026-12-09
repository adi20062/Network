import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Check,
  Copy,
  Database,
  History,
  Maximize2,
  Minimize2,
  Paperclip,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Send,
  SlidersHorizontal,
  Square,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  X,
} from 'lucide-react';
import { aiApi } from '../../services/aiApi';
import { useAuth, useToast } from '../../context/hooks';
import { useRetryCooldown } from '../../hooks/useRetryCooldown';
import NetproAiIcon from '../brand/NetproAiIcon';
import MarkdownRenderer from './MarkdownRenderer';
import { SkeletonChatMessage, SkeletonList } from '../ui/Skeleton';

const STARTER_PROMPTS = [
  'Explain TCP three-way handshake.',
  'What is DNS and how does it work?',
  'Teach me SQL Injection.',
  'Explain React and PHP integration.',
  'Help me understand subnetting.',
  'Prepare me for a networking interview.',
];

const AI_MODES = [
  { id: 'standard', label: 'Balanced Tutor' },
  { id: 'beginner', label: "Explain Like I'm a Beginner" },
  { id: 'technical', label: 'Detailed Technical Mode' },
  { id: 'exam', label: 'Exam Preparation Mode' },
  { id: 'interview', label: 'Interview Preparation' },
  { id: 'code', label: 'Code Assistant' },
  { id: 'debug', label: 'Debugging Assistant' },
  { id: 'compare', label: 'Comparison Table Mode' },
  { id: 'quiz', label: 'Practice Quiz Generator' },
  { id: 'roadmap', label: 'Learning Roadmap' },
];

function inferPageContext(pathname) {
  if (!pathname) return { page: null, entity: null, label: null };
  if (pathname.startsWith('/protocols/')) {
    const slug = pathname.replace('/protocols/', '').split('/')[0];
    return { page: 'protocol_detail', entity: slug, label: `${slug.toUpperCase()} Protocol` };
  }
  if (pathname.startsWith('/simulators/topology')) {
    return { page: 'topology_simulator', entity: 'topology', label: 'Topology Simulator' };
  }
  if (pathname.startsWith('/simulators/protocols')) {
    return { page: 'protocol_simulators', entity: 'simulators', label: 'Protocol Simulators' };
  }
  if (pathname.startsWith('/packet-inspector')) {
    return { page: 'packet-inspector', entity: 'packets', label: 'Packet Inspector' };
  }
  if (pathname.startsWith('/web-dev-lab')) {
    return { page: 'web-dev-lab', entity: 'fullstack', label: 'Web Dev Lab' };
  }
  if (pathname.startsWith('/api-playground')) {
    return { page: 'api-playground', entity: 'apis', label: 'API Playground' };
  }
  if (pathname.startsWith('/tools')) {
    return { page: 'tools', entity: 'subnetting', label: 'Network Tools' };
  }
  return { page: pathname, entity: null, label: null };
}

export default function NetproAiChatCore({
  isFloating = false,
  onClose = null,
  onMinimize = null,
}) {
  const { pathname } = useLocation();
  const { isAuthenticated } = useAuth();
  const toast = useToast();

  const pageCtx = useMemo(() => inferPageContext(pathname), [pathname]);

  const [statusInfo, setStatusInfo] = useState(null);
  const [usageInfo, setUsageInfo] = useState(null);
  const [conversations, setConversations] = useState([]);
  const [activeConvId, setActiveConvId] = useState(null);
  const [messages, setMessages] = useState([]);

  const [mode, setMode] = useState('standard');
  const [usePageContext, setUsePageContext] = useState(true);
  const [useStreaming, setUseStreaming] = useState(true);
  const [showHistory, setShowHistory] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [historySearch, setHistorySearch] = useState('');
  const [editingConvId, setEditingConvId] = useState(null);
  const [editingTitle, setEditingTitle] = useState('');

  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState([]);
  const [loadingMeta, setLoadingMeta] = useState(true);
  const [loadingConv, setLoadingConv] = useState(false);
  const [sending, setSending] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [failedPrompt, setFailedPrompt] = useState(null);
  const [lastError, setLastError] = useState(null);
  const [copiedMsgId, setCopiedMsgId] = useState(null);
  const { secondsLeft, triggerCooldown, formatCooldown, isLimited } = useRetryCooldown(0);

  const abortRef = useRef(null);
  const scrollRef = useRef(null);
  const fileInputRef = useRef(null);

  const maxChars = statusInfo?.max_input_chars || 4000;

  const refreshMetadata = useCallback(async () => {
    try {
      const [stRes, usRes, convRes] = await Promise.all([
        aiApi.status(),
        aiApi.usage().catch(() => ({ data: null })),
        aiApi.listConversations({ limit: 25 }).catch(() => ({ data: { items: [] } })),
      ]);
      setStatusInfo(stRes.data);
      if (usRes.data) setUsageInfo(usRes.data);
      setConversations(convRes.data?.items || []);
    } catch {
      // handled gracefully in UI banner
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      aiApi.status().catch(() => ({ data: null })),
      aiApi.usage().catch(() => ({ data: null })),
      aiApi.listConversations({ limit: 25 }).catch(() => ({ data: { items: [] } })),
    ])
      .then(([stRes, usRes, convRes]) => {
        if (!active) return;
        if (stRes?.data) setStatusInfo(stRes.data);
        if (usRes?.data) setUsageInfo(usRes.data);
        setConversations(convRes?.data?.items || []);
      })
      .finally(() => {
        if (active) setLoadingMeta(false);
      });
    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, streamingText]);

  const loadConversation = async (convId) => {
    setLoadingConv(true);
    try {
      const res = await aiApi.getConversation(convId);
      setActiveConvId(convId);
      setMessages(res.data?.messages || []);
      if (res.data?.conversation?.mode) {
        setMode(res.data.conversation.mode);
      }
      setShowHistory(false);
      setLastError(null);
    } catch (err) {
      toast.error(err.message || 'Unable to load conversation.');
    } finally {
      setLoadingConv(false);
    }
  };

  const startNewChat = () => {
    abortRef.current?.abort();
    setActiveConvId(null);
    setMessages([]);
    setStreamingText('');
    setLastError(null);
    setFailedPrompt(null);
    setShowHistory(false);
  };

  const handleRenameConversation = async (convId) => {
    if (!editingTitle.trim()) return;
    try {
      const res = await aiApi.updateConversation(convId, { title: editingTitle.trim() });
      setConversations((prev) =>
        prev.map((c) => (c.id === convId ? { ...c, title: res.data?.conversation?.title || editingTitle } : c))
      );
      setEditingConvId(null);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDeleteConversation = async (convId) => {
    try {
      await aiApi.deleteConversation(convId);
      setConversations((prev) => prev.filter((c) => c.id !== convId));
      if (activeConvId === convId) {
        startNewChat();
      }
      toast.info('Conversation deleted.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!isAuthenticated) {
      toast.error('Please sign in to attach files or code snippets.');
      e.target.value = '';
      return;
    }
    try {
      const res = await aiApi.uploadAttachment(file);
      const att = res.data?.attachment;
      if (att) {
        setAttachments((prev) => [...prev.slice(-2), att]);
        if (att.note) toast.info(att.note);
        else toast.success(`Attached ${att.original_filename}`);
      }
    } catch (err) {
      toast.error(err.message || 'File upload failed.');
    } finally {
      e.target.value = '';
    }
  };

  const submitPrompt = async (promptOverride = null, { regenerate = false } = {}) => {
    const textToSend = (promptOverride !== null ? promptOverride : input).trim();
    if (!textToSend && !regenerate) return;
    if (sending || isLimited) return;
    if (textToSend.length > maxChars) {
      toast.error(`Message exceeds ${maxChars} characters.`);
      return;
    }

    setLastError(null);
    setFailedPrompt(null);
    if (!regenerate) {
      setInput('');
      setMessages((prev) => [
        ...prev,
        {
          id: `temp-${Date.now()}`,
          sender_type: 'user',
          message_content: textToSend,
          created_at: new Date().toISOString().replace('T', ' ').slice(0, 19),
        },
      ]);
    }

    const payload = {
      message: textToSend,
      mode,
      conversation_id: activeConvId,
      context_page: usePageContext ? pageCtx.page : null,
      context_entity: usePageContext ? pageCtx.entity : null,
      attachment_ids: attachments.map((a) => a.id),
      regenerate,
    };

    setSending(true);
    setStreamingText('');

    const canStream = Boolean(useStreaming && statusInfo?.streaming_supported && statusInfo?.online);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      if (canStream) {
        let receivedDone = false;
        await aiApi.streamChat(payload, {
          signal: controller.signal,
          onMeta: (meta) => {
            if (meta.conversation?.id) setActiveConvId(meta.conversation.id);
          },
          onDelta: (chunk) => {
            setStreamingText((prev) => prev + chunk);
          },
          onDone: (done) => {
            receivedDone = true;
            setStreamingText('');
            if (done.assistant_message) {
              setMessages((prev) => {
                const cleaned = prev.filter((m) => !String(m.id).startsWith('temp-'));
                return [
                  ...cleaned,
                  ...(regenerate || !payload.message
                    ? []
                    : [
                        {
                          id: `u-${Date.now()}`,
                          sender_type: 'user',
                          message_content: textToSend,
                          created_at: done.assistant_message.created_at,
                        },
                      ]),
                  done.assistant_message,
                ];
              });
            }
          },
          onError: (errData) => {
            setStreamingText('');
            setLastError(errData?.message || 'Streaming error from AI provider.');
            setFailedPrompt(textToSend);
          },
        });

        if (receivedDone) {
          setAttachments([]);
          refreshMetadata();
        }
      } else {
        const res = await aiApi.sendChat(payload);
        const d = res.data;
        if (d?.conversation?.id) setActiveConvId(d.conversation.id);
        setMessages((prev) => {
          const withoutTemp = prev.filter((m) => !String(m.id).startsWith('temp-'));
          const next = [...withoutTemp];
          if (d?.user_message) next.push(d.user_message);
          if (d?.assistant_message) next.push(d.assistant_message);
          return next;
        });
        if (d?.usage) setUsageInfo(d.usage);
        setAttachments([]);
        refreshMetadata();
      }
    } catch (err) {
      if (err.name === 'AbortError') {
        setStreamingText('');
        toast.info('Generation stopped.');
      } else {
        if (err.status === 429) {
          triggerCooldown(err.retryAfter || 30);
        }
        setLastError(err.message || 'Unable to generate response.');
        setFailedPrompt(textToSend);
      }
    } finally {
      setSending(false);
      abortRef.current = null;
    }
  };

  const handleFeedback = async (msgId, feedbackType) => {
    if (!isAuthenticated) {
      toast.info('Sign in to submit message feedback.');
      return;
    }
    try {
      await aiApi.sendFeedback({ message_id: msgId, feedback_type: feedbackType });
      toast.success('Feedback recorded. Thank you!');
    } catch (err) {
      toast.error(err.message || 'Feedback could not be recorded.');
    }
  };

  const copyFullResponse = async (id, content) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedMsgId(id);
      setTimeout(() => setCopiedMsgId(null), 1500);
    } catch {
      toast.error('Copy failed.');
    }
  };

  const statusTone = statusInfo?.online
    ? 'bg-emerald-500'
    : statusInfo?.status === 'unconfigured'
      ? 'bg-amber-500'
      : 'bg-rose-500';

  const statusLabel = statusInfo?.online
    ? `Online (${statusInfo.provider})`
    : statusInfo?.status === 'unconfigured'
      ? 'API Key Not Configured'
      : statusInfo?.status === 'disabled'
        ? 'Disabled by Admin'
        : 'Checking status...';

  return (
    <div className="flex h-full flex-col overflow-hidden bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-950">
        <div className="flex items-center gap-2.5 min-w-0">
          <NetproAiIcon size={32} />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="text-sm font-bold tracking-tight">NETPRO AI</p>
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-200/80 px-2 py-0.5 text-[10px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                <span className={`h-1.5 w-1.5 rounded-full ${statusTone}`} />
                {statusLabel}
              </span>
            </div>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
              Your Intelligent Networking &amp; Programming Assistant
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={startNewChat}
            title="New Conversation"
            aria-label="New Conversation"
            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setShowHistory((p) => !p);
              setShowSettings(false);
            }}
            title="Chat History"
            aria-label="Chat History"
            className={`rounded-lg p-1.5 ${showHistory ? 'bg-cyan-600 text-white' : 'text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800'}`}
          >
            <History className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setShowSettings((p) => !p);
              setShowHistory(false);
            }}
            title="Mode & Assistant Settings"
            aria-label="Assistant Settings"
            className={`rounded-lg p-1.5 ${showSettings ? 'bg-cyan-600 text-white' : 'text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800'}`}
          >
            <SlidersHorizontal className="h-4 w-4" />
          </button>
          {isFloating && (
            <Link
              to="/netpro-ai"
              onClick={onClose}
              title="Open Full-Page Assistant"
              aria-label="Open Full-Page Assistant"
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Maximize2 className="h-4 w-4" />
            </Link>
          )}
          {onMinimize && (
            <button
              type="button"
              onClick={onMinimize}
              title="Minimize"
              aria-label="Minimize"
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Minimize2 className="h-4 w-4" />
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              title="Close"
              aria-label="Close"
              className="rounded-lg p-1.5 text-slate-600 hover:bg-rose-500/15 hover:text-rose-500 dark:text-slate-300"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Mode / Context / Quota Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-1.5 text-[11px] dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2">
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value)}
            aria-label="Select NETPRO AI teaching mode"
            className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium dark:border-slate-700 dark:bg-slate-950"
          >
            {AI_MODES.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>

          {pageCtx.label && usePageContext && (
            <span className="inline-flex items-center gap-1 rounded-full bg-cyan-500/10 px-2 py-0.5 font-medium text-cyan-600 dark:text-cyan-400">
              <Database className="h-3 w-3" />
              Context: {pageCtx.label}
            </span>
          )}
        </div>

        {usageInfo && (
          <span className="text-slate-500 dark:text-slate-400">
            Quota: {usageInfo.remaining_today}/{usageInfo.daily_limit} left today
          </span>
        )}
      </div>

      {/* Inline Settings Panel */}
      {showSettings && (
        <div className="space-y-2.5 border-b border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950">
          <p className="font-semibold text-slate-800 dark:text-slate-200">Assistant Preferences</p>
          <label className="flex items-center justify-between gap-2">
            <span>Pass active page/protocol context to NETPRO AI</span>
            <input
              type="checkbox"
              checked={usePageContext}
              onChange={(e) => setUsePageContext(e.target.checked)}
              className="rounded"
            />
          </label>
          <label className="flex items-center justify-between gap-2">
            <span>Enable real-time SSE streaming (when provider supports it)</span>
            <input
              type="checkbox"
              checked={useStreaming}
              onChange={(e) => setUseStreaming(e.target.checked)}
              className="rounded"
            />
          </label>
          <p className="text-[11px] text-slate-500">
            Provider: <strong>{statusInfo?.provider || 'gemini'}</strong> &bull; Model:{' '}
            <strong>{statusInfo?.model || 'gemini-2.5-flash'}</strong> &bull; Supports English, Hindi &amp; Hinglish.
          </p>
        </div>
      )}

      {/* History Drawer */}
      {showHistory ? (
        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const res = await aiApi.listConversations({ search: historySearch.trim(), limit: 25 });
              setConversations(res.data?.items || []);
            }}
            className="flex gap-2"
          >
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="Search past chats..."
                className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <button
              type="submit"
              className="rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white"
            >
              Find
            </button>
          </form>

          {loadingMeta ? (
            <SkeletonList rows={4} label="Loading conversation history..." />
          ) : conversations.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">
              No saved conversations yet. Start a topic below!
            </p>
          ) : (
            <div className="space-y-1.5">
              {conversations.map((c) => (
                <div
                  key={c.id}
                  className={`flex items-center justify-between gap-2 rounded-lg border p-2.5 text-xs ${
                    activeConvId === c.id
                      ? 'border-cyan-500 bg-cyan-500/10'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  {editingConvId === c.id ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleRenameConversation(c.id);
                      }}
                      className="flex flex-1 gap-1.5"
                    >
                      <input
                        type="text"
                        value={editingTitle}
                        onChange={(e) => setEditingTitle(e.target.value)}
                        className="flex-1 rounded border border-slate-300 px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-950"
                      />
                      <button type="submit" className="rounded bg-cyan-600 px-2 py-1 text-white">
                        Save
                      </button>
                    </form>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => loadConversation(c.id)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p className="truncate font-semibold">{c.title}</p>
                        <p className="text-[10px] text-slate-500">
                          {c.message_count} messages &bull; {c.updated_at}
                        </p>
                      </button>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingConvId(c.id);
                            setEditingTitle(c.title);
                          }}
                          className="rounded p-1 text-slate-400 hover:text-cyan-500"
                          title="Rename conversation"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteConversation(c.id)}
                          className="rounded p-1 text-slate-400 hover:text-rose-500"
                          title="Delete conversation"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* Messages Viewport */
        <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto p-4">
          {messages.length === 0 && !streamingText ? (
            <div className="space-y-4 py-2">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
                <div className="flex items-start gap-3">
                  <NetproAiIcon size={34} />
                  <div className="space-y-1.5 text-xs sm:text-sm leading-relaxed">
                    <p className="font-bold text-slate-900 dark:text-white">Hi! I&apos;m NETPRO AI.</p>
                    <p className="text-slate-600 dark:text-slate-300">
                      I can help you learn networking, protocols, cybersecurity, programming, APIs and web development.
                    </p>
                    <p className="font-medium text-cyan-600 dark:text-cyan-400">
                      What would you like to explore today?
                    </p>
                  </div>
                </div>
              </div>

              {statusInfo && !statusInfo.online && (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-300">
                  <strong>Provider Notice:</strong> NETPRO AI provider credentials are not configured yet on this server. Set{' '}
                  <code>AI_API_KEY</code> in <code>backend/.env</code> or configure a provider under Admin Console &rarr; NETPRO AI.
                </div>
              )}

              <div>
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Suggested Prompts (English / Hinglish Supported)
                </p>
                <div className="grid gap-1.5 sm:grid-cols-2">
                  {STARTER_PROMPTS.map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => submitPrompt(sp)}
                      className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-left text-xs font-medium text-slate-700 transition-colors hover:border-cyan-500 hover:bg-cyan-50/40 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200 dark:hover:border-cyan-500/60"
                    >
                      {sp}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <>
              {messages.map((m, idx) => {
                const isUser = m.sender_type === 'user';
                const isLastAssistant = !isUser && idx === messages.length - 1;
                return (
                  <div key={m.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
                    <div
                      className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 ${
                        isUser
                          ? 'bg-cyan-600 text-white'
                          : 'border border-slate-200 bg-slate-50 text-slate-900 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100'
                      }`}
                    >
                      {isUser ? (
                        <p className="whitespace-pre-wrap text-xs sm:text-[13px]">{m.message_content}</p>
                      ) : (
                        <MarkdownRenderer content={m.message_content} />
                      )}

                      {/* Retrieved DB Sources Citation */}
                      {!isUser && Array.isArray(m.sources) && m.sources.length > 0 && (
                        <div className="mt-2.5 border-t border-slate-200 pt-2 dark:border-slate-800">
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                            Retrieved Platform Knowledge ({m.sources.length})
                          </p>
                          <div className="mt-1 flex flex-wrap gap-1">
                            {m.sources.map((src, sIdx) => (
                              <span
                                key={sIdx}
                                className="rounded bg-cyan-500/10 px-1.5 py-0.5 text-[10px] font-medium text-cyan-600 dark:text-cyan-400"
                              >
                                {src.title}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-2 px-1 text-[10px] text-slate-400">
                      <span>{m.created_at}</span>
                      {!isUser && (
                        <>
                          <button
                            type="button"
                            onClick={() => copyFullResponse(m.id, m.message_content)}
                            className="inline-flex items-center gap-0.5 hover:text-cyan-500"
                          >
                            {copiedMsgId === m.id ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                            <span>{copiedMsgId === m.id ? 'Copied' : 'Copy'}</span>
                          </button>
                          {isLastAssistant && !sending && (
                            <button
                              type="button"
                              onClick={() => submitPrompt('', { regenerate: true })}
                              className="inline-flex items-center gap-0.5 hover:text-cyan-500"
                            >
                              <RefreshCw className="h-3 w-3" /> Regenerate
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleFeedback(m.id, 'helpful')}
                            className="hover:text-emerald-500"
                            title="Helpful"
                          >
                            <ThumbsUp className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleFeedback(m.id, 'not_helpful')}
                            className="hover:text-rose-500"
                            title="Needs improvement"
                          >
                            <ThumbsDown className="h-3 w-3" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}

              {streamingText && (
                <div className="flex flex-col items-start">
                  <div className="max-w-[92%] rounded-2xl border border-cyan-500/30 bg-slate-50 px-3.5 py-2.5 dark:bg-slate-950">
                    <MarkdownRenderer content={streamingText} />
                  </div>
                </div>
              )}

              {(sending && !streamingText) || loadingConv ? (
                <SkeletonChatMessage
                  label={loadingConv ? 'Loading conversation messages...' : 'NETPRO AI is composing response...'}
                />
              ) : null}
            </>
          )}

          {lastError && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-500">
              <span>
                {lastError}
                {isLimited ? ` (Retry in ${formatCooldown(secondsLeft)})` : ''}
              </span>
              {failedPrompt && (
                <button
                  type="button"
                  disabled={isLimited}
                  onClick={() => submitPrompt(failedPrompt)}
                  className="inline-flex items-center gap-1 rounded-md bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-500 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <RefreshCw className="h-3 w-3" /> {isLimited ? formatCooldown(secondsLeft) : 'Retry'}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Composer */}
      {!showHistory && (
        <div className="border-t border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
          {attachments.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-1.5">
              {attachments.map((att) => (
                <span
                  key={att.id}
                  className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] dark:bg-slate-800"
                >
                  {att.original_filename}
                  <button
                    type="button"
                    onClick={() => setAttachments((p) => p.filter((x) => x.id !== att.id))}
                    className="text-slate-400 hover:text-rose-500"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}

          <div className="flex items-end gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.md,.json,.csv,.php,.js,.jsx,.py,.c,.cpp,.java,.sql,.html,.css,.png,.jpg,.jpeg,.webp,.pdf"
              onChange={handleFileUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Attach code or text snippet (up to 2 MB)"
              aria-label="Attach file"
              className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              <Paperclip className="h-4 w-4" />
            </button>

            <textarea
              rows={2}
              value={input}
              maxLength={maxChars}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  submitPrompt();
                }
              }}
              placeholder="Ask in English, Hindi, or Hinglish... (Enter to send, Shift+Enter newline)"
              className="min-h-[42px] max-h-32 flex-1 resize-none rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-cyan-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />

            {sending ? (
              <button
                type="button"
                onClick={() => abortRef.current?.abort()}
                title="Stop generation"
                aria-label="Stop generation"
                className="rounded-xl bg-rose-600 p-2.5 text-white hover:bg-rose-500"
              >
                <Square className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={!input.trim()}
                onClick={() => submitPrompt()}
                title="Send message"
                aria-label="Send message"
                className="rounded-xl bg-cyan-600 p-2.5 text-white hover:bg-cyan-500 disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
              </button>
            )}
          </div>
          <div className="mt-1 flex items-center justify-between text-[10px] text-slate-400">
            <span>Markdown &amp; Syntax Highlighting supported</span>
            <span>
              {input.length}/{maxChars}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
