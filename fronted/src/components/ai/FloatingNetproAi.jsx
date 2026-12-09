import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import NetproAiIcon from '../brand/NetproAiIcon';
import NetproAiChatCore from './NetproAiChatCore';

export default function FloatingNetproAi() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);

  // Hide floating widget on the dedicated full-page /netpro-ai route so there is no duplication
  if (pathname === '/netpro-ai') {
    return null;
  }

  return (
    <>
      {open && (
        <div
          className="fixed bottom-20 right-4 z-50 flex h-[min(78vh,620px)] w-[min(94vw,430px)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900 sm:right-6"
          role="dialog"
          aria-label="NETPRO AI Chatbot"
        >
          <NetproAiChatCore
            isFloating
            onClose={() => setOpen(false)}
            onMinimize={() => setOpen(false)}
          />
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        aria-label={open ? 'Close NETPRO AI' : 'Open NETPRO AI Assistant'}
        className="fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-full border border-cyan-500/40 bg-slate-950 px-3.5 py-2.5 text-xs font-bold text-white shadow-xl transition-transform hover:scale-105 hover:border-cyan-400 sm:bottom-6 sm:right-6"
      >
        <NetproAiIcon size={24} />
        <span className="hidden sm:inline">NETPRO AI</span>
      </button>
    </>
  );
}
