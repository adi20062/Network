import NetproAiChatCore from '../components/ai/NetproAiChatCore';
import SeoHead from '../components/seo/SeoHead';
import Breadcrumbs from '../components/seo/Breadcrumbs';
import { buildSoftwareAppSchema } from '../config/seoCatalog';

export default function NetproAiPage() {
  return (
    <div className="space-y-4">
      <SeoHead
        canonicalPath="/netpro-ai"
        schemas={[
          buildSoftwareAppSchema({
            name: 'NETPRO AI Networking & Coding Study Assistant',
            description:
              'Interactive study assistant grounded in NETPROTOCOL EXPLORER networking, security, and protocol documentation.',
            canonicalPath: '/netpro-ai',
          }),
        ]}
      />
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'NETPRO AI', to: '/netpro-ai' }]} />
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          NETPRO AI — Intelligent Networking &amp; Coding Tutor
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Full-page AI workspace connected to NETPROTOCOL EXPLORER&apos;s MySQL knowledge base and configurable server-side LLM provider.
        </p>
      </div>

      <div className="h-[calc(100vh-14rem)] min-h-[540px] overflow-hidden rounded-2xl border border-slate-200 shadow-sm dark:border-slate-800">
        <NetproAiChatCore isFloating={false} />
      </div>
    </div>
  );
}
