import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import api from "../api/axios";
import AppShell from "../components/AppShell";

const SUGGESTIONS = [
  "What's the current gold price and market sentiment?",
  "Analyze my portfolio and suggest improvements",
  "What are the top crypto headlines today?",
  "Is BTC bullish or bearish based on recent news?",
  "Should I consider adding gold to my portfolio?",
];

export default function AIAssistant({ balance, onLogout }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [retentionDays, setRetentionDays] = useState(30);
  const [searchParams] = useSearchParams();
  const bottomRef = useRef(null);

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
  }, [messages, loading]);

  const sendMessage = async (text) => {
    const message = text || input;
    if (!message.trim() || loading) return;

    setInput("");
    setMessages((prev) => [...prev, { role: "user", content: message }]);
    setLoading(true);

    try {
      const res = await api.post("/agent/chat", { message });
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: res.data.response,
          toolsUsed: res.data.toolsUsed,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: err.response?.data?.message || "Request failed. Is the backend running?",
        },
      ]);
    } finally {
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
    <AppShell balance={balance} onLogout={onLogout}>
      <div className="flex flex-col h-[calc(100vh-80px)] max-w-4xl mx-auto">
        <div className="p-6 border-b border-gray-800">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold">GoldAI Agent</h2>
              <p className="text-gray-400 text-sm mt-1">
                Market analysis, news, and portfolio help
              </p>
              <p className="text-gray-500 text-xs mt-1">
                Chats are saved to your account for {retentionDays} days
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
              <h3 className="text-xl font-semibold mb-2">Trading assistant</h3>
              <p className="text-gray-400 text-sm mb-8 max-w-md mx-auto">
                Ask about prices, news, or your portfolio. Not financial advice.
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
            <div
              key={i}
              className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 ${
                  msg.role === "user"
                    ? "bg-amber-500/20 text-white"
                    : "bg-gray-900 border border-gray-800"
                }`}
              >
                <p className="text-sm whitespace-pre-wrap leading-relaxed">
                  {msg.content}
                </p>
                {msg.toolsUsed?.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {msg.toolsUsed.map((tool) => (
                      <span
                        key={tool}
                        className="text-[10px] bg-gray-800 text-amber-400/80 px-2 py-0.5 rounded-full"
                      >
                        {tool.replace(/_/g, " ")}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex justify-start">
              <div className="bg-gray-900 border border-gray-800 rounded-2xl px-4 py-3">
                <div className="text-sm text-gray-400">Thinking...</div>
              </div>
            </div>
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
              placeholder="Ask about gold, crypto, news, or your portfolio..."
              className="flex-1 bg-gray-900 border border-gray-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/50"
              disabled={loading}
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-black font-semibold px-6 py-3 rounded-xl transition"
            >
              Send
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
