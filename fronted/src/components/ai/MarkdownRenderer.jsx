import { useState } from 'react';
import { Check, Copy, Terminal } from 'lucide-react';

const KEYWORD_REGEX =
  /\b(SELECT|FROM|WHERE|JOIN|INSERT|UPDATE|DELETE|CREATE|TABLE|INDEX|INTO|VALUES|ORDER|GROUP|LIMIT|AS|AND|OR|NOT|NULL|function|const|let|var|return|import|export|default|async|await|try|catch|if|else|for|while|class|public|private|static|final|use|namespace|declare|strict_types|def|print|echo|sudo|curl|nmap|dig|tcpdump)\b/g;

function highlightLine(line) {
  const parts = [];
  let lastIdx = 0;
  for (const match of line.matchAll(KEYWORD_REGEX)) {
    const idx = match.index ?? 0;
    if (idx > lastIdx) {
      parts.push(line.slice(lastIdx, idx));
    }
    parts.push(
      <span key={`${idx}-${match[0]}`} className="font-semibold text-cyan-300">
        {match[0]}
      </span>
    );
    lastIdx = idx + match[0].length;
  }
  if (lastIdx < line.length) {
    parts.push(line.slice(lastIdx));
  }
  return parts.length > 0 ? parts : line;
}

function ChatCodeBlock({ code, language }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="my-2 overflow-hidden rounded-xl border border-slate-700/80 bg-slate-950 text-slate-100">
      <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900 px-3 py-1.5">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-300">
          <Terminal className="h-3 w-3 text-cyan-400" />
          {language || 'code'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] text-slate-300 hover:bg-slate-800 hover:text-white"
        >
          {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
          {copied ? 'Copied' : 'Copy Code'}
        </button>
      </div>
      <pre className="overflow-x-auto p-3 font-mono text-xs leading-relaxed text-slate-100">
        <code>
          {code.split('\n').map((ln, idx) => (
            <span key={idx} className="block">
              {highlightLine(ln)}
            </span>
          ))}
        </code>
      </pre>
    </div>
  );
}

function isSafeHref(href) {
  if (!href) return false;
  const trimmed = href.trim();
  return (
    trimmed.startsWith('/') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://')
  );
}

function renderInlineMarkdown(text) {
  const tokens = [];
  const pattern = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)]+\))/g;
  let last = 0;
  let keyIdx = 0;

  for (const m of text.matchAll(pattern)) {
    const idx = m.index ?? 0;
    if (idx > last) {
      tokens.push(text.slice(last, idx));
    }
    const token = m[0];
    if (token.startsWith('`')) {
      tokens.push(
        <code
          key={keyIdx++}
          className="rounded bg-slate-200 px-1 py-0.5 font-mono text-[0.85em] text-cyan-700 dark:bg-slate-800 dark:text-cyan-300"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('**')) {
      tokens.push(<strong key={keyIdx++}>{token.slice(2, -2)}</strong>);
    } else if (token.startsWith('*')) {
      tokens.push(<em key={keyIdx++}>{token.slice(1, -1)}</em>);
    } else if (token.startsWith('[')) {
      const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      if (linkMatch && isSafeHref(linkMatch[2])) {
        tokens.push(
          <a
            key={keyIdx++}
            href={linkMatch[2]}
            target={linkMatch[2].startsWith('http') ? '_blank' : undefined}
            rel={linkMatch[2].startsWith('http') ? 'noopener noreferrer' : undefined}
            className="font-medium text-cyan-600 underline hover:text-cyan-500 dark:text-cyan-400"
          >
            {linkMatch[1]}
          </a>
        );
      } else {
        tokens.push(token);
      }
    }
    last = idx + token.length;
  }
  if (last < text.length) {
    tokens.push(text.slice(last));
  }
  return tokens;
}

/**
 * Pure-JSX safe Markdown renderer (zero dangerouslySetInnerHTML).
 * Supports headings, lists, blockquotes, GFM tables, fenced code blocks, inline code, links.
 */
