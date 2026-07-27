import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import axios from "axios";
import api from "../api/axios";
import AppShell from "../components/AppShell";
import AgentMessage from "../components/AgentMessage";

const SUGGESTIONS = [
  "Hey, how are you?",
  "What is blockchain in simple terms?",
  "Summarize BTC price trend with a chart and latest news",
  "Explain inflation and how it affects gold",
  "Analyze my portfolio with a breakdown chart",
  "What are today's top crypto headlines?",
];

export default function AIAssistant({ balance, onLogout, isAdmin }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [statusHint, setStatusHint] = useState("");
  const [retentionDays, setRetentionDays] = useState(30);
  const [searchParams] = useSearchParams();
  const bottomRef = useRef(null);
  const abortRef = useRef(null);
  const hintTimerRef = useRef(null);

  useEffect(() => {
    const loadHistory = async () => {
      try {
        const res = await api.get("/agent/history");
        setRetentionDays(res.data.retentionDays || 30);
        setMessages(
          res.data.messages
            .filter((m) => m.role !== "system")
            .map((m) => ({
              role: m.role,
              content: m.content,
              toolsUsed: m.toolsUsed,
              richContent: m.richContent,
            }))
        );
      } catch (err) {
        console.error("Failed to load chat history");
      }
    };

    loadHistory();
  }, []);

  useEffect(() => {
    const preset = searchParams.get("q");
    if (preset) setInput(preset);
  }, [searchParams]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading, statusHint]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (hintTimerRef.current) clearTimeout(hintTimerRef.current);
    };
  }, []);

  const showHint = (text, ms = 5000) => {
    setStatusHint(text);
    if (hintTimerRef.current) clearTimeout(hintTimerRef.current);
    hintTimerRef.current = setTimeout(() => setStatusHint(""), ms);
  };

  const stopResponse = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setLoading(false);
    showHint("Response stopped.");
  };

  const sendMessage = async (text) => {
    const message = text || input;
    if (!message.trim() || loading) return;

    setStatusHint("");
    setInput("");
    setMessages((prev) => [...prev, { role: "user", content: message }]);
    setLoading(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await api.post(
        "/agent/chat",
        { message },
        { timeout: 120000, signal: controller.signal }
      );
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: res.data.response,
          toolsUsed: res.data.toolsUsed,
          richContent: res.data.richContent,
        },
      ]);
    } catch (err) {
      if (axios.isCancel(err) || err.code === "ERR_CANCELED") {
        return;
      }
      if (err.response?.status === 429) {
        showHint("Still busy — wait a moment, then tap send again.");
        return;
      }
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            err.code === "ECONNABORTED"
              ? "That took too long — please try sending your message again."
              : err.response?.data?.message || "Something went wrong. Please try again.",
        },
      ]);
    } finally {
      abortRef.current = null;
      setLoading(false);
    }
  };

  const clearChat = async () => {
    try {
      await api.delete("/agent/history");
      setMessages([]);
    } catch (err) {
      console.error("Failed to clear chat");
    }
  };

  return (
    <AppShell balance={balance} onLogout={onLogout} isAdmin={isAdmin}>
      <div className="flex flex-col h-[calc(100vh-80px)] max-w-4xl mx-auto">
        <div className="p-6 border-b border-gray-800">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold">GoldAI Agent</h2>
              <p className="text-gray-400 text-sm mt-1">
                Ask anything — general questions, markets, charts & news
              </p>
              <p className="text-gray-500 text-xs mt-1">
                Chats saved to your account for {retentionDays} days
              </p>
            </div>
            <button
              onClick={clearChat}
              className="text-sm text-gray-500 hover:text-gray-300"
            >
              Clear chat
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {messages.length === 0 && (
            <div className="text-center py-12">
              <h3 className="text-xl font-semibold mb-2">Your AI assistant</h3>
              <p className="text-gray-400 text-sm mb-8 max-w-md mx-auto">
                Ask general questions or trading topics — science, live prices,
                charts, news, and your portfolio.
              </p>
              <div className="flex flex-wrap gap-2 justify-center">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    onClick={() => sendMessage(s)}
                    className="text-xs bg-gray-900 border border-gray-800 hover:border-amber-500/50 rounded-full px-4 py-2 text-gray-300 transition"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg, i) => (
            <AgentMessage key={i} message={msg} />
          ))}

          {loading && (
            <div className="flex justify-start items-center gap-2">
              <div className="bg-gray-900 border border-gray-800 rounded-2xl px-4 py-3 flex items-center gap-3">
                <span className="flex gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-bounce [animation-delay:0ms]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-bounce [animation-delay:150ms]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-bounce [animation-delay:300ms]" />
                </span>
                <span className="text-sm text-gray-400">Responding...</span>
              </div>
              <button
                type="button"
                onClick={stopResponse}
                className="text-xs text-gray-400 hover:text-red-400 border border-gray-700 hover:border-red-500/50 rounded-full px-3 py-1.5 transition"
              >
                Stop
              </button>
            </div>
          )}

          {!loading && statusHint && (
            <p className="text-xs text-amber-400/80 text-center">{statusHint}</p>
          )}

          <div ref={bottomRef} />
        </div>

        <div className="p-4 border-t border-gray-800">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="flex gap-3"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask anything — general knowledge, markets, portfolio..."
              className="flex-1 bg-gray-900 border border-gray-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/50"
              disabled={loading}
            />
            <button
              type={loading ? "button" : "submit"}
              onClick={loading ? stopResponse : undefined}
              disabled={!loading && !input.trim()}
              className={
                loading
                  ? "bg-gray-800 hover:bg-gray-700 text-gray-200 font-semibold px-6 py-3 rounded-xl transition min-w-[7.5rem] border border-gray-700"
                  : "bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-black font-semibold px-6 py-3 rounded-xl transition min-w-[7.5rem]"
              }
            >
              {loading ? "Stop" : "Send"}
            </button>
          </form>
          <p className="text-[10px] text-gray-600 mt-2 text-center">
            For education only. Not financial advice.
          </p>
        </div>
      </div>
    </AppShell>
  );
}
