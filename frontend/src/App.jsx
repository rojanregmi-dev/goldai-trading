import { useEffect, useState } from "react";
import { Routes, Route } from "react-router-dom";
import CoinDetail from "./pages/CoinDetail";
import api from "./api/axios";
import Portfolio from "./pages/Portfolio";
import Trade from "./pages/Trade";
import OpenOrders from "./pages/OpenOrders";
import TradeHistory from "./pages/TradeHistory";
import News from "./pages/News";
import AIAssistant from "./pages/AIAssistant";
import AdminInsights from "./pages/AdminInsights";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";

export default function App() {
  const [balance, setBalance] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [authView, setAuthView] = useState("login");

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const res = await api.get("/profile");
        setBalance(res.data.balance);
        setIsAdmin(Boolean(res.data.isAdmin));
      } catch {
        setBalance(null);
        setIsAdmin(false);
      } finally {
        setLoading(false);
      }
    };

    checkAuth();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center text-white">
        Checking authentication...
      </div>
    );
  }

  if (balance === null) {
    return authView === "login" ? (
      <Login switchToRegister={() => setAuthView("register")} />
    ) : (
      <Register switchToLogin={() => setAuthView("login")} />
    );
  }

  const handleLogout = () => {
    localStorage.removeItem("token");
    setBalance(null);
    setIsAdmin(false);
    setAuthView("login");
  };

  const authProps = { balance, onLogout: handleLogout, isAdmin };

  return (
    <Routes>
      <Route path="/" element={<Dashboard {...authProps} />} />
      <Route path="/news" element={<News {...authProps} />} />
      <Route path="/ai" element={<AIAssistant {...authProps} />} />
      <Route path="/portfolio" element={<Portfolio {...authProps} />} />
      <Route path="/orders" element={<OpenOrders {...authProps} />} />
      <Route path="/history" element={<TradeHistory {...authProps} />} />
      <Route path="/admin" element={<AdminInsights {...authProps} />} />
      <Route path="/coin/:id" element={<CoinDetail {...authProps} />} />
      <Route path="/coin/:id/trade" element={<Trade {...authProps} />} />
    </Routes>
  );
}