export default function MarkdownRenderer({ content = '' }) {
  const segments = [];
  const fenceRegex = /```([a-zA-Z0-9_+#-]*)\n([\s\S]*?)```/g;
  let last = 0;
  for (const m of String(content).matchAll(fenceRegex)) {
    const idx = m.index ?? 0;
    if (idx > last) {
      segments.push({ type: 'text', value: content.slice(last, idx) });
    }
    segments.push({ type: 'code', lang: m[1] || 'text', value: m[2].replace(/\n$/, '') });
    last = idx + m[0].length;
  }
  if (last < content.length) {
    segments.push({ type: 'text', value: content.slice(last) });
  }

  return (
    <div className="space-y-2 text-xs sm:text-[13px] leading-relaxed">
      {segments.map((seg, sIdx) => {
        if (seg.type === 'code') {
          return <ChatCodeBlock key={sIdx} code={seg.value} language={seg.lang} />;
        }

        const lines = seg.value.split('\n');
        const nodes = [];
        let i = 0;

        while (i < lines.length) {
          const line = lines[i];

          // Blank line
          if (line.trim() === '') {
            i++;
            continue;
          }

          // Headings
          const hMatch = /^(#{1,3})\s+(.+)$/.exec(line);
          if (hMatch) {
            const level = hMatch[1].length;
            const cls =
              level === 1
                ? 'text-base font-bold mt-2'
                : level === 2
                  ? 'text-sm font-bold mt-2'
                  : 'text-xs font-bold uppercase tracking-wide text-cyan-500 mt-1.5';
            nodes.push(
              <p key={`${sIdx}-${i}`} className={cls}>
                {renderInlineMarkdown(hMatch[2])}
              </p>
            );
            i++;
            continue;
          }

          // Blockquote
          if (line.trimStart().startsWith('> ')) {
            nodes.push(
              <blockquote
                key={`${sIdx}-${i}`}
                className="border-l-2 border-cyan-500 bg-cyan-500/5 pl-3 py-1 text-slate-600 italic dark:text-slate-300"
              >
                {renderInlineMarkdown(line.trimStart().slice(2))}
              </blockquote>
            );
            i++;
            continue;
          }

          // Markdown table (header |---| separator)
          if (
            line.includes('|') &&
            i + 1 < lines.length &&
            /^\s*\|?[\s:-]+\|/.test(lines[i + 1])
          ) {
            const parseRow = (rowStr) =>
              rowStr
                .trim()
                .replace(/^\|/, '')
                .replace(/\|$/, '')
                .split('|')
                .map((c) => c.trim());

            const headers = parseRow(line);
            i += 2;
            const rows = [];
            while (i < lines.length && lines[i].includes('|') && lines[i].trim() !== '') {
              rows.push(parseRow(lines[i]));
              i++;
            }
            nodes.push(
              <div key={`${sIdx}-tbl-${i}`} className="my-2 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 dark:bg-slate-800/80">
                    <tr>
                      {headers.map((h, hi) => (
                        <th key={hi} className="px-2.5 py-1.5 font-semibold">
                          {renderInlineMarkdown(h)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {rows.map((r, ri) => (
                      <tr key={ri}>
                        {r.map((cell, ci) => (
                          <td key={ci} className="px-2.5 py-1.5">
                            {renderInlineMarkdown(cell)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
            continue;
          }

          // Unordered list
          if (/^\s*[-*]\s+/.test(line)) {
            const items = [];
            while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
              items.push(lines[i].replace(/^\s*[-*]\s+/, ''));
              i++;
            }
            nodes.push(
              <ul key={`${sIdx}-ul-${i}`} className="list-disc space-y-1 pl-5">
                {items.map((it, li) => (
                  <li key={li}>{renderInlineMarkdown(it)}</li>
                ))}
              </ul>
            );
            continue;
          }

          // Ordered list
          if (/^\s*\d+\.\s+/.test(line)) {
            const items = [];
            while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
              items.push(lines[i].replace(/^\s*\d+\.\s+/, ''));
              i++;
            }
            nodes.push(
              <ol key={`${sIdx}-ol-${i}`} className="list-decimal space-y-1 pl-5">
                {items.map((it, li) => (
                  <li key={li}>{renderInlineMarkdown(it)}</li>
                ))}
              </ol>
            );
            continue;
          }

          // Regular paragraph
          nodes.push(
            <p key={`${sIdx}-${i}`} className="whitespace-pre-wrap">
              {renderInlineMarkdown(line)}
            </p>
          );
          i++;
        }

        return nodes;
      })}
    </div>
  );
}
