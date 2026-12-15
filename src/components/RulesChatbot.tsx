import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, Check, ChevronDown, ChevronUp, RotateCcw, Send, Share2, Users, X } from 'lucide-react';
import { GameFormat } from '../game/cards';
import { LanSharedChatItem } from '../game/lanTypes';
import { answerRulesFallback, FAQ_ITEMS } from '../game/rulesKnowledge';

interface ChatMessage {
  id: number;
  role: 'user' | 'model';
  text: string;
  questionForShare?: string;
  followUps?: string[];
}

interface RulesChatbotProps {
  open: boolean;
  onClose: () => void;
  onTriggerSecretVideo?: () => void;
  resetToken?: number;
  context: {
    screen: 'start' | 'game';
    format: GameFormat;
    playerCount: number;
  };
  lanRoom?: {
    code: string;
    myPlayerId: string;
    sharedChat: LanSharedChatItem[];
    onShareToRoom: (question: string, answer: string) => void;
  } | null;
}

function renderInlineFormatted(line: string): React.ReactNode[] {
  const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-bold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="font-mono-num text-[12px] px-1 py-0.5 rounded bg-black/35 text-amber-200"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function FormattedMessage({ text }: { text: string }) {
  const lines = text.split('\n');
  return (
    <div className="space-y-1.5 text-sm leading-relaxed">
      {lines.map((raw, idx) => {
        const line = raw.trim();
        if (!line) return <div key={idx} className="h-1" />;
        if (line.startsWith('- ') || line.startsWith('* ')) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="text-amber-400 font-bold mt-0.5">•</span>
              <span>{renderInlineFormatted(line.slice(2))}</span>
            </div>
          );
        }
        return <p key={idx}>{renderInlineFormatted(line)}</p>;
      })}
    </div>
  );
}

