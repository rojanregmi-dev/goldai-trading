import { useEffect, useState } from "react";
import api from "../api/axios";
import { useNavigate } from "react-router-dom";
import AppShell from "../components/AppShell";

export default function Portfolio({ balance, onLogout, isAdmin }) {
  const [portfolio, setPortfolio] = useState({});
  const [summary, setSummary] = useState({});
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const loadPortfolio = async () => {
    try {
      const res = await api.get("/portfolio");
      setPortfolio(res.data.portfolio);
      setSummary(res.data.summary);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPortfolio();
    const interval = setInterval(loadPortfolio, 10000);
    return () => clearInterval(interval);
  }, []);

  if (loading) {
    return (
      <AppShell balance={balance} onLogout={onLogout} isAdmin={isAdmin}>
        <div className="flex justify-center items-center min-h-[50vh] text-gray-400">
          Loading portfolio...
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell balance={balance} onLogout={onLogout} isAdmin={isAdmin}>
      <div className="p-6 md:p-10">
        <h1 className="text-4xl font-bold mb-8">Portfolio</h1>

        <div className="grid grid-cols-3 gap-6 mb-8">
          <div className="bg-gray-900 p-6 rounded-xl">
            <div className="text-gray-400 text-sm">Total invested</div>
            <div className="text-2xl font-bold">
              ${summary.totalInvested?.toFixed(2) || "0.00"}
            </div>
          </div>
          <div className="bg-gray-900 p-6 rounded-xl">
            <div className="text-gray-400 text-sm">Portfolio value</div>
            <div className="text-2xl font-bold text-green-400">
              ${summary.totalPortfolioValue?.toFixed(2) || "0.00"}
            </div>
          </div>
          <div className="bg-gray-900 p-6 rounded-xl">
            <div className="text-gray-400 text-sm">Profit / loss</div>
            <div
              className={`text-2xl font-bold ${
                summary.totalProfitLoss >= 0 ? "text-green-400" : "text-red-400"
              }`}
            >
              ${summary.totalProfitLoss?.toFixed(2) || "0.00"}
            </div>
          </div>
        </div>

        <div className="bg-gray-900 rounded-xl overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-800">
              <tr>
                <th className="text-left p-4">Asset</th>
                <th className="text-left p-4">Quantity</th>
                <th className="text-left p-4">Price</th>
                <th className="text-left p-4">Value</th>
                <th className="text-left p-4">P/L</th>
                <th className="p-4 text-left">Action</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(portfolio).map(([asset, data]) => (
                <tr key={asset} className="border-t border-gray-800">
                  <td className="p-4 font-semibold">{asset}</td>
                  <td className="p-4">{data.quantity.toFixed(6)}</td>
                  <td className="p-4">${data.currentPrice?.toLocaleString()}</td>
                  <td className="p-4">${data.currentValue?.toFixed(2)}</td>
                  <td
                    className={`p-4 font-semibold ${
                      data.profitLoss >= 0 ? "text-green-400" : "text-red-400"
                    }`}
                  >
                    ${data.profitLoss?.toFixed(2)}
                  </td>
                  <td className="p-4">
                    <button
                      onClick={() => navigate(`/coin/${asset.toLowerCase()}/trade`)}
                      className="bg-red-500 hover:bg-red-600 px-4 py-2 rounded-lg"
                    >
                      Trade
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
