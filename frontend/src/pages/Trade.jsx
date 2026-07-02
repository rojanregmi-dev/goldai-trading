import { useState } from "react";
import { useParams } from "react-router-dom";
import api from "../api/axios";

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
};

export default function Trade() {
  const { id } = useParams();
  const [quantity, setQuantity] = useState("");
  const [limitPrice, setLimitPrice] = useState("");
  const [orderType, setOrderType] = useState("market");
  const [message, setMessage] = useState("");

  const asset = SYMBOL_MAP[id] || id.toUpperCase();

  const handleBuy = async () => {
    try {
      if (orderType === "market") {
        const res = await api.post("/wallet/buy", {
          asset,
          quantity: Number(quantity),
        });
        setMessage(`Bought ${quantity} ${asset}. Balance: $${res.data.balance.toFixed(2)}`);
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
    } catch (err) {
      setMessage(err.response?.data?.message || "Sell failed");
    }
  };

  return (
    <div className="min-h-screen bg-gray-950 text-white flex justify-center items-center">
      <div className="bg-gray-900 p-8 rounded-xl w-[500px]">
        <h1 className="text-3xl font-bold mb-2">Trade {asset}</h1>
        <p className="text-gray-400 mb-6">Market or limit orders</p>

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

        <input
          type="number"
          step="0.0001"
          placeholder="Quantity"
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          className="w-full p-3 rounded bg-gray-800 mb-6"
        />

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
  );
}