export default function RulesChatbot({
  open,
  onClose,
  onTriggerSecretVideo,
  resetToken = 0,
  context,
  lanRoom,
}: RulesChatbotProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [activeTab, setActiveTab] = useState<'personal' | 'room'>('personal');
  const [showFaqDrawer, setShowFaqDrawer] = useState(false);
  const [sharedIds, setSharedIds] = useState<Record<number, boolean>>({});
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const nextIdRef = useRef(1);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const roomScrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!lanRoom && activeTab === 'room') {
      setActiveTab('personal');
    }
  }, [activeTab, lanRoom]);

  useEffect(() => {
    if (resetToken > 0) {
      setMessages([]);
      setSharedIds({});
      setShowFaqDrawer(false);
      setActiveTab('personal');
      setInput('');
      setLoading(false);
    }
  }, [resetToken]);

  useEffect(() => {
    if (open) {
      window.setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, open]);

  useEffect(() => {
    if (scrollRef.current && activeTab === 'personal') {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading, showFaqDrawer, activeTab]);

  useEffect(() => {
    if (roomScrollRef.current && activeTab === 'room') {
      roomScrollRef.current.scrollTop = roomScrollRef.current.scrollHeight;
    }
  }, [lanRoom?.sharedChat.length, activeTab]);

  const sendQuestion = async (rawQuestion: string, shareToRoomAfter = false) => {
    const trimmed = rawQuestion.trim();
    if (!trimmed || loading) return;

    // Hidden Easter Egg: typing "Absolute Zero" plays full-screen secret video and resets FAQ
    if (trimmed.toLowerCase() === 'absolute zero') {
      setMessages([]);
      setSharedIds({});
      setInput('');
      setShowFaqDrawer(false);
      setActiveTab('personal');
      onClose();
      onTriggerSecretVideo?.();
      return;
    }

    const userMsg: ChatMessage = {
      id: nextIdRef.current++,
      role: 'user',
      text: trimmed,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setShowFaqDrawer(false);
    setInput('');
    setLoading(true);

    let replyText = '';
    let followUps: string[] = [];

    const isOutOfScopeReply = (text: string) =>
      /\*\*Outside Tutor Scope:\*\*|outside (the game|its scope|tutor scope)/i.test(text);

    try {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        const local = answerRulesFallback(trimmed, context);
        replyText = local.reply;
        followUps = local.followUps;
      } else {
        const controller = new AbortController();
        const timeoutId = window.setTimeout(() => controller.abort(), 9000);
        try {
          const res = await fetch('/api/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
              messages: nextHistory.map((m) => ({ role: m.role, text: m.text })),
              context,
            }),
          });

          const data = (await res.json()) as {
            reply?: string;
            followUps?: string[];
          };

          if (!res.ok || !data.reply) {
            const local = answerRulesFallback(trimmed, context);
            replyText = local.reply;
            followUps = local.followUps;
          } else {
            replyText = data.reply;
            if (isOutOfScopeReply(replyText)) {
              followUps = [];
            } else if (Array.isArray(data.followUps)) {
              followUps = data.followUps;
            } else {
              followUps = answerRulesFallback(trimmed, context).followUps;
            }
          }
        } finally {
          window.clearTimeout(timeoutId);
        }
      }
    } catch {
      const local = answerRulesFallback(trimmed, context);
      replyText = local.reply;
      followUps = local.followUps;
    } finally {
      setLoading(false);
    }

    if (isOutOfScopeReply(replyText)) {
      followUps = [];
    }

    const modelId = nextIdRef.current++;
    setMessages((prev) => [
      ...prev,
      {
        id: modelId,
        role: 'model',
        text: replyText,
        questionForShare: trimmed,
        followUps,
      },
    ]);

    if (shareToRoomAfter && lanRoom) {
      lanRoom.onShareToRoom(trimmed, replyText);
      setSharedIds((prev) => ({ ...prev, [modelId]: true }));
    }
  };

  if (!open) return null;

  const isLatestModelAnswered =
    !loading && messages.length > 0 && messages[messages.length - 1].role === 'model';
  const sharedCount = lanRoom?.sharedChat.length ?? 0;

  return (
    <>
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 z-[58] bg-black/55 backdrop-blur-[2px] sm:bg-black/25"
      />
      <aside
        role="dialog"
        aria-label="Rules and Math Tutor"
        className="fixed inset-x-2 bottom-2 sm:inset-auto sm:bottom-4 sm:right-4 z-[60] sm:w-[460px] md:w-[500px] h-[min(640px,calc(100dvh-1.25rem))] rounded-2xl bg-[#0a291f]/95 backdrop-blur-md border border-white/20 shadow-[0_24px_60px_rgba(0,0,0,0.65)] flex flex-col overflow-hidden pb-[env(safe-area-inset-bottom)] animate-panel-in"
      >
      {/* Header */}
      <div className="px-4 py-2.5 bg-[#071f17] border-b border-white/15 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <BookOpen className="w-4 h-4 text-amber-400 shrink-0" />
          <div className="min-w-0">
            <h2 className="font-display font-bold text-base text-white truncate">
              Rules &amp; Math Tutor
            </h2>
            <p className="text-[11px] text-slate-300 truncate">
              {lanRoom
                ? `Available on all devices · Room ${lanRoom.code}`
                : 'Works on all devices · Calculus card rules'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {activeTab === 'personal' && messages.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => setShowFaqDrawer((s) => !s)}
                className={`min-h-[44px] px-2.5 py-1.5 rounded-xl text-xs font-semibold border inline-flex items-center gap-1 ${
                  showFaqDrawer
                    ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                    : 'bg-white/10 border-white/15 text-slate-200 hover:bg-white/15'
                }`}
              >
                <span>FAQ</span>
                {showFaqDrawer ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMessages([]);
                  setSharedIds({});
                  setShowFaqDrawer(false);
                }}
                title="Clear conversation"
                aria-label="Clear conversation"
                className="min-w-[44px] min-h-[44px] rounded-xl text-slate-300 hover:text-white hover:bg-white/10 flex items-center justify-center"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Rules Tutor"
            className="min-w-[44px] min-h-[44px] rounded-xl text-slate-300 hover:text-white hover:bg-white/10 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* LAN Shared Room Q&A Switcher */}
      {lanRoom && (
        <div className="px-3 py-2 bg-[#082219] border-b border-white/15 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('personal')}
            className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold transition-all active:scale-[0.98] ${
              activeTab === 'personal'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-white/10 text-slate-200 hover:bg-white/15'
            }`}
          >
            Ask Tutor
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('room')}
            className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] ${
              activeTab === 'room'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-white/10 text-slate-200 hover:bg-white/15'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Shared Room Q&amp;A ({sharedCount})
          </button>
        </div>
      )}

      {/* Collapsible FAQ Drawer when conversation is active */}
      {activeTab === 'personal' && messages.length > 0 && showFaqDrawer && (
        <div className="max-h-64 overflow-y-auto overscroll-contain px-4 py-3 bg-[#082219] border-b border-white/15 space-y-2">
          <div className="text-xs font-semibold text-amber-300">Frequently Asked Questions</div>
          {FAQ_ITEMS.slice(0, 6).map((item) => (
            <button
              key={item.id}
              type="button"
              disabled={loading}
              onClick={() => void sendQuestion(item.question)}
              className="w-full min-h-[44px] text-left px-3.5 py-2.5 rounded-xl bg-[#0d3528] hover:bg-[#114534] active:scale-[0.99] border border-white/15 text-xs font-bold text-amber-100 transition-all"
            >
              {item.question}
            </button>
          ))}
        </div>
      )}

      {/* Room Shared Q&A Feed */}
      {lanRoom && activeTab === 'room' ? (
        <>
          <div ref={roomScrollRef} className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-3">
            {lanRoom.sharedChat.length === 0 ? (
              <div className="rounded-xl bg-white/5 border border-white/10 p-4 text-sm text-slate-200 leading-relaxed space-y-2">
                <p>
                  No shared Q&amp;As in Room <strong className="font-mono-num text-amber-300">{lanRoom.code}</strong> yet.
                </p>
                <p className="text-xs text-slate-300">
                  Ask a rule question below to answer and share it directly with every player&apos;s device in this room,
                  or tap <strong>Share with Room</strong> on any answer in Ask Tutor.
                </p>
              </div>
            ) : (
              lanRoom.sharedChat.map((item) => {
                const isMine = item.senderPlayerId === lanRoom.myPlayerId;
                return (
                  <div
                    key={item.id}
                    className="rounded-2xl bg-[#0e392b] border border-white/15 p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] text-amber-300 font-semibold">
                      <span>
                        {item.senderName} {isMine ? '(You)' : ''} asked
                      </span>
                    </div>
                    <div className="text-sm font-bold text-white leading-snug">{item.question}</div>
                    <div className="pt-1 border-t border-white/10 text-slate-100">
                      <FormattedMessage text={item.answer} />
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!input.trim() || loading) return;
              void sendQuestion(input, true);
            }}
            className="p-3 bg-[#071f17] border-t border-white/15 flex items-center gap-2"
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`Ask & share with Room ${lanRoom.code}…`}
              maxLength={300}
              className="flex-1 min-w-0 min-h-[44px] px-3.5 py-2.5 rounded-xl bg-black/35 border border-white/15 text-base sm:text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-amber-400"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Ask and share with room"
              className="min-w-[44px] min-h-[44px] px-3.5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.96] disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-bold text-sm inline-flex items-center justify-center gap-1.5 shrink-0 transition-all"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </>
      ) : (
        <>
          {/* Personal Messages Area */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-3">
            {messages.length === 0 ? (
              <div className="space-y-3">
                <div className="rounded-xl bg-white/5 border border-white/10 p-3.5 text-sm text-slate-200 leading-relaxed">
                  Ask me anything about <strong className="text-white">| Zero |</strong>—including every card type
                  (Numbers, Operations, Functions, Calculus, Complex, Chaos, and Specials), curses like{' '}
                  <strong className="text-white">∫</strong> and <strong className="text-white">Δ</strong>, or match
                  strategy.
                </div>
                <div className="space-y-2">
                  <span className="block text-xs font-semibold text-slate-300">
                    Frequently Asked Questions
                  </span>
                  {FAQ_ITEMS.slice(0, 6).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      disabled={loading}
                      onClick={() => void sendQuestion(item.question)}
                      className="w-full min-h-[44px] text-left rounded-xl bg-[#0d3528]/90 hover:bg-[#124837] active:scale-[0.99] border border-white/15 px-3.5 py-2.5 text-xs font-bold text-amber-100 transition-all"
                    >
                      {item.question}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m, idx) => (
                <div key={m.id} className="space-y-2">
                  <div className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 ${
                        m.role === 'user'
                          ? 'bg-amber-500 text-slate-950 font-medium text-sm'
                          : 'bg-[#0e392b] border border-white/15 text-slate-100'
                      }`}
                    >
                      {m.role === 'user' ? (
                        <p className="text-sm leading-snug whitespace-pre-wrap">{m.text}</p>
                      ) : (
                        <div className="space-y-2">
                          <FormattedMessage text={m.text} />
                          {lanRoom && m.questionForShare && (
                            <div className="pt-1.5 border-t border-white/10 flex justify-end">
                              <button
                                type="button"
                                disabled={Boolean(sharedIds[m.id])}
                                onClick={() => {
                                  lanRoom.onShareToRoom(m.questionForShare!, m.text);
                                  setSharedIds((prev) => ({ ...prev, [m.id]: true }));
                                }}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors ${
                                  sharedIds[m.id]
                                    ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200 cursor-default'
                                    : 'bg-white/10 hover:bg-white/15 border-white/15 text-amber-200'
                                }`}
                              >
                                {sharedIds[m.id] ? (
                                  <>
                                    <Check className="w-3 h-3" />
                                    Shared to Room
                                  </>
                                ) : (
                                  <>
                                    <Share2 className="w-3 h-3" />
                                    Share with Room
                                  </>
                                )}
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Follow-up questions appear ONLY after the previous question has been answered */}
                  {isLatestModelAnswered &&
                    idx === messages.length - 1 &&
                    m.followUps &&
                    m.followUps.length > 0 && (
                      <div className="pl-1 space-y-1.5">
                        <span className="block text-[11px] font-semibold text-slate-300">
                          Follow-up questions
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {m.followUps.map((fq) => (
                            <button
                              key={fq}
                              type="button"
                              onClick={() => void sendQuestion(fq)}
                              className="min-h-[44px] text-left px-3.5 py-2 rounded-xl bg-[#0d3528] hover:bg-[#124837] active:scale-[0.98] border border-amber-400/35 text-xs font-semibold text-amber-100 transition-all"
                            >
                              ↳ {fq}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                </div>
              ))
            )}

            {loading && (
              <div className="flex justify-start">
                <div className="rounded-2xl px-3.5 py-2.5 bg-[#0e392b] border border-white/15 text-xs font-semibold text-amber-300">
                  Thinking…
                </div>
              </div>
            )}
          </div>

          {/* Input Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendQuestion(input);
            }}
            className="p-3 bg-[#071f17] border-t border-white/15 flex items-center gap-2"
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about ln, sin/cos, ⌊x⌋, ∫ (+e), d/dx…"
              maxLength={600}
              className="flex-1 min-w-0 min-h-[44px] px-3.5 py-2.5 rounded-xl bg-black/35 border border-white/15 text-base sm:text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-amber-400"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send question"
              className="min-w-[44px] min-h-[44px] px-3.5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.96] disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-bold text-sm inline-flex items-center justify-center gap-1.5 shrink-0 transition-all"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </>
      )}
      </aside>
    </>
  );
}
