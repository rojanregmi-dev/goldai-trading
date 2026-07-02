import { useState } from "react";
import api from "../api/axios";

export default function WalletActions({ balance, onBalanceChange }) {
  const [amount, setAmount] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const handleDeposit = async () => {
    const value = Number(amount);
    if (!value || value <= 0) return;

    setLoading(true);
    setMessage("");
    try {
      const res = await api.post("/wallet/deposit", { amount: value });
      setMessage(`Deposited $${value.toLocaleString()}`);
      setAmount("");
      onBalanceChange?.(res.data.balance);
    } catch (err) {
      setMessage(err.response?.data?.message || "Deposit failed");
    } finally {
      setLoading(false);
    }
  };

  const handleWithdraw = async () => {
    const value = Number(amount);
    if (!value || value <= 0) return;

    setLoading(true);
    setMessage("");
    try {
      const res = await api.post("/wallet/withdraw", { amount: value });
      setMessage(`Withdrew $${value.toLocaleString()}`);
      setAmount("");
      onBalanceChange?.(res.data.balance);
    } catch (err) {
      setMessage(err.response?.data?.message || "Withdraw failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
      <h3 className="font-semibold mb-1">Wallet</h3>
      <p className="text-sm text-gray-400 mb-4">
        Balance: ${Number(balance).toLocaleString()}
      </p>

      <input
        type="number"
        min="0"
        placeholder="Amount"
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm mb-3 focus:outline-none focus:ring-2 focus:ring-amber-500/50"
      />

      <div className="flex gap-2">
        <button
          onClick={handleDeposit}
          disabled={loading}
          className="flex-1 bg-green-600 hover:bg-green-500 disabled:opacity-50 text-sm font-medium py-2 rounded-lg"
        >
          Deposit
        </button>
        <button
          onClick={handleWithdraw}
          disabled={loading}
          className="flex-1 bg-gray-700 hover:bg-gray-600 disabled:opacity-50 text-sm font-medium py-2 rounded-lg"
        >
          Withdraw
        </button>
      </div>

      {message && (
        <p className="text-xs text-amber-400 mt-3">{message}</p>
      )}
    </div>
  );
}
