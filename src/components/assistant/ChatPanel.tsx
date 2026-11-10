import { Fragment, type ReactNode, useEffect, useRef, useState } from 'react';
import { Bot, MessageCircle, RotateCcw, Send, X } from 'lucide-react';

/**
 * A floating chat window shared by the admin assistant and the shop assistant:
 * a round button bottom-right that opens a panel (full screen on phones).
 */

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  /** Tools the assistant used for this answer (shown as a small hint). */
  tools?: string[];
  /** Buttons to show under the answer (e.g. "View cart"). */
  links?: { to: string; label: string }[];
  error?: boolean;
}

export interface ChatPanelProps {
  title: string;
  subtitle: string;
  greeting: string;
  suggestions: string[];
  /** Sends the conversation; returns the reply. */
  send: (messages: ChatMessage[]) => Promise<{ reply: string; tools?: string[]; links?: { to: string; label: string }[] }>;
  /** Opens an in-app link (relative paths); external links open in a new tab. */
  onNavigate: (to: string) => void;
  /** sessionStorage key so the conversation survives page changes. */
  storageKey: string;
  /** Readable names for tool ids. */
  toolLabels?: Record<string, string>;
  /** Extra classes for the launcher position (e.g. to clear a bottom bar). */
  launcherClass?: string;
}

const load = (key: string): ChatMessage[] => {
  try {
    const v = JSON.parse(sessionStorage.getItem(key) ?? '[]') as ChatMessage[];
    return Array.isArray(v) ? v.slice(-40) : [];
  } catch {
    return [];
  }
};

export default function ChatPanel(p: ChatPanelProps) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(() => load(p.storageKey));
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    try { sessionStorage.setItem(p.storageKey, JSON.stringify(messages.slice(-40))); } catch { /* storage unavailable */ }
  }, [messages, p.storageKey]);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [messages, busy, open]);
  useEffect(() => { if (open) setTimeout(() => inputRef.current?.focus(), 50); }, [open]);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [open]);

  const ask = async (q: string) => {
    const question = q.trim();
    if (!question || busy) return;
    const next = [...messages.filter((m) => !m.error), { role: 'user' as const, content: question }];
    setMessages(next);
    setText('');
    setBusy(true);
    try {
      const r = await p.send(next);
      setMessages((m) => [...m, { role: 'assistant', content: r.reply, tools: r.tools, links: r.links }]);
    } catch (e) {
      const msg = (e as { response?: { data?: { message?: string } }; message?: string }).response?.data?.message;
      setMessages((m) => [...m, { role: 'assistant', content: typeof msg === 'string' ? msg : 'Sorry, I couldn’t answer just now. Please try again.', error: true }]);
    } finally {
      setBusy(false);
    }
  };

  const go = (to: string) => {
    if (/^https?:\/\//.test(to)) window.open(to, '_blank', 'noopener');
    else { p.onNavigate(to); if (window.matchMedia('(max-width: 768px)').matches) setOpen(false); }
  };

  return (
    <>
      {!open && (
        <button type="button" onClick={() => setOpen(true)} aria-label={`Open ${p.title}`}
          className={`fixed bottom-5 right-5 z-[2400] flex h-14 w-14 items-center justify-center rounded-full bg-brand-700 text-white shadow-lg transition hover:bg-brand-800 focus:outline-none focus:ring-4 focus:ring-brand-200 ${p.launcherClass ?? ''}`}>
          <MessageCircle size={26} />
        </button>
      )}
      {open && (
        <section role="dialog" aria-label={p.title}
          className="fixed inset-0 z-[2500] flex flex-col bg-white tab:inset-auto tab:bottom-5 tab:right-5 tab:h-[min(640px,calc(100vh-2.5rem))] tab:w-[400px] tab:rounded-2xl tab:border tab:border-[#EAECF0] tab:shadow-2xl">
          <header className="flex items-center gap-3 border-b border-[#EAECF0] px-4 py-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700"><Bot size={20} /></span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-[#101828]">{p.title}</p>
              <p className="truncate text-xs text-[#667085]">{p.subtitle}</p>
            </div>
            {messages.length > 0 && (
              <button type="button" onClick={() => setMessages([])} disabled={busy} title="New conversation" aria-label="Start a new conversation"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#667085] hover:bg-[#F2F4F7]"><RotateCcw size={17} /></button>
            )}
            <button type="button" onClick={() => setOpen(false)} aria-label="Close chat" className="flex h-9 w-9 items-center justify-center rounded-lg text-[#667085] hover:bg-[#F2F4F7]"><X size={20} /></button>
          </header>

          <div className="flex-1 overflow-y-auto px-4 py-4" aria-live="polite">
            <div className="flex flex-col gap-3">
              <Bubble role="assistant"><Rich text={p.greeting} onLink={go} /></Bubble>
              {!messages.length && (
                <div className="flex flex-wrap gap-2">
                  {p.suggestions.map((s) => (
                    <button key={s} type="button" onClick={() => void ask(s)} className="rounded-full border border-[#D0D5DD] px-3 py-1.5 text-left text-xs text-[#344054] hover:border-brand-300 hover:bg-brand-50">{s}</button>
                  ))}
                </div>
              )}
              {messages.map((m, i) => (
                <Fragment key={i}>
                  <Bubble role={m.role} error={m.error}>
                    {m.role === 'user' ? <p className="whitespace-pre-wrap">{m.content}</p> : <Rich text={m.content} onLink={go} />}
                  </Bubble>
                  {m.links && m.links.length > 0 && (
                    <div className="flex flex-wrap gap-2 pl-1">
                      {m.links.map((l) => <button key={l.to + l.label} type="button" onClick={() => go(l.to)} className="rounded-lg border border-brand-200 bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-800 hover:bg-brand-100">{l.label}</button>)}
                    </div>
                  )}
                  {m.tools && m.tools.length > 0 && (
                    <p className="pl-1 text-[11px] text-[#98A2B3]">Looked up: {m.tools.map((t) => p.toolLabels?.[t] ?? t.replace(/_/g, ' ')).join(', ')}</p>
                  )}
                </Fragment>
              ))}
              {busy && <Bubble role="assistant"><TypingDots /></Bubble>}
              <div ref={end} />
            </div>
          </div>

          <form className="flex items-end gap-2 border-t border-[#EAECF0] p-3" onSubmit={(e) => { e.preventDefault(); void ask(text); }}>
            <textarea ref={inputRef} rows={1} value={text} maxLength={2000} onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void ask(text); } }}
              placeholder="Type a message…" aria-label="Message"
              className="max-h-32 min-h-[42px] flex-1 resize-none rounded-xl border border-[#D0D5DD] px-3 py-2.5 text-sm text-[#101828] outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-100" />
            <button type="submit" disabled={busy || !text.trim()} aria-label="Send"
              className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl bg-brand-700 text-white disabled:opacity-40"><Send size={18} /></button>
          </form>
          <p className="px-4 pb-2 text-center text-[10px] text-[#98A2B3]">AI can make mistakes. Check important details.</p>
        </section>
      )}
    </>
  );
}

