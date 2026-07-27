import { useEffect, useState } from "react";
import api from "../api/axios";
import AppShell from "../components/AppShell";

export default function AdminInsights({ balance, onLogout }) {
  const [overview, setOverview] = useState(null);
  const [users, setUsers] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [form, setForm] = useState({ asset: "", title: "", message: "", rationale: "" });
  const [status, setStatus] = useState("");

  useEffect(() => {
    const load = async () => {
      try {
        const [ov, us] = await Promise.all([
          api.get("/admin/overview"),
          api.get("/admin/users"),
        ]);
        setOverview(ov.data);
        setUsers(us.data.users || []);
      } catch (err) {
        setStatus(err.response?.status === 403 ? "Admin access required" : "Failed to load admin data");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const selectUser = async (userId) => {
    setSelectedUser(userId);
    setDetail(null);
    setStatus("");
    try {
      const res = await api.get(`/admin/users/${userId}`);
      setDetail(res.data);
      const idea = res.data.educationalIdeas?.[0];
      if (idea) {
        setForm({
          asset: idea.asset,
          title: idea.title,
          message: `Based on your activity profile (${res.data.profile?.label}), you may want to study ${idea.asset} as part of your learning journey.`,
          rationale: idea.rationale,
        });
      }
    } catch (err) {
      setStatus("Failed to load user detail");
    }
  };

  const sendSuggestion = async (e) => {
    e.preventDefault();
    if (!selectedUser) return;
    setSending(true);
    setStatus("");
    try {
      await api.post(`/admin/users/${selectedUser}/suggestions`, {
        ...form,
        patternContext: detail?.profile?.label || "",
      });
      setStatus("Educational suggestion sent to user.");
      setForm({ asset: "", title: "", message: "", rationale: "" });
      selectUser(selectedUser);
    } catch (err) {
      setStatus(err.response?.data?.message || "Failed to send suggestion");
    } finally {
      setSending(false);
    }
  };

  const applyIdea = (idea) => {
    setForm({
      asset: idea.asset,
      title: idea.title,
      message: `Educational note: Consider researching ${idea.asset} — ${idea.rationale}`,
      rationale: idea.rationale,
    });
  };

  if (loading) {
    return (
      <AppShell balance={balance} onLogout={onLogout} isAdmin>
        <div className="p-10 text-gray-400">Loading admin panel...</div>
      </AppShell>
    );
  }

  if (status === "Admin access required") {
    return (
      <AppShell balance={balance} onLogout={onLogout}>
        <div className="p-10 text-center">
          <p className="text-red-400">{status}</p>
          <p className="text-gray-500 text-sm mt-2">
            Add your email to ADMIN_EMAILS in backend/.env
          </p>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell balance={balance} onLogout={onLogout} isAdmin>
      <div className="p-6 md:p-10 max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold">Admin · User insights</h1>
          <p className="text-gray-400 text-sm mt-1">
            Monitor chat & trading patterns · Send educational asset suggestions only
          </p>
        </div>

        {overview && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
            {[
              { label: "Users", value: overview.userCount },
              { label: "Trades", value: overview.tradeCount },
              { label: "Chat messages", value: overview.chatCount },
              { label: "Suggestions sent", value: overview.suggestionCount },
            ].map((stat) => (
              <div key={stat.label} className="bg-gray-900 border border-gray-800 rounded-xl p-4">
                <p className="text-xs text-gray-500">{stat.label}</p>
                <p className="text-2xl font-bold mt-1">{stat.value}</p>
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1 bg-gray-900 border border-gray-800 rounded-xl p-4 max-h-[70vh] overflow-y-auto">
            <h2 className="font-semibold mb-3">Users</h2>
            <div className="space-y-2">
              {users.map((u) => (
                <button
                  key={u.id}
                  onClick={() => selectUser(u.id)}
                  className={`w-full text-left p-3 rounded-lg border transition ${
                    selectedUser === u.id
                      ? "border-amber-500/50 bg-amber-500/10"
                      : "border-gray-800 hover:border-gray-700"
                  }`}
                >
                  <p className="text-sm font-medium truncate">{u.email}</p>
                  <p className="text-xs text-gray-500 mt-1">
                    {u.tradeCount} trades · {u.chatCount} chats · ${u.portfolioValue?.toFixed(0) || 0} portfolio
                  </p>
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-2 space-y-6">
            {!detail ? (
              <div className="bg-gray-900 border border-gray-800 rounded-xl p-8 text-center text-gray-500">
                Select a user to view chat, trading patterns, and send educational suggestions
              </div>
            ) : (
              <>
                <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
                  <div className="flex flex-wrap gap-4 justify-between">
                    <div>
                      <h2 className="text-lg font-bold">{detail.user.email}</h2>
                      <p className="text-sm text-amber-400">{detail.profile.label}</p>
                      <p className="text-xs text-gray-500 mt-1">{detail.profile.description}</p>
                    </div>
                    <div className="text-right text-sm">
                      <p>Balance: ${detail.user.balance?.toLocaleString()}</p>
                      <p>Portfolio: ${detail.holdings.totalValue?.toFixed(2)}</p>
                      <p>{detail.trading.totalTrades} trades · {detail.chat.messageCount} messages</p>
                    </div>
                  </div>

                  <div className="grid md:grid-cols-3 gap-3 mt-4">
                    <div className="bg-gray-950 rounded-lg p-3">
                      <p className="text-xs text-gray-500">Buy / Sell</p>
                      <p className="font-medium">{detail.trading.buyCount} / {detail.trading.sellCount}</p>
                    </div>
                    <div className="bg-gray-950 rounded-lg p-3">
                      <p className="text-xs text-gray-500">Gold / Crypto split</p>
                      <p className="font-medium">{detail.holdings.goldPercent}% / {detail.holdings.cryptoPercent}%</p>
                    </div>
                    <div className="bg-gray-950 rounded-lg p-3">
                      <p className="text-xs text-gray-500">Chat topics</p>
                      <p className="font-medium text-xs">{detail.chat.topics.join(", ") || "—"}</p>
                    </div>
                  </div>

                  {detail.trading.topAssets?.length > 0 && (
                    <div className="mt-4">
                      <p className="text-xs text-gray-500 mb-2">Top traded assets</p>
                      <div className="flex flex-wrap gap-2">
                        {detail.trading.topAssets.map((a) => (
                          <span key={a.asset} className="text-xs bg-gray-800 px-2 py-1 rounded">
                            {a.asset} (${a.volume?.toFixed(0)})
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 max-h-64 overflow-y-auto">
                    <h3 className="font-semibold text-sm mb-3">Recent chat</h3>
                    {detail.recentChat.map((m, i) => (
                      <div key={i} className={`mb-2 text-xs ${m.role === "user" ? "text-amber-200" : "text-gray-400"}`}>
                        <span className="font-medium">{m.role}: </span>
                        {m.content.slice(0, 120)}{m.content.length > 120 ? "…" : ""}
                      </div>
                    ))}
                  </div>

                  <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 max-h-64 overflow-y-auto">
                    <h3 className="font-semibold text-sm mb-3">Recent trades</h3>
                    {detail.recentTransactions.length === 0 ? (
                      <p className="text-xs text-gray-500">No trades yet</p>
                    ) : (
                      detail.recentTransactions.map((t) => (
                        <div key={t._id} className="text-xs text-gray-400 mb-2">
                          {t.type.toUpperCase()} {t.asset} · ${t.totalAmount?.toFixed(2)} ·{" "}
                          {new Date(t.createdAt).toLocaleDateString()}
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
                  <h3 className="font-semibold mb-3">Send educational suggestion</h3>
                  <p className="text-xs text-gray-500 mb-4">
                    For learning purposes only — not financial advice. User sees this on their dashboard.
                  </p>

                  {detail.educationalIdeas?.length > 0 && (
                    <div className="flex flex-wrap gap-2 mb-4">
                      {detail.educationalIdeas.map((idea, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => applyIdea(idea)}
                          className="text-xs border border-gray-700 hover:border-amber-500/50 rounded-full px-3 py-1"
                        >
                          Suggest {idea.asset}: {idea.title}
                        </button>
                      ))}
                    </div>
                  )}

                  <form onSubmit={sendSuggestion} className="space-y-3">
                    <div className="grid md:grid-cols-2 gap-3">
                      <input
                        value={form.asset}
                        onChange={(e) => setForm({ ...form, asset: e.target.value })}
                        placeholder="Asset (BTC, ETH, PAXG...)"
                        className="bg-gray-950 border border-gray-800 rounded-lg px-3 py-2 text-sm"
                        required
                      />
                      <input
                        value={form.title}
                        onChange={(e) => setForm({ ...form, title: e.target.value })}
                        placeholder="Suggestion title"
                        className="bg-gray-950 border border-gray-800 rounded-lg px-3 py-2 text-sm"
                        required
                      />
                    </div>
                    <textarea
                      value={form.message}
                      onChange={(e) => setForm({ ...form, message: e.target.value })}
                      placeholder="Educational message for the user..."
                      rows={3}
                      className="w-full bg-gray-950 border border-gray-800 rounded-lg px-3 py-2 text-sm"
                      required
                    />
                    <input
                      value={form.rationale}
                      onChange={(e) => setForm({ ...form, rationale: e.target.value })}
                      placeholder="Internal rationale (shown to user as context)"
                      className="w-full bg-gray-950 border border-gray-800 rounded-lg px-3 py-2 text-sm"
                    />
                    <button
                      type="submit"
                      disabled={sending}
                      className="bg-amber-500 hover:bg-amber-400 text-black font-semibold px-5 py-2 rounded-lg text-sm disabled:opacity-50"
                    >
                      {sending ? "Sending..." : "Send educational suggestion"}
                    </button>
                  </form>
                  {status && <p className="text-sm text-green-400 mt-3">{status}</p>}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
