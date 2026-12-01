import React, { useEffect, useRef, useState } from "react";
import { AlertCircle, Bot, Send, Sparkles, User } from "lucide-react";
import { GlassCard } from "../components/GlassCard";
import { AI_ASSISTANT_PROMPTS, getPersonalAiReply } from "../data/appData";
import { apiAiChat } from "../services/api";
import { ChatMessage, PersonProfile } from "../types";

interface AIAssistantScreenProps {
  profile?: PersonProfile;
  initialPrompt?: string | null;
  onClearInitialPrompt?: () => void;
}

const EXTRA_PROMPTS = [
  "What are my daily calories & protein?",
  ...AI_ASSISTANT_PROMPTS,
];

export const AIAssistantScreen: React.FC<AIAssistantScreenProps> = ({
  profile,
  initialPrompt,
  onClearInitialPrompt,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      sender: "coach",
      text: `Hey${profile?.name ? ` ${profile.name}` : ""}! I'm your personal DOJO AI Assistant. Ask me about your daily calorie/protein targets, OpenCV posture checks, meal budgets, or exercise form.`,
      timestamp: "Just now",
    },
  ]);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const [personalized, setPersonalized] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || typing) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: "user",
      text: trimmed,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setTyping(true);

    try {
      const res = await apiAiChat({
        message: trimmed,
        history: messages.slice(-6).map((m) => ({ sender: m.sender, text: m.text })),
        profile_hint: profile ? { name: profile.name, goal: profile.goal } : undefined,
      });
      setPersonalized(res.personalized);
      const botMsg: ChatMessage = {
        id: `b-${Date.now() + 1}`,
        sender: "coach",
        text: res.text,
        steps: res.steps || undefined,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch {
      const reply = getPersonalAiReply(trimmed);
      const botMsg: ChatMessage = {
        id: `b-${Date.now() + 1}`,
        sender: "coach",
        text: reply.text,
        steps: reply.steps,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      };
      setMessages((prev) => [...prev, botMsg]);
    } finally {
      setTyping(false);
    }
  };

  useEffect(() => {
    if (initialPrompt) {
      sendMessage(initialPrompt);
      onClearInitialPrompt?.();
    }
  }, [initialPrompt]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, typing]);

  return (
    <div className="flex flex-col h-full px-4 pt-4 pb-4 bg-[#F5F7FA]">
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-3">
          <div className="relative w-10 h-10 rounded-2xl bg-blue-50 border border-blue-200 flex items-center justify-center">
            <Bot className="w-5 h-5 text-blue-600" />
            <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
          </div>
          <div>
            <h1 className="text-base font-extrabold text-slate-900 flex items-center gap-1.5">
              Personal AI Assistant
              <Sparkles className="w-4 h-4 text-blue-600" />
            </h1>
            <p className="text-xs text-slate-500">24/7 app, workout &amp; nutrition guide</p>
          </div>
        </div>

        {personalized && (
          <span className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-semibold text-emerald-700">
            Profile Synced
          </span>
        )}
      </div>

      {/* Disclaimer */}
      <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-800 mb-3">
        <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
        <span>General fitness guidance only — not medical advice.</span>
      </div>

      {/* Chat Messages */}
      <div className="flex-1 overflow-y-auto no-scrollbar space-y-3 pr-1">
        {messages.map((m) => {
          const isUser = m.sender === "user";
          return (
            <div key={m.id} className={`flex gap-2 ${isUser ? "justify-end" : "justify-start"}`}>
              {!isUser && (
                <div className="w-7 h-7 rounded-full bg-blue-50 border border-blue-200 flex items-center justify-center shrink-0 mt-1">
                  <Bot className="w-3.5 h-3.5 text-blue-600" />
                </div>
              )}

              <div
                className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                  isUser
                    ? "bg-blue-600 text-white font-medium rounded-br-sm shadow-sm"
                    : "bg-white border border-slate-200 text-slate-800 rounded-bl-sm shadow-sm"
                }`}
              >
                <p>{m.text}</p>
                {m.steps && m.steps.length > 0 && (
                  <ol className="mt-2 space-y-1.5 list-decimal list-inside text-slate-700">
                    {m.steps.map((s, idx) => (
                      <li key={idx}>{s}</li>
                    ))}
                  </ol>
                )}
                <p className={`text-[9px] mt-1.5 ${isUser ? "text-blue-100" : "text-slate-400"}`}>
                  {m.timestamp}
                </p>
              </div>

              {isUser && (
                <div className="w-7 h-7 rounded-full bg-slate-200 flex items-center justify-center shrink-0 mt-1">
                  <User className="w-3.5 h-3.5 text-slate-600" />
                </div>
              )}
            </div>
          );
        })}

        {typing && (
          <div className="flex gap-2 justify-start">
            <div className="w-7 h-7 rounded-full bg-blue-50 border border-blue-200 flex items-center justify-center shrink-0">
              <Bot className="w-3.5 h-3.5 text-blue-600" />
            </div>
            <div className="rounded-2xl px-3.5 py-2.5 bg-white border border-slate-200 text-xs text-slate-400">
              Thinking…
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Quick Prompts */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar py-2.5">
        {EXTRA_PROMPTS.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => sendMessage(p)}
            className="shrink-0 px-3 py-1.5 rounded-full bg-white border border-slate-200 text-[11px] font-medium text-slate-700 hover:border-blue-400 hover:text-blue-600 transition-colors"
          >
            {p}
          </button>
        ))}
      </div>

      {/* Input Bar */}
      <GlassCard className="p-1.5 flex items-center gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && sendMessage(input)}
          placeholder="Ask about calories, workouts, meals, OpenCV..."
          className="flex-1 bg-transparent px-3 py-2 text-xs text-slate-900 placeholder-slate-400 outline-none"
        />
        <button
          type="button"
          disabled={typing}
          onClick={() => sendMessage(input)}
          aria-label="Send message"
          className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center hover:bg-blue-700 transition-colors shrink-0 disabled:opacity-50"
        >
          <Send className="w-4 h-4" />
        </button>
      </GlassCard>
    </div>
  );
};
