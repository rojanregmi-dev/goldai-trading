import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import api from "../api/axios";
import AppShell from "../components/AppShell";

const CATEGORIES = [
  { id: "all", label: "All News" },
  { id: "gold", label: "Gold" },
  { id: "crypto", label: "Crypto" },
];

export default function News({ balance, onLogout, isAdmin }) {
  const [articles, setArticles] = useState([]);
  const [sourceCount, setSourceCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get("q") || "");
  const category = searchParams.get("category") || "all";
  const navigate = useNavigate();

  const fetchNews = async () => {
    try {
      const res = await api.get("/news", {
        params: { category, limit: 30, search: search || undefined },
      });
      setArticles(res.data.articles);
      setSourceCount(res.data.sourceCount || 0);
    } catch (err) {
      console.error("News fetch failed");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    fetchNews();
    const interval = setInterval(fetchNews, 60000);
    return () => clearInterval(interval);
  }, [category, search]);

  const setCategory = (id) => {
    const params = new URLSearchParams(searchParams);
    params.set("category", id);
    setSearchParams(params);
  };

  const handleSearch = (e) => {
    e.preventDefault();
    const params = new URLSearchParams(searchParams);
    if (search) params.set("q", search);
    else params.delete("q");
    setSearchParams(params);
  };

  const formatDate = (date) =>
    new Date(date).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

  return (
    <AppShell balance={balance} onLogout={onLogout} isAdmin={isAdmin}>
      <div className="p-6 md:p-10 max-w-5xl mx-auto">
        <div className="mb-8">
          <h2 className="text-3xl font-bold mb-2">Market News</h2>
          <p className="text-gray-400">
            Headlines from crypto outlets, gold markets, and Google News
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-4 mb-8">
          <div className="flex gap-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setCategory(cat.id)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                  category === cat.id
                    ? cat.id === "gold"
                      ? "bg-amber-500 text-black"
                      : "bg-green-500 text-black"
                    : "bg-gray-800 text-gray-300 hover:bg-gray-700"
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleSearch} className="flex-1 flex gap-2">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search news..."
              className="flex-1 bg-gray-900 border border-gray-800 rounded-lg px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/50"
            />
            <button
              type="submit"
              className="bg-gray-800 hover:bg-gray-700 px-4 py-2 rounded-lg text-sm"
            >
              Search
            </button>
          </form>
        </div>

        {!loading && sourceCount > 0 && (
          <p className="text-xs text-gray-500 mb-6">
            Showing best matches from {sourceCount} publishers. Search to rank by relevance.
          </p>
        )}

        {loading ? (
          <div className="text-gray-400">Loading news...</div>
        ) : articles.length === 0 ? (
          <div className="text-gray-400 bg-gray-900 rounded-xl p-8 text-center">
            No articles found. Try a different filter.
          </div>
        ) : (
          <div className="space-y-4">
            {articles.map((article) => (
              <article
                key={article.id}
                className="bg-gray-900 border border-gray-800 rounded-xl p-5 hover:border-gray-700 transition"
              >
                <div className="flex gap-4">
                  {article.image && (
                    <img
                      src={article.image}
                      alt=""
                      className="w-20 h-20 rounded-lg object-cover hidden sm:block"
                    />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-xs text-amber-400/80 font-medium">
                        {article.publisher || article.source}
                      </span>
                      <span className="text-xs text-gray-600">•</span>
                      <span className="text-xs text-gray-500">
                        {formatDate(article.publishedAt)}
                      </span>
                    </div>

                    <h3 className="font-semibold text-lg mb-2 leading-snug">
                      {article.title}
                    </h3>

                    {article.body && (
                      <p className="text-gray-400 text-sm line-clamp-2 mb-3">
                        {article.body}
                      </p>
                    )}

                    <div className="flex gap-3">
                      <a
                        href={article.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm text-amber-400 hover:text-amber-300"
                      >
                        Read full article →
                      </a>
                      <button
                        onClick={() =>
                          navigate(`/ai?q=${encodeURIComponent(`Analyze this news: ${article.title}`)}`)
                        }
                        className="text-sm text-green-400 hover:text-green-300"
                      >
                        Ask AI about this
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
