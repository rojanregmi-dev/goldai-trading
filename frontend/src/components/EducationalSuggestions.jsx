import { useEffect, useState } from "react";
import api from "../api/axios";

export default function EducationalSuggestions() {
  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await api.get("/suggestions");
        setSuggestions(res.data.suggestions || []);
      } catch (err) {
        console.error("Failed to load suggestions");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const markRead = async (id) => {
    try {
      await api.patch(`/suggestions/${id}/read`);
      setSuggestions((prev) =>
        prev.map((s) => (s._id === id ? { ...s, isRead: true } : s))
      );
    } catch (err) {
      console.error("Failed to mark read");
    }
  };

  if (loading || suggestions.length === 0) return null;

  const unread = suggestions.filter((s) => !s.isRead).length;

  return (
    <section className="mb-10">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-bold">
          Educational insights
          {unread > 0 && (
            <span className="ml-2 text-xs bg-amber-500 text-black px-2 py-0.5 rounded-full">
              {unread} new
            </span>
          )}
        </h2>
      </div>

      <div className="space-y-3">
        {suggestions.map((s) => (
          <div
            key={s._id}
            className={`border rounded-xl p-4 ${
              s.isRead
                ? "bg-gray-900/50 border-gray-800"
                : "bg-amber-500/5 border-amber-500/30"
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-xs font-semibold text-amber-400 uppercase">
                  {s.asset} · Educational
                </span>
                <h3 className="font-semibold mt-1">{s.title}</h3>
                <p className="text-sm text-gray-400 mt-2 whitespace-pre-wrap">{s.message}</p>
                {s.rationale && (
                  <p className="text-xs text-gray-500 mt-2 italic">Why: {s.rationale}</p>
                )}
              </div>
              {!s.isRead && (
                <button
                  onClick={() => markRead(s._id)}
                  className="text-xs text-amber-400 hover:text-amber-300 shrink-0"
                >
                  Mark read
                </button>
              )}
            </div>
            <p className="text-[10px] text-gray-600 mt-3">
              {new Date(s.createdAt).toLocaleString()} · Not financial advice
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
