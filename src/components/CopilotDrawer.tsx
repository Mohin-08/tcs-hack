import React, { useState } from "react";
import { X, Sparkles, Send, ArrowUpRight, Loader2 } from "lucide-react";
import { api } from "../api";
import type { CopilotResponse, ViewId } from "../types";

interface Message {
  role: "user" | "assistant";
  text?: string;
  response?: CopilotResponse;
}

const STARTER_PROMPTS = [
  "Which promotions are blocked and why?",
  "What is the best promo for North Metro?",
  "Which SKUs have excess stock to clear?",
  "Show imputed inventory risks",
  "What are our strongest bundle pairs?",
  "Which campaigns need approval?",
];

export function CopilotDrawer({
  open,
  onClose,
  onNavigate,
}: {
  open: boolean;
  onClose: () => void;
  onNavigate: (view: ViewId, extra?: { recId?: string; campaignId?: string }) => void;
}) {
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      response: {
        headline: "AI Alignment Decision Assistant",
        summary:
          "Ask me about stockout risks, optimal offers by region or customer segment, bundle affinities, imputed inventory flags, or pending cross-functional approvals. All answers cite live processed data.",
        highlights: [],
        followUps: STARTER_PROMPTS.slice(0, 4),
      },
    },
  ]);

  if (!open) return null;

  async function ask(q: string) {
    const trimmed = q.trim();
    if (!trimmed || busy) return;
    setMessages((prev) => [...prev, { role: "user", text: trimmed }]);
    setInput("");
    setBusy(true);
    try {
      const res = await api.copilot(trimmed);
      setMessages((prev) => [...prev, { role: "assistant", response: res }]);
    } catch (e) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          response: {
            headline: "Unable to analyze right now",
            summary: e instanceof Error ? e.message : "Unknown error",
            highlights: [],
            followUps: [],
          },
        },
      ]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-slate-900/25 backdrop-blur-[1px]" onClick={onClose} />
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col bg-white shadow-2xl border-l border-slate-200 animate-slide-in">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 bg-slate-900 text-white">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-teal-500/20 border border-teal-400/40 flex items-center justify-center">
              <Sparkles className="h-4 w-4 text-teal-300" />
            </div>
            <div>
              <h2 className="text-sm font-semibold">Ask Alignment Planner</h2>
              <p className="text-[11px] text-slate-400">Live grounded Q&A over retail constraints</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
            aria-label="Close assistant"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/60">
          {messages.map((m, i) =>
            m.role === "user" ? (
              <div key={i} className="flex justify-end">
                <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-teal-700 text-white px-3.5 py-2 text-xs leading-relaxed">
                  {m.text}
                </div>
              </div>
            ) : (
              <div key={i} className="flex justify-start">
                <div className="w-full rounded-2xl rounded-bl-sm bg-white border border-slate-200 p-3.5 shadow-sm space-y-2.5">
                  <div className="text-xs font-bold text-slate-900">{m.response?.headline}</div>
                  <p className="text-xs text-slate-600 leading-relaxed">{m.response?.summary}</p>
                  {m.response?.highlights && m.response.highlights.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      {m.response.highlights.map((h, hi) => (
                        <div key={hi} className="rounded-lg bg-slate-50 border border-slate-200/80 p-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-800 leading-snug">{h.label}</span>
                            <span className="text-[11px] font-mono font-semibold text-teal-700 whitespace-nowrap">
                              {h.value}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">{h.detail}</div>
                          {h.action && (
                            <button
                              onClick={() => {
                                onNavigate(h.action!.view, {
                                  recId: h.action!.recId,
                                  campaignId: h.action!.campaignId,
                                });
                                onClose();
                              }}
                              className="mt-1.5 inline-flex items-center gap-0.5 text-[11px] font-semibold text-teal-700 hover:text-teal-900"
                            >
                              {h.action.label}
                              <ArrowUpRight className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                  {m.response?.followUps && m.response.followUps.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {m.response.followUps.map((f) => (
                        <button
                          key={f}
                          onClick={() => ask(f)}
                          className="text-[11px] px-2.5 py-1 rounded-full bg-teal-50 text-teal-800 border border-teal-100 hover:bg-teal-100 transition-colors"
                        >
                          {f}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )
          )}
          {busy && (
            <div className="flex items-center gap-2 text-xs text-slate-500 px-2">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-teal-600" />
              Evaluating inventory, margins, and history…
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            ask(input);
          }}
          className="border-t border-slate-200 bg-white p-3 flex items-center gap-2"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about risks, bundles, regions, or approvals…"
            className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-500"
          />
          <button
            type="submit"
            disabled={busy || !input.trim()}
            className="inline-flex items-center justify-center rounded-lg bg-teal-700 p-2 text-white hover:bg-teal-800 disabled:opacity-40 transition-colors"
            aria-label="Send question"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </aside>
    </div>
  );
}
