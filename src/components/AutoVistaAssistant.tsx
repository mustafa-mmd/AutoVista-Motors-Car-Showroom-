import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, MessageSquare, Send, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { SEED_CARS } from '../data/cars.ts';
import { Link } from '../lib/router.tsx';
import { calculateEmi, formatCurrency, getDefaultChatEndpoint } from '../lib/utils.ts';
import type { ChatActionLink, ChatMessage } from '../types/index.ts';

const SUGGESTED_PROMPTS = [
  'Show SUVs under $30k',
  'Check open slots tomorrow',
  'Calculate EMI for $54000',
  'Search Honda Civic RS',
];

async function runLocalAssistantTools(
  userText: string,
): Promise<{ content: string; links: ChatActionLink[] }> {
  const lower = userText.toLowerCase();

  // 1. Live Calendar Availability Check (`check_test_drive`)
  if (lower.includes('availability') || lower.includes('open slot') || lower.includes('slots')) {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    const tomorrow = d.toISOString().split('T')[0];
    const idMatch = userText.match(/AV-\d{3}/i);
    const carId = idMatch ? idMatch[0].toUpperCase() : 'AV-002';

    try {
      const res = await fetch(
        `/api/availability?date=${encodeURIComponent(tomorrow)}&carId=${encodeURIComponent(carId)}`,
      );
      if (res.ok) {
        const data = (await res.json()) as {
          date: string;
          totalAvailable: number;
          slots: { slot: string; available: boolean }[];
        };
        const openLabels = data.slots
          .filter((s) => s.available)
          .slice(0, 5)
          .map((s) => s.slot)
          .join(', ');
        return {
          content: `For ${carId} tomorrow (${data.date}), ${data.totalAvailable} test drive slots are open: ${openLabels}${data.totalAvailable > 5 ? ', and more' : ''}.`,
          links: [
            { label: `Book ${carId}`, href: `/test-drive?car=${carId}` },
            { label: 'View All Cars', href: '/cars' },
          ],
        };
      }
    } catch {
      // Fall through to booking prompt
    }
  }

  // 2. Web Research Search (`web_search`)
  if (
    lower.includes('search') ||
    lower.includes('review') ||
    lower.includes('research') ||
    lower.includes('reliability')
  ) {
    const cleaned = userText.replace(/^(search|research)\s+/i, '').trim();
    try {
      const res = await fetch('/api/research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: cleaned || userText }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          summary: string;
          relatedCars: { id: string; make: string; model: string }[];
        };
        return {
          content: data.summary,
          links: [
            ...(data.relatedCars ?? []).slice(0, 2).map((c) => ({
              label: `View ${c.make} ${c.model}`,
              href: `/cars/${c.id}`,
            })),
            { label: 'Open Compare & Research', href: '/compare' },
          ],
        };
      }
    } catch {
      // Continue to fallback
    }
  }

  // 3. Test Drive Booking intent (`book_test_drive`)
  if (lower.includes('test drive') || lower.includes('book') || lower.includes('appointment')) {
    return {
      content:
        'You can check live calendar availability and reserve a private test drive in three quick steps—complete with a Google Calendar invite and downloadable .ics confirmation.',
      links: [{ label: 'Open Test Drive Booking', href: '/test-drive' }],
    };
  }

  // 4. Precision Calculator (`calculator`)
  if (
    lower.includes('emi') ||
    lower.includes('finance') ||
    lower.includes('loan') ||
    lower.includes('calculate') ||
    lower.includes('monthly')
  ) {
    const priceMatch = userText.replace(/,/g, '').match(/\$?(\d{4,6})/);
    const kMatch = lower.match(/\$?\s*(\d{2,3})\s*k/);
    const targetPrice = priceMatch
      ? Number(priceMatch[1])
      : kMatch
        ? Number(kMatch[1]) * 1000
        : 49500;
    const sample = calculateEmi(targetPrice, Math.round(targetPrice * 0.2), 6.49, 60);
    return {
      content: `For ${formatCurrency(targetPrice)} with 20% down (${formatCurrency(Math.round(targetPrice * 0.2))}) at 6.49% APR over 60 months, the estimated payment is ${formatCurrency(sample.monthlyPayment)}/month (${formatCurrency(sample.totalInterest)} total interest).`,
      links: [
        { label: 'Open Calculators', href: '/finance' },
        { label: 'Compare Terms', href: '/finance' },
      ],
    };
  }

  // 5. Inventory lookup (`read: sheet`)
  if (
    lower.includes('suv') &&
    (lower.includes('30k') || lower.includes('30,000') || lower.includes('under'))
  ) {
    const matches = SEED_CARS.filter((c) => c.bodyType === 'SUV' && c.price <= 30000);
    if (matches.length > 0) {
      const list = matches
        .map((c) => `${c.id} ${c.year} ${c.make} ${c.model} (${formatCurrency(c.price)})`)
        .join(', ');
      return {
        content: `Available certified SUVs under $30,000: ${list}. Both include our 210-point inspection and 7-day return guarantee.`,
        links: [
          ...matches.map((c) => ({ label: `View ${c.make} ${c.model}`, href: `/cars/${c.id}` })),
          { label: 'Filter All SUVs', href: '/cars?bodyType=SUV&maxPrice=30000' },
        ],
      };
    }
  }

  if (
    lower.includes('electric') ||
    lower.includes('ev') ||
    lower.includes('tesla')
  ) {
    const evs = SEED_CARS.filter((c) => c.fuel === 'Electric');
    const summary = evs
      .map((c) => `${c.id} ${c.year} ${c.make} ${c.model} (${formatCurrency(c.price)})`)
      .join(', ');
    return {
      content: `Electric vehicles in our showroom: ${summary}. Every EV includes certified battery health verification.`,
      links: [
        ...evs.map((c) => ({ label: `Inspect ${c.make} ${c.model}`, href: `/cars/${c.id}` })),
        { label: 'Browse Electric', href: '/cars?bodyType=Electric' },
      ],
    };
  }

  if (
    lower.includes('hours') ||
    lower.includes('address') ||
    lower.includes('location') ||
    lower.includes('where')
  ) {
    return {
      content:
        'Visit us at 8420 Sunset Boulevard, West Hollywood, CA 90069. Open Monday–Saturday 9:00 AM–8:00 PM, and Sunday 11:00 AM–6:00 PM.',
      links: [{ label: 'Contact & Map', href: '/contact' }],
    };
  }

  const budgetMatch = lower.match(/\$?\s*(\d{2,3})\s*k/);
  if (budgetMatch) {
    const max = Number(budgetMatch[1]) * 1000;
    const found = SEED_CARS.filter((c) => c.price <= max && c.status !== 'Sold').slice(0, 3);
    if (found.length > 0) {
      return {
        content: `Top available matches under ${formatCurrency(max)}: ${found.map((c) => `${c.make} ${c.model} (${formatCurrency(c.price)})`).join(', ')}.`,
        links: [
          ...found.map((c) => ({ label: `${c.make} ${c.model}`, href: `/cars/${c.id}` })),
          { label: `Filter Under ${formatCurrency(max)}`, href: `/cars?maxPrice=${max}` },
        ],
      };
    }
  }

  return {
    content: `I can browse our ${SEED_CARS.length}-vehicle inventory, check tomorrow’s live calendar slots, search vehicle reviews, calculate EMI payments, or send you to our booking form.`,
    links: [
      { label: 'Browse Inventory', href: '/cars' },
      { label: 'Compare & Research', href: '/compare' },
      { label: 'Book Test Drive', href: '/test-drive' },
    ],
  };
}

