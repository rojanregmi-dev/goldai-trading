import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/axios";
import AppShell from "../components/AppShell";
import WalletActions from "../components/WalletActions";
import EducationalSuggestions from "../components/EducationalSuggestions";

export default function Dashboard({ balance, onLogout, isAdmin }) {
  const navigate = useNavigate();
  const [coins, setCoins] = useState([]);
  const [goldAssets, setGoldAssets] = useState([]);
  const [headlines, setHeadlines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [walletBalance, setWalletBalance] = useState(balance);

  useEffect(() => {
    setWalletBalance(balance);
  }, [balance]);

  const fetchMarket = async () => {
    try {
      const [marketRes, goldRes, newsRes] = await Promise.all([
        api.get("/market", { params: { limit: 10 } }),
        api.get("/market/gold"),
        api.get("/news", { params: { limit: 5 } }),
      ]);

      setCoins(marketRes.data.coins || []);
      setGoldAssets(goldRes.data.assets || []);
      setHeadlines(newsRes.data.articles?.slice(0, 4) || []);
    } catch (err) {
      console.error("Market fetch failed", err.response?.status || err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMarket();
    const interval = setInterval(fetchMarket, 60000);
    return () => clearInterval(interval);
  }, []);

  return (
    <AppShell balance={walletBalance} onLogout={onLogout} isAdmin={isAdmin}>
      <div className="p-6 md:p-10">
        <EducationalSuggestions />

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8 mb-10">
          <div className="lg:col-span-3">
            <section>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-2xl font-bold">
                  <span className="text-amber-400">Gold</span> Markets
                </h2>
                <button
                  onClick={() => navigate("/news?category=gold")}
                  className="text-sm text-amber-400 hover:text-amber-300"
                >
                  Gold news →
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {goldAssets.length > 0 ? (
                  goldAssets.map((asset) => (
                    <div
                      key={asset.symbol}
                      className="bg-gradient-to-br from-amber-500/10 to-gray-900 border border-amber-500/20 rounded-xl p-5"
                    >
                      <div className="text-sm text-amber-400/80 font-medium">
                        {asset.symbol}
                      </div>
                      <div className="text-2xl font-bold mt-1">
                        ${asset.price?.toLocaleString()}
                      </div>
                      <div className="text-xs text-gray-500 mt-1">{asset.name}</div>
                      {asset.change24h != null && (
                        <div
                          className={`text-sm mt-2 ${
                            asset.change24h >= 0 ? "text-green-400" : "text-red-400"
                          }`}
                        >
                          {asset.change24h >= 0 ? "+" : ""}
                          {asset.change24h?.toFixed(2)}% 24h
                        </div>
                      )}
                    </div>
                  ))
                ) : (
                  <div className="col-span-3 bg-gray-900 rounded-xl p-6 text-gray-400 text-center">
                    Loading gold prices...
                  </div>
                )}
              </div>
            </section>
          </div>

          <WalletActions
            balance={walletBalance}
            onBalanceChange={setWalletBalance}
          />
        </div>

        <section className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-10">
          {[
            { label: "AI Agent", path: "/ai", color: "from-amber-500/20 to-amber-600/5" },
            { label: "News", path: "/news", color: "from-green-500/20 to-green-600/5" },
            { label: "Portfolio", path: "/portfolio", color: "from-blue-500/20 to-blue-600/5" },
            { label: "Trade", path: "/coin/bitcoin/trade", color: "from-purple-500/20 to-purple-600/5" },
          ].map((action) => (
            <button
              key={action.path}
              onClick={() => navigate(action.path)}
              className={`bg-gradient-to-br ${action.color} border border-gray-800 hover:border-gray-700 rounded-xl p-5 text-left transition`}
            >
              <div className="font-semibold">{action.label}</div>
            </button>
          ))}
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2">
            <h2 className="text-2xl font-semibold mb-6">Crypto markets</h2>

            {loading ? (
              <div className="text-gray-400">Loading market data...</div>
            ) : (
              <div className="bg-gray-900 rounded-xl overflow-hidden">
                <table className="w-full text-left">
                  <thead className="bg-gray-800 text-gray-400 text-sm uppercase">
                    <tr>
                      <th className="p-4">Coin</th>
                      <th className="p-4">Price</th>
                      <th className="p-4">24h</th>
                      <th className="p-4 hidden sm:table-cell">Market Cap</th>
                    </tr>
                  </thead>
                  <tbody>
                    {coins.map((coin) => (
                      <tr
                        key={coin.id}
                        onClick={() => navigate(`/coin/${coin.id}`)}
                        className="border-b border-gray-800 hover:bg-gray-800 cursor-pointer transition"
                      >
                        <td className="p-4 flex items-center gap-3">
                          <img src={coin.image} alt={coin.name} className="w-6 h-6" />
                          {coin.name}
                        </td>
                        <td className="p-4">${coin.current_price.toLocaleString()}</td>
                        <td
                          className={`p-4 ${
                            coin.price_change_percentage_24h > 0
                              ? "text-green-400"
                              : "text-red-400"
                          }`}
                        >
                          {coin.price_change_percentage_24h?.toFixed(2)}%
                        </td>
                        <td className="p-4 hidden sm:table-cell">
                          ${coin.market_cap.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-semibold">Headlines</h2>
              <button
                onClick={() => navigate("/news")}
                className="text-sm text-green-400 hover:text-green-300"
              >
                View all →
              </button>
            </div>

            <div className="space-y-3">
              {headlines.map((article) => (
                <div
                  key={article.id}
                  className="bg-gray-900 border border-gray-800 rounded-xl p-4 hover:border-gray-700 transition cursor-pointer"
                  onClick={() => window.open(article.url, "_blank")}
                >
                  <div className="text-xs text-gray-500 mb-1">{article.source}</div>
                  <div className="text-sm font-medium leading-snug line-clamp-2">
                    {article.title}
                  </div>
                </div>
              ))}

              {headlines.length === 0 && !loading && (
                <div className="text-gray-500 text-sm">No headlines yet</div>
              )}
            </div>

            <button
              onClick={() => navigate("/ai")}
              className="w-full mt-4 bg-amber-500/10 border border-amber-500/30 hover:border-amber-500/50 rounded-xl p-4 text-left transition"
            >
              <div className="text-amber-400 text-sm font-medium mb-1">Ask GoldAI</div>
              <div className="text-xs text-gray-400">
                Get a read on a headline or price move
              </div>
            </button>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
