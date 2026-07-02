import { useParams, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import api from "../api/axios";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";

export default function CoinDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [coin, setCoin] = useState(null);
  const [chartData, setChartData] = useState([]);
  const [days, setDays] = useState(1);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchCoin = async () => {
      try {
        const res = await api.get(`/market/coin/${id}`);
        setCoin(res.data);
        setError("");
      } catch (err) {
        setError("Failed to load coin data. Market cache may be refreshing.");
      }
    };

    fetchCoin();
  }, [id]);

  useEffect(() => {
    const fetchChart = async () => {
      try {
        const res = await api.get(`/market/coin/${id}/chart`, {
          params: { days },
        });

        let raw = res.data.prices;

        if (days >= 30) {
          raw = raw.filter((_, index) => index % 6 === 0);
        }

        const formatted = raw.map((point) => ({
          timestamp: point[0],
          price: point[1],
        }));

        setChartData(formatted);
      } catch (err) {
        console.error("Chart fetch failed");
      }
    };

    if (id) fetchChart();
  }, [id, days]);

  const CustomTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      const date = new Date(payload[0].payload.timestamp);

      return (
        <div className="bg-gray-800 p-3 rounded-lg border border-gray-700">
          <div className="text-sm text-gray-400">
            {date.toLocaleString()}
          </div>
          <div className="text-green-400 font-semibold">
            ${payload[0].value.toLocaleString()}
          </div>
        </div>
      );
    }

    return null;
  };

  if (error) {
    return (
      <div className="min-h-screen bg-gray-950 text-white flex items-center justify-center">
        {error}
      </div>
    );
  }

  if (!coin) {
    return (
      <div className="min-h-screen bg-gray-950 text-white flex items-center justify-center">
        Loading coin...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-950 text-white p-10">
      <div className="flex items-center gap-4 mb-8">
        <img
          src={coin.image?.large || coin.image}
          alt={coin.name}
          className="w-16"
        />
        <h1 className="text-4xl font-bold">{coin.name}</h1>
      </div>

      <div className="text-2xl mb-2">
        Price: ${coin.market_data.current_price.usd.toLocaleString()}
      </div>

      <div className="mb-8">
        24h Change:{" "}
        <span
          className={
            coin.market_data.price_change_percentage_24h > 0
              ? "text-green-400"
              : "text-red-400"
          }
        >
          {coin.market_data.price_change_percentage_24h?.toFixed(2)}%
        </span>
      </div>

      <div className="flex gap-4 mb-6">
        {[
          { label: "24H", value: 1 },
          { label: "7D", value: 7 },
          { label: "30D", value: 30 },
          { label: "90D", value: 90 },
          { label: "1Y", value: 365 },
        ].map((btn) => (
          <button
            key={btn.value}
            onClick={() => setDays(btn.value)}
            className={`px-4 py-2 rounded-lg ${
              days === btn.value
                ? "bg-green-500"
                : "bg-gray-800 hover:bg-gray-700"
            }`}
          >
            {btn.label}
          </button>
        ))}
      </div>

      <div className="bg-gray-900 p-6 rounded-xl mb-8">
        <ResponsiveContainer width="100%" height={350}>
          <LineChart data={chartData}>
            <CartesianGrid stroke="#222" />
            <XAxis
              dataKey="timestamp"
              tickFormatter={(value) =>
                days === 1
                  ? new Date(value).toLocaleTimeString()
                  : new Date(value).toLocaleDateString()
              }
              tick={{ fill: "#888" }}
              minTickGap={50}
            />
            <YAxis stroke="#888" domain={["auto", "auto"]} />
            <Tooltip content={<CustomTooltip />} />
            <Line
              type="monotone"
              dataKey="price"
              stroke="#22c55e"
              strokeWidth={2}
              dot={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="flex gap-4">
        <button
          onClick={() => navigate(`/coin/${id}/trade`)}
          className="bg-green-500 px-6 py-3 rounded-lg hover:bg-green-600"
        >
          Buy
        </button>
        <button
          onClick={() => navigate(`/coin/${id}/trade`)}
          className="bg-red-500 px-6 py-3 rounded-lg hover:bg-red-600"
        >
          Sell
        </button>
      </div>
    </div>
  );
}