export function AutoVistaAssistant() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'Welcome to AutoVista Motors. Ask me to find cars, check open test drive slots, calculate EMI payments, or research any model.',
      timestamp: new Date().toISOString(),
    },
  ]);

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, open]);

  const streamAssistantText = (fullText: string, links?: ChatActionLink[]) => {
    const messageId = `ast-${Date.now()}`;
    const words = fullText.split(' ');
    let idx = 0;

    setMessages((prev) => [
      ...prev,
      { id: messageId, role: 'assistant', content: '', timestamp: new Date().toISOString() },
    ]);

    const interval = setInterval(() => {
      idx += 2;
      const slice = words.slice(0, idx).join(' ');
      const done = idx >= words.length;

      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId
            ? { ...m, content: done ? fullText : slice, links: done ? links : undefined }
            : m,
        ),
      );

      if (done) {
        clearInterval(interval);
        setStreaming(false);
      }
    }, 28);
  };

  const sendMessage = async (textToSend?: string) => {
    const trimmed = (textToSend ?? input).trim();
    if (!trimmed || streaming) return;

    setInput('');
    setStreaming(true);

    const userMsg: ChatMessage = {
      id: `usr-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);

    const endpoint = getDefaultChatEndpoint();
    if (endpoint) {
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: trimmed, history: messages.slice(-6) }),
        });
        if (res.ok) {
          const data = await res.json();
          const reply =
            typeof data.reply === 'string'
              ? data.reply
              : typeof data.message === 'string'
                ? data.message
                : typeof data.output === 'string'
                  ? data.output
                  : '';
          if (reply) {
            streamAssistantText(reply, Array.isArray(data.links) ? data.links : undefined);
            return;
          }
        }
      } catch {
        // Fall through to local tool-backed assistant
      }
    }

    const result = await runLocalAssistantTools(trimmed);
    setTimeout(() => streamAssistantText(result.content, result.links), 140);
  };

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end">
      <AnimatePresence>
        {open && (
          <motion.section
            role="dialog"
            aria-label="AutoVista Assistant"
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.96 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="mb-3 w-[calc(100vw-2.5rem)] sm:w-96 h-[510px] max-h-[75vh] rounded-2xl glass-overlay shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-sm font-semibold text-white">
                  AutoVista Assistant
                </h2>
                <p className="text-xs text-zinc-400">Inventory, calendar, research & finance</p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close assistant"
                className="h-8 w-8 rounded-lg flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div
              ref={scrollRef}
              data-lenis-prevent
              className="flex-1 overflow-y-auto p-4 space-y-4"
            >
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-sm leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-[#E11D2E] text-white'
                        : 'bg-white/[0.06] text-zinc-200 border border-white/[0.06]'
                    }`}
                  >
                    {msg.content || <span className="text-zinc-400">Checking…</span>}
                  </div>
                  {msg.links && msg.links.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5 max-w-[92%]">
                      {msg.links.map((link) => (
                        <Link
                          key={link.href + link.label}
                          href={link.href}
                          onClick={() => setOpen(false)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-white/15 bg-white/[0.04] hover:border-[#E11D2E] text-xs text-zinc-200 hover:text-white transition-colors"
                        >
                          {link.label}
                          <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div
              data-lenis-prevent
              className="px-4 pb-2 flex gap-1.5 overflow-x-auto no-scrollbar"
            >
              {SUGGESTED_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={streaming}
                  onClick={() => sendMessage(prompt)}
                  className="shrink-0 whitespace-nowrap px-3 py-1.5 rounded-lg border border-white/12 bg-white/[0.03] hover:border-[#E11D2E]/60 hover:text-white text-xs text-zinc-300 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {prompt}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage();
              }}
              className="p-3 border-t border-white/[0.08] flex items-center gap-2"
            >
              <input
                type="text"
                aria-label="Message AutoVista Assistant"
                placeholder="Ask about cars, slots, EMI, or specs…"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                className="flex-1 h-10 rounded-lg bg-[#0B0B0F] border border-white/12 px-3 text-sm text-white placeholder:text-zinc-500 focus-visible:outline-none focus-visible:border-[#E11D2E]"
              />
              <button
                type="submit"
                disabled={streaming || !input.trim()}
                aria-label="Send message"
                className="h-10 w-10 rounded-lg bg-[#E11D2E] hover:bg-[#C81726] disabled:opacity-40 text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </motion.section>
        )}
      </AnimatePresence>

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={open ? 'Minimize AutoVista Assistant' : 'Open AutoVista Assistant'}
        className="h-13 px-5 rounded-full bg-[#E11D2E] hover:bg-[#C81726] text-white shadow-[0_12px_32px_-8px_rgba(225,29,46,0.75)] inline-flex items-center gap-2.5 text-sm font-medium transition-transform hover:-translate-y-0.5 cursor-pointer"
      >
        {open ? <X className="h-4 w-4" /> : <MessageSquare className="h-4 w-4" />}
        <span className="hidden sm:inline whitespace-nowrap">AutoVista Assistant</span>
      </button>
    </div>
  );
}
