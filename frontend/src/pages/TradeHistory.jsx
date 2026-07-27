import { useEffect, useState } from "react";
import api from "../api/axios";
import AppShell from "../components/AppShell";

export default function TradeHistory({ balance, onLogout, isAdmin }) {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadHistory = async () => {
    try {
      const res = await api.get("/transactions?limit=100");
      setTransactions(res.data.transactions);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHistory();
    const interval = setInterval(loadHistory, 10000);
    return () => clearInterval(interval);
  }, []);

  if (loading) {
    return (
      <AppShell balance={balance} onLogout={onLogout} isAdmin={isAdmin}>
        <div className="flex justify-center items-center min-h-[50vh] text-gray-400">
          Loading history...
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell balance={balance} onLogout={onLogout} isAdmin={isAdmin}>
      <div className="p-6 md:p-10">
        <h1 className="text-4xl font-bold mb-8">Trade history</h1>

        {transactions.length === 0 ? (
          <div className="bg-gray-900 rounded-xl p-8 text-center text-gray-400">
            No transactions yet
          </div>
        ) : (
          <div className="bg-gray-900 rounded-xl overflow-hidden">
            <table className="w-full">
              <thead className="bg-gray-800">
                <tr>
                  <th className="text-left p-4">Date</th>
                  <th className="text-left p-4">Type</th>
                  <th className="text-left p-4">Asset</th>
                  <th className="text-left p-4">Qty</th>
                  <th className="text-left p-4">Price</th>
                  <th className="text-left p-4">Total</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((tx) => (
                  <tr key={tx._id} className="border-t border-gray-800">
                    <td className="p-4">{new Date(tx.createdAt).toLocaleString()}</td>
                    <td
                      className={`p-4 font-semibold ${
                        tx.type === "buy"
                          ? "text-green-400"
                          : tx.type === "sell"
                          ? "text-red-400"
                          : tx.type === "deposit"
                          ? "text-blue-400"
                          : "text-yellow-400"
                      }`}
                    >
                      {tx.type.toUpperCase()}
                    </td>
                    <td className="p-4">{tx.asset || "-"}</td>
                    <td className="p-4">{tx.quantity ?? "-"}</td>
                    <td className="p-4">
                      {tx.price ? `$${tx.price.toLocaleString()}` : "-"}
                    </td>
                    <td className="p-4 font-semibold">
                      ${tx.totalAmount.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppShell>
  );
}
