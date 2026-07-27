import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  BarChart,
  Bar,
} from "recharts";

const formatPrice = (value) => {
  if (value == null) return "—";
  return `$${Number(value).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
};

const ChartCard = ({ chart }) => {
  const data = (chart.points || []).map((p) => ({
    ...p,
    label: new Date(p.timestamp).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
    }),
  }));

  const isUp = (chart.change24h || 0) >= 0;

  return (
    <div className="bg-gray-950 border border-gray-800 rounded-xl p-3 mt-3">
      <div className="flex items-center gap-2 mb-2">
        {chart.image && (
          <img src={chart.image} alt="" className="w-6 h-6 rounded-full" />
        )}
        <span className="font-medium text-sm">{chart.label || chart.symbol}</span>
        <span className="text-xs text-gray-500">{chart.days}d chart</span>
        {chart.change24h != null && (
          <span className={`text-xs ml-auto ${isUp ? "text-green-400" : "text-red-400"}`}>
            {isUp ? "+" : ""}
            {Number(chart.change24h).toFixed(2)}%
          </span>
        )}
      </div>
      {data.length > 1 ? (
        <div className="h-36">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
              <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#6b7280" }} interval="preserveStartEnd" />
              <YAxis
                tick={{ fontSize: 10, fill: "#6b7280" }}
                domain={["auto", "auto"]}
                tickFormatter={(v) => `$${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
                width={48}
              />
              <Tooltip
                contentStyle={{ background: "#111827", border: "1px solid #374151", borderRadius: 8 }}
                labelStyle={{ color: "#9ca3af" }}
                formatter={(v) => [formatPrice(v), "Price"]}
              />
              <Line
                type="monotone"
                dataKey="price"
                stroke={isUp ? "#4ade80" : "#f87171"}
                strokeWidth={2}
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="text-xs text-gray-500">Chart data unavailable</p>
      )}
    </div>
  );
};

const ArticleCard = ({ article }) => {
  const inner = (
    <div className="flex gap-3 bg-gray-950 border border-gray-800 rounded-xl p-3 hover:border-amber-500/40 transition">
      {article.image && (
        <img
          src={article.image}
          alt=""
          className="w-16 h-16 rounded-lg object-cover shrink-0"
        />
      )}
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium leading-snug line-clamp-2">{article.title}</p>
        <p className="text-xs text-amber-400/80 mt-1">
          {article.publisher || article.source}
        </p>
        {article.body && (
          <p className="text-xs text-gray-500 mt-1 line-clamp-2">{article.body}</p>
        )}
      </div>
    </div>
  );

  if (article.url) {
    return (
      <a href={article.url} target="_blank" rel="noopener noreferrer" className="block mt-2">
        {inner}
      </a>
    );
  }

  return <div className="mt-2">{inner}</div>;
};

const MarketCards = ({ cards }) => (
  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mt-3">
    {cards.map((card) => {
      const isUp = (card.change24h || 0) >= 0;
      return (
        <div
          key={card.symbol}
          className="bg-gray-950 border border-gray-800 rounded-lg p-2.5"
        >
          <div className="flex items-center gap-1.5 mb-1">
            {card.image && (
              <img src={card.image} alt="" className="w-4 h-4 rounded-full" />
            )}
            <span className="text-xs font-semibold">{card.symbol}</span>
          </div>
          <p className="text-sm font-medium">{formatPrice(card.price)}</p>
          {card.change24h != null && (
            <p className={`text-xs ${isUp ? "text-green-400" : "text-red-400"}`}>
              {isUp ? "+" : ""}
              {Number(card.change24h).toFixed(2)}%
            </p>
          )}
        </div>
      );
    })}
  </div>
);

const PortfolioSummary = ({ portfolio }) => {
  const { summary, holdings } = portfolio;
  const chartData = (holdings || [])
    .filter((h) => h.currentValue > 0)
    .map((h) => ({ symbol: h.symbol, value: h.currentValue }));

  return (
    <div className="mt-3 space-y-2">
      <div className="grid grid-cols-3 gap-2">
        <div className="bg-gray-950 border border-gray-800 rounded-lg p-2 text-center">
          <p className="text-[10px] text-gray-500">Value</p>
          <p className="text-sm font-semibold">{formatPrice(summary.totalPortfolioValue)}</p>
        </div>
        <div className="bg-gray-950 border border-gray-800 rounded-lg p-2 text-center">
          <p className="text-[10px] text-gray-500">Invested</p>
          <p className="text-sm font-semibold">{formatPrice(summary.totalInvested)}</p>
        </div>
        <div className="bg-gray-950 border border-gray-800 rounded-lg p-2 text-center">
          <p className="text-[10px] text-gray-500">P/L</p>
          <p className={`text-sm font-semibold ${summary.totalProfitLoss >= 0 ? "text-green-400" : "text-red-400"}`}>
            {formatPrice(summary.totalProfitLoss)}
          </p>
        </div>
      </div>
      {chartData.length > 0 && (
        <div className="h-28 bg-gray-950 border border-gray-800 rounded-xl p-2">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <XAxis dataKey="symbol" tick={{ fontSize: 10, fill: "#6b7280" }} />
              <YAxis tick={{ fontSize: 10, fill: "#6b7280" }} width={40} />
              <Tooltip
                contentStyle={{ background: "#111827", border: "1px solid #374151" }}
                formatter={(v) => [formatPrice(v), "Value"]}
              />
              <Bar dataKey="value" fill="#f59e0b" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
};

export default function AgentRichContent({ richContent }) {
  if (!richContent) return null;

  const { charts, articles, marketCards, portfolio } = richContent;
  const hasContent =
    charts?.length || articles?.length || marketCards?.length || portfolio;

  if (!hasContent) return null;

  return (
    <div className="mt-3 space-y-1 border-t border-gray-800 pt-3">
      {charts?.map((chart) => (
        <ChartCard key={`${chart.symbol}-${chart.days}`} chart={chart} />
      ))}

      {marketCards?.length > 0 && <MarketCards cards={marketCards} />}

      {portfolio && <PortfolioSummary portfolio={portfolio} />}

      {articles?.length > 0 && (
        <div className="mt-2">
          <p className="text-[10px] uppercase tracking-wide text-gray-500 mb-1">Related headlines</p>
          {articles.map((article, i) => (
            <ArticleCard key={article.url || `${article.title}-${i}`} article={article} />
          ))}
        </div>
      )}
    </div>
  );
}
