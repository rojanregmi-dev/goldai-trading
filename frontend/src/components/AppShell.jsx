import { NavLink, useNavigate } from "react-router-dom";

export default function AppShell({ balance, onLogout, isAdmin, children }) {
  const navigate = useNavigate();

  const navItems = [
    { to: "/", label: "Markets", end: true },
    { to: "/news", label: "News" },
    { to: "/ai", label: "AI Agent" },
    { to: "/portfolio", label: "Portfolio" },
    { to: "/orders", label: "Orders" },
    { to: "/history", label: "History" },
    ...(isAdmin ? [{ to: "/admin", label: "Admin" }] : []),
  ];

  return (
    <div className="min-h-screen bg-gray-950 text-white">
      <header className="sticky top-0 z-50 border-b border-gray-800 bg-gray-950/95 backdrop-blur">
        <div className="flex items-center justify-between px-6 py-4">
          <button
            onClick={() => navigate("/")}
            className="text-left"
          >
            <h1 className="text-2xl font-black tracking-wider">
              <span className="text-white">GOLD</span>
              <span className="text-amber-400">AI</span>
            </h1>
            <p className="text-xs text-gray-500">Trading platform</p>
          </button>

          <nav className="hidden md:flex items-center gap-1">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `px-4 py-2 rounded-lg text-sm font-medium transition ${
                    isActive
                      ? "bg-amber-500/20 text-amber-400"
                      : "text-gray-400 hover:text-white hover:bg-gray-800"
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            <div className="text-sm text-gray-300 hidden sm:block">
              ${Number(balance).toLocaleString()}
            </div>
            <button
              onClick={onLogout}
              className="bg-red-500/90 hover:bg-red-600 px-4 py-2 rounded-lg text-sm transition"
            >
              Logout
            </button>
          </div>
        </div>

        <nav className="flex md:hidden gap-1 px-4 pb-3 overflow-x-auto">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition ${
                  isActive
                    ? "bg-amber-500/20 text-amber-400"
                    : "text-gray-400 hover:text-white"
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      </header>

      <main>{children}</main>
    </div>
  );
}