function Bubble({ role, error, children }: { role: 'user' | 'assistant'; error?: boolean; children: ReactNode }) {
  return (
    <div className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm leading-6 ${role === 'user' ? 'self-end rounded-br-md bg-brand-700 text-white' : error ? 'self-start rounded-bl-md border border-[#FECDCA] bg-[#FEF3F2] text-[#B42318]' : 'self-start rounded-bl-md bg-[#F2F4F7] text-[#101828]'}`}>
      {children}
    </div>
  );
}

// ---------------------------------------------------------------------------
// A small, safe markdown subset: **bold**, `code`, [links](/path), lists, tables,
// headings. Everything is rendered as React text — never as HTML.
// ---------------------------------------------------------------------------

function inline(s: string, onLink: (to: string) => void, k: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\*\*([^*]+)\*\*|`([^`]+)`|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(s))) {
    if (m.index > last) out.push(s.slice(last, m.index));
    if (m[1]) out.push(<strong key={`${k}b${i}`}>{m[1]}</strong>);
    else if (m[2]) out.push(<code key={`${k}c${i}`} className="rounded bg-black/5 px-1 text-[0.9em]">{m[2]}</code>);
    else {
      const to = m[4];
      const safe = /^\/(?!\/)/.test(to) || /^https?:\/\//.test(to);
      out.push(safe
        ? <button key={`${k}l${i}`} type="button" onClick={() => onLink(to)} className="font-semibold text-brand-700 underline underline-offset-2 hover:text-brand-900">{m[3]}</button>
        : m[3]);
    }
    last = m.index + m[0].length;
    i++;
  }
  if (last < s.length) out.push(s.slice(last));
  return out;
}

export function Rich({ text, onLink }: { text: string; onLink: (to: string) => void }) {
  const lines = text.replace(/\r/g, '').split('\n');
  const blocks: ReactNode[] = [];
  for (let i = 0; i < lines.length; ) {
    const line = lines[i];
    if (/^\s*\|.*\|\s*$/.test(line)) {
      const rows: string[][] = [];
      while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) {
        if (!/^\s*\|[\s:|-]+\|\s*$/.test(lines[i])) rows.push(lines[i].trim().slice(1, -1).split('|').map((c) => c.trim()));
        i++;
      }
      blocks.push(
        <div key={i} className="my-1 overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <tbody>
              {rows.map((r, ri) => (
                <tr key={ri} className={ri === 0 ? 'font-semibold' : 'border-t border-black/10'}>
                  {r.map((c, ci) => <td key={ci} className="px-1.5 py-1 align-top">{inline(c, onLink, `t${i}${ri}${ci}`)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }
    if (/^\s*([-*•]|\d+\.)\s+/.test(line)) {
      const ordered = /^\s*\d+\./.test(line);
      const items: string[] = [];
      while (i < lines.length && /^\s*([-*•]|\d+\.)\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*([-*•]|\d+\.)\s+/, ''));
      const L = ordered ? 'ol' : 'ul';
      blocks.push(<L key={i} className={`my-1 flex flex-col gap-0.5 pl-5 ${ordered ? 'list-decimal' : 'list-disc'}`}>{items.map((it, j) => <li key={j}>{inline(it, onLink, `l${i}${j}`)}</li>)}</L>);
      continue;
    }
    if (/^#{1,4}\s+/.test(line)) {
      blocks.push(<p key={i} className="mt-1 font-semibold">{inline(line.replace(/^#{1,4}\s+/, ''), onLink, `h${i}`)}</p>);
      i++;
      continue;
    }
    if (line.trim()) blocks.push(<p key={i}>{inline(line, onLink, `p${i}`)}</p>);
    else if (blocks.length) blocks.push(<div key={i} className="h-1.5" />);
    i++;
  }
  return <div className="flex flex-col gap-0.5 break-words">{blocks}</div>;
}

/** The "typing…" bubble: three dots that bounce in turn. */
function TypingDots() {
  return (
    <span className="flex h-5 items-center gap-1 px-0.5" role="status" aria-label="Assistant is typing">
      {[0, 150, 300].map((delay) => (
        <span key={delay} className="h-2 w-2 rounded-full bg-[#98A2B3] animate-bounce motion-reduce:animate-pulse" style={{ animationDelay: `${delay}ms`, animationDuration: '1s' }} />
      ))}
    </span>
  );
}
