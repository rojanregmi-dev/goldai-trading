import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import api from "../api/axios";
import AppShell from "../components/AppShell";

const SYMBOL_MAP = {
  bitcoin: "BTC",
  ethereum: "ETH",
  tether: "USDT",
  solana: "SOL",
  dogecoin: "DOGE",
  ripple: "XRP",
  cardano: "ADA",
  tron: "TRX",
  polkadot: "DOT",
  chainlink: "LINK",
  litecoin: "LTC",
  avalanche: "AVAX",
  "pax-gold": "PAXG",
  paxg: "PAXG",
  xau: "XAU",
  gold: "XAU",
  btc: "BTC",
  eth: "ETH",
  sol: "SOL",
  xrp: "XRP",
  doge: "DOGE",
  ada: "ADA",
};

const formatQty = (n) => {
  if (n == null || Number.isNaN(n)) return "0";
  if (n === 0) return "0";
  if (n >= 1) return n.toLocaleString(undefined, { maximumFractionDigits: 6 });
  return n.toLocaleString(undefined, { maximumSignificantDigits: 6 });
};

export default function Trade({ balance, onLogout, isAdmin }) {
  const { id } = useParams();
  const [quantity, setQuantity] = useState("");
  const [limitPrice, setLimitPrice] = useState("");
  const [orderType, setOrderType] = useState("market");
  const [message, setMessage] = useState("");
  const [availability, setAvailability] = useState(null);
  const [walletBalance, setWalletBalance] = useState(balance);

  const asset = SYMBOL_MAP[id?.toLowerCase()] || id?.toUpperCase();

  const loadAvailability = useCallback(async () => {
    try {
      const res = await api.get(`/wallet/availability/${asset}`);
      setAvailability(res.data);
      setWalletBalance(res.data.balance);
    } catch (err) {
      console.error(err);
    }
  }, [asset]);

  useEffect(() => {
    loadAvailability();
    const interval = setInterval(loadAvailability, 10000);
    return () => clearInterval(interval);
  }, [loadAvailability]);

  const availableBalance = availability?.availableBalance ?? walletBalance ?? 0;
  const availableQuantity = availability?.availableQuantity ?? 0;
  const ownedQuantity = availability?.ownedQuantity ?? 0;
  const lockedQuantity = availability?.lockedQuantity ?? 0;
  const marketPrice = availability?.marketPrice;

  const maxBuyQty = (() => {
    const price =
      orderType === "limit" && Number(limitPrice) > 0
        ? Number(limitPrice)
        : marketPrice;
    if (!price || price <= 0) return null;
    return availableBalance / price;
  })();

  const setMaxBuy = () => {
    if (maxBuyQty == null || maxBuyQty <= 0) return;
    setQuantity(String(Number(maxBuyQty.toFixed(6))));
  };

  const setMaxSell = () => {
    if (availableQuantity <= 0) return;
    setQuantity(String(Number(availableQuantity.toFixed(6))));
  };

  const handleBuy = async () => {
    try {
      if (orderType === "market") {
        const res = await api.post("/wallet/buy", {
          asset,
          quantity: Number(quantity),
        });
        setMessage(`Bought ${quantity} ${asset}. Balance: $${res.data.balance.toFixed(2)}`);
        setWalletBalance(res.data.balance);
        await loadAvailability();
        return;
      }

      await api.post("/orders", {
        asset,
        side: "buy",
        orderType: "limit",
        quantity: Number(quantity),
        limitPrice: Number(limitPrice),
      });

      setMessage(`Limit buy placed: ${quantity} ${asset} @ $${limitPrice}`);
      await loadAvailability();
    } catch (err) {
      setMessage(err.response?.data?.message || "Buy failed");
    }
  };

  const handleSell = async () => {
    try {
      if (orderType === "market") {
        const res = await api.post("/wallet/sell", {
          asset,
          quantity: Number(quantity),
        });
        setMessage(`Sold ${quantity} ${asset}. Balance: $${res.data.balance.toFixed(2)}`);
        setWalletBalance(res.data.balance);
        await loadAvailability();
        return;
      }

      await api.post("/orders", {
        asset,
        side: "sell",
        orderType: "limit",
        quantity: Number(quantity),
        limitPrice: Number(limitPrice),
      });

      setMessage(`Limit sell placed: ${quantity} ${asset} @ $${limitPrice}`);
      await loadAvailability();
    } catch (err) {
      setMessage(err.response?.data?.message || "Sell failed");
    }
  };

  return (
    <AppShell balance={walletBalance} onLogout={onLogout} isAdmin={isAdmin}>
      <div className="flex justify-center items-start md:items-center min-h-[calc(100vh-5rem)] p-6">
        <div className="bg-gray-900 p-8 rounded-xl w-full max-w-[520px] border border-gray-800">
          <h1 className="text-3xl font-bold mb-2">Trade {asset}</h1>
          <p className="text-gray-400 mb-6">Market or limit orders</p>

          <div className="grid grid-cols-2 gap-3 mb-6">
            <div className="bg-gray-800/80 rounded-lg p-4">
              <div className="text-xs text-gray-400 mb-1">Available cash</div>
              <div className="text-lg font-semibold text-emerald-400">
                ${Number(availableBalance).toLocaleString(undefined, {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </div>
              {marketPrice != null && (
                <div className="text-xs text-gray-500 mt-1">
                  Market ${Number(marketPrice).toLocaleString()}
                </div>
              )}
            </div>
            <div className="bg-gray-800/80 rounded-lg p-4">
              <div className="text-xs text-gray-400 mb-1">Available to sell</div>
              <div className="text-lg font-semibold text-amber-400">
                {formatQty(availableQuantity)} {asset}
              </div>
              <div className="text-xs text-gray-500 mt-1">
                Owned {formatQty(ownedQuantity)}
                {lockedQuantity > 0
                  ? ` · ${formatQty(lockedQuantity)} locked`
                  : ""}
              </div>
            </div>
          </div>

          <div className="mb-6">
            <label className="block mb-2 text-gray-400">Order type</label>
            <select
              value={orderType}
              onChange={(e) => setOrderType(e.target.value)}
              className="w-full p-3 rounded bg-gray-800"
            >
              <option value="market">Market</option>
              <option value="limit">Limit</option>
            </select>
          </div>

          <div className="mb-6">
            <div className="flex items-center justify-between mb-2">
              <label className="text-gray-400">Quantity</label>
              <div className="flex gap-2 text-xs">
                <button
                  type="button"
                  onClick={setMaxBuy}
                  disabled={!maxBuyQty || maxBuyQty <= 0}
                  className="text-emerald-400 hover:text-emerald-300 disabled:text-gray-600 disabled:cursor-not-allowed"
                >
                  Max buy
                </button>
                <span className="text-gray-600">|</span>
                <button
                  type="button"
                  onClick={setMaxSell}
                  disabled={availableQuantity <= 0}
                  className="text-amber-400 hover:text-amber-300 disabled:text-gray-600 disabled:cursor-not-allowed"
                >
                  Max sell
                </button>
              </div>
            </div>
            <input
              type="number"
              step="0.0001"
              placeholder="Quantity"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="w-full p-3 rounded bg-gray-800"
            />
            {maxBuyQty != null && maxBuyQty > 0 && (
              <p className="text-xs text-gray-500 mt-2">
                You can buy up to ~{formatQty(maxBuyQty)} {asset} with available cash
              </p>
            )}
          </div>

          {orderType === "limit" && (
            <input
              type="number"
              placeholder="Limit price"
              value={limitPrice}
              onChange={(e) => setLimitPrice(e.target.value)}
              className="w-full p-3 rounded bg-gray-800 mb-6"
            />
          )}

          <div className="flex gap-4">
            <button
              onClick={handleBuy}
              className="flex-1 bg-green-500 hover:bg-green-600 p-3 rounded-lg font-semibold"
            >
              Buy
            </button>
            <button
              onClick={handleSell}
              className="flex-1 bg-red-500 hover:bg-red-600 p-3 rounded-lg font-semibold"
            >
              Sell
            </button>
          </div>

          {message && <div className="mt-6 text-center text-lg">{message}</div>}
        </div>
      </div>
    </AppShell>
  );
}
