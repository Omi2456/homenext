"use client";

import { useEffect, useState } from "react";
import { saveHomeNeed } from "@/components/MyHomePanel";
import { recordLocalEvent } from "@/lib/localEvents";

type ChatMessage = { role: "user" | "assistant"; content: string };
type SuggestedTask = { title: string; category: string; note: string };

const CHAT_STORAGE_KEY = "homenext.chat.v1";

function readSavedMessages(): ChatMessage[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CHAT_STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is ChatMessage =>
      item && (item.role === "user" || item.role === "assistant") && typeof item.content === "string"
    ).slice(-30);
  } catch { return []; }
}

const STARTERS = [
  "I have a few household tasks I keep postponing.",
  "Help me organise what needs attention this month.",
  "Nothing urgent, I just want to plan ahead.",
];

function dateAfter(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function HouseholdChatAssistant({ openTasks, onBackToMain }: { openTasks: string[]; onBackToMain: () => void }) {
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    const saved = readSavedMessages();
    return saved.length ? saved : [
      { role: "assistant", content: "Hi! I'm your HomeNext household assistant. Tell me what's on your mind — a task you've been postponing, something you'd like to plan, or simply that everything is fine." },
    ];
  });
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [suggestedTask, setSuggestedTask] = useState<SuggestedTask | null>(null);
  const [reminder, setReminder] = useState("15");
  const [saved, setSaved] = useState(false);
  const [showTaskForm, setShowTaskForm] = useState(false);
  const [taskTitle, setTaskTitle] = useState("");
  const [taskCategory, setTaskCategory] = useState("Cleaning");
  const [taskNote, setTaskNote] = useState("");
  const [taskReminder, setTaskReminder] = useState("15");

  useEffect(() => {
    try { window.localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(messages.slice(-30))); } catch { /* Chat history is optional if browser storage is unavailable. */ }
  }, [messages]);

  const addTaskFromChat = () => {
    const cleanTitle = taskTitle.trim();
    if (!cleanTitle) return;
    const revisitDate = taskReminder === "later" ? "" : dateAfter(Number(taskReminder));
    const ok = saveHomeNeed({ title: cleanTitle, category: taskCategory, nextStep: taskNote.trim() || "Decide when you would like to take care of this.", revisitDate });
    if (!ok) { setError("Could not save this task on this device. Please check browser storage settings."); return; }
    recordLocalEvent("need_saved");
    window.dispatchEvent(new Event("homenext:needs-updated"));
    setMessages((current) => [...current, { role: "assistant", content: `Saved “${cleanTitle}” to My Home. You can revisit it whenever you choose.` }]);
    setTaskTitle(""); setTaskNote(""); setTaskCategory("Cleaning"); setTaskReminder("15"); setShowTaskForm(false); setError(""); setSaved(true);
  };

  const clearConversation = () => {
    const initial: ChatMessage[] = [{ role: "assistant", content: "Conversation cleared. What would you like help organising around your home?" }];
    setMessages(initial);
    setSuggestedTask(null);
    setError("");
  };

  const send = async (text: string) => {
    const clean = text.trim();
    if (!clean || loading) return;
    const next = [...messages, { role: "user" as const, content: clean }];
    setMessages(next);
    setInput("");
    setLoading(true);
    setError("");
    setSuggestedTask(null);
    setSaved(false);
    recordLocalEvent("chat_message_sent");
    try {
      const response = await fetch("/api/household-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next.slice(-8), openTasks: openTasks.slice(0, 8) }),
      });
      const body = await response.json() as { reply?: string; suggestedTask?: SuggestedTask | null; error?: string };
      if (!response.ok || !body.reply) {
        setError(body.error || "I couldn't respond just now. Please try again.");
        return;
      }
      setMessages((current) => [...current, { role: "assistant", content: body.reply! }]);
      setSuggestedTask(body.suggestedTask ?? null);
      recordLocalEvent("chat_reply_received");
    } catch {
      setError("Connection issue. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const saveSuggestion = () => {
    if (!suggestedTask) return;
    const revisitDate = reminder === "later" ? "" : dateAfter(Number(reminder));
    const ok = saveHomeNeed({
      title: suggestedTask.title,
      category: suggestedTask.category,
      nextStep: suggestedTask.note || "Added from a HomeNext conversation.",
      revisitDate,
    });
    if (!ok) {
      setError("Couldn't save this task on this device. Check browser storage settings.");
      return;
    }
    recordLocalEvent("need_saved");
    setSaved(true);
    setSuggestedTask(null);
    window.dispatchEvent(new Event("homenext:needs-updated"));
  };

  return (
    <section aria-labelledby="household-chat-title" className="mt-5 overflow-hidden rounded-2xl border border-[#C9D9FF] bg-gradient-to-b from-white to-[#F6F8FF] shadow-sm" data-testid="household-chat-assistant">
      <div className="border-b border-[#E7ECF8] bg-gradient-to-r from-[#EAF0FF] via-[#F5F2FF] to-[#EAF8F3] px-4 py-4 sm:px-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#2F5BEA] text-lg text-white">✦</div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#2F5BEA]">HomeNext assistant</p>
            <h3 id="household-chat-title" className="text-base font-semibold text-[#14171F]">Let's talk about your home</h3>
          </div>
          <div className="ml-auto flex flex-wrap items-center justify-end gap-2"><button type="button" onClick={onBackToMain} className="rounded-full border border-[#C9D9FF] bg-white px-2.5 py-1 text-[10px] font-semibold text-[#315CEB]">← Main page</button><button type="button" onClick={clearConversation} className="text-[10px] font-medium text-[#5D6472] underline">Clear chat</button><span className="rounded-full border border-[#BDE9D9] bg-white px-2.5 py-1 text-[10px] font-medium text-[#116B59]">Conversational help</span></div>
        </div>
        <p className="mt-2 text-xs leading-5 text-[#5D6472]">Remember tasks, organise plans and prepare next steps. No pressure to book anything.</p>
      </div>

      <div className="max-h-[340px] space-y-3 overflow-y-auto bg-[#FBFCFF] p-4" aria-live="polite">
        {messages.map((message, index) => (
          <div key={index} className={message.role === "user" ? "flex justify-end" : "flex justify-start"}>
            <div className={message.role === "user" ? "hn-chat-bubble max-w-[88%] rounded-2xl rounded-br-sm bg-[#2F5BEA] px-3.5 py-2.5 text-sm leading-5 text-white" : "hn-chat-bubble max-w-[88%] rounded-2xl rounded-bl-sm border border-[#E3E6EF] bg-white px-3.5 py-2.5 text-sm leading-5 text-[#303747]"}>
              {message.content}
            </div>
          </div>
        ))}
        {loading && <p className="text-xs text-[#687184]">HomeNext is thinking<span className="hn-thinking-dot" /><span className="hn-thinking-dot" /><span className="hn-thinking-dot" /></p>}
      </div>

      <div className="border-t border-[#E7ECF8] bg-gradient-to-r from-[#F0F4FF] to-[#F1FBF7] px-4 py-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-[#53648A]">Quick ways to start</p>
          <button id="chat-add-task" type="button" onClick={() => setShowTaskForm((value) => !value)} className="rounded-full border border-[#B9DCCF] bg-white px-3 py-2 text-xs font-bold text-[#155C48]">＋ Add a household task</button>
        </div>
        <div className="flex flex-wrap gap-2">
          {STARTERS.map((starter) => <button key={starter} type="button" onClick={() => void send(starter)} disabled={loading} className="rounded-full border border-[#DCE5FF] bg-white px-3 py-2 text-left text-xs text-[#33405A] hover:border-[#2F5BEA] disabled:opacity-50">{starter}</button>)}
          <button type="button" onClick={() => void send("I want to arrange a deep cleaning. What details should I consider?")} disabled={loading} className="rounded-full border border-[#E7D8FF] bg-white px-3 py-2 text-xs text-[#6541A5]">🧹 Deep cleaning</button>
          <button type="button" onClick={() => void send("I have a plumbing task to organise. Help me clarify what I need.")} disabled={loading} className="rounded-full border border-[#B9DCCF] bg-white px-3 py-2 text-xs text-[#155C48]">🚿 Plumbing</button>
          <button type="button" onClick={() => void send("I want to plan an appliance or AC service. Help me think through the details.")} disabled={loading} className="rounded-full border border-[#F1D7A8] bg-white px-3 py-2 text-xs text-[#94601A]">🛠️ Appliance / AC</button>
        </div>
      </div>
      {showTaskForm && (
        <div className="mx-4 my-3 rounded-xl border border-[#B9DCCF] bg-gradient-to-br from-[#EAF8F1] to-white p-4">
          <div className="flex items-center justify-between gap-2"><h4 className="text-sm font-semibold text-[#155C48]">Add a household task</h4><button type="button" onClick={() => setShowTaskForm(false)} className="text-xs text-[#5D6472] underline">Close</button></div>
          <label className="mt-3 block text-xs font-medium text-[#5D6472]">What would you like to remember?
            <input value={taskTitle} onChange={(event) => setTaskTitle(event.target.value)} maxLength={120} placeholder="e.g. Get the kitchen chimney cleaned" className="mt-1 w-full rounded-lg border border-[#B9DCCF] bg-white px-3 py-3 text-base text-[#14171F]" />
          </label>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="block text-xs font-medium text-[#5D6472]">Category
              <select value={taskCategory} onChange={(event) => setTaskCategory(event.target.value)} className="mt-1 w-full rounded-lg border border-[#B9DCCF] bg-white px-3 py-3 text-base text-[#14171F]">
                {["Cleaning","Plumbing","Electrical","AC","Appliances","Pest control","Painting","Other"].map((value) => <option key={value}>{value}</option>)}
              </select>
            </label>
            <label className="block text-xs font-medium text-[#5D6472]">Revisit reminder
              <select value={taskReminder} onChange={(event) => setTaskReminder(event.target.value)} className="mt-1 w-full rounded-lg border border-[#B9DCCF] bg-white px-3 py-3 text-base text-[#14171F]">
                <option value="7">In 7 days</option><option value="15">In 15 days</option><option value="30">In 30 days</option><option value="later">I'll decide later</option>
              </select>
            </label>
          </div>
          <label className="mt-3 block text-xs font-medium text-[#5D6472]">Extra detail (optional)
            <textarea value={taskNote} onChange={(event) => setTaskNote(event.target.value)} rows={2} maxLength={240} placeholder="Anything you want to remember" className="mt-1 w-full rounded-lg border border-[#B9DCCF] bg-white px-3 py-3 text-base text-[#14171F]" />
          </label>
          <div className="mt-3 flex flex-wrap justify-end gap-2"><button type="button" onClick={() => setShowTaskForm(false)} className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-600">Cancel</button><button type="button" onClick={addTaskFromChat} disabled={!taskTitle.trim()} className="rounded-lg bg-[#176B55] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">Save to My Home</button></div>
        </div>
      )}

      {suggestedTask && (
        <div className="mx-4 mb-3 rounded-xl border border-[#BDE9D9] bg-[#F0FBF7] p-3">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-[#116B59]">Task you mentioned</p>
          <p className="mt-1 text-sm font-semibold text-[#14171F]">{suggestedTask.title}</p>
          <p className="mt-0.5 text-xs text-[#5D6472]">{suggestedTask.category}{suggestedTask.note ? ` · ${suggestedTask.note}` : ""}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <label className="text-xs text-[#5D6472]">Revisit:
              <select value={reminder} onChange={(event) => setReminder(event.target.value)} className="ml-2 rounded-lg border border-[#DCE5FF] bg-white px-2 py-1.5 text-xs text-[#14171F]">
                <option value="7">7 days</option><option value="15">15 days</option><option value="30">30 days</option><option value="later">Later</option>
              </select>
            </label>
            <button type="button" onClick={saveSuggestion} className="ml-auto rounded-lg bg-[#116B59] px-3 py-2 text-xs font-semibold text-white">Save to My Home</button>
            <button type="button" onClick={() => setSuggestedTask(null)} className="rounded-lg px-2 py-2 text-xs text-[#5D6472] underline">Not now</button>
          </div>
        </div>
      )}
      {saved && <p role="status" className="mx-4 mb-3 rounded-lg bg-[#F0FBF7] px-3 py-2 text-xs text-[#116B59]">Saved to My Home. You can revisit it whenever you choose.</p>}
      {error && <p role="alert" className="mx-4 mb-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}

      <form onSubmit={(event) => { event.preventDefault(); void send(input); }} className="flex gap-2 border-t border-[#E7ECF8] bg-white p-3 sm:p-4">
        <input value={input} onChange={(event) => setInput(event.target.value)} maxLength={500} placeholder="Tell me what's on your mind…" disabled={loading} className="min-w-0 flex-1 rounded-xl border border-[#DCE5FF] bg-[#FBFCFF] px-3 py-3 text-sm text-[#14171F] outline-none placeholder:text-[#8A92A2] focus:border-[#2F5BEA] disabled:opacity-60" />
        <button type="submit" disabled={loading || !input.trim()} className="rounded-xl bg-[#2F5BEA] px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{loading ? "…" : "Send"}</button>
      </form>
      <p className="px-4 pb-3 text-[10px] leading-4 text-[#7A8190]">Your recent chat is saved only in this browser so you can continue later. Clear chat removes this local conversation. AI guidance can be wrong; HomeNext does not diagnose faults or book services. Use the guided assessment for technical or safety concerns.</p>
    </section>
  );
}
