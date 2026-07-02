import { useState } from "react";
import api from "../api/axios";

export default function Login({ switchToRegister }) {

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");

    try {
      const response = await api.post("/auth/login", {
        email,
        password,
      });

      localStorage.setItem("token", response.data.token);
      window.location.reload();

    } catch (err) {
      setError("Invalid email or password");
    }
  };

  return (
    <div className="min-h-screen bg-gray-950 flex flex-col items-center justify-center px-4">

      <div className="mb-16 text-center border-b border-gray-700 pb-6">
        <h1 className="text-6xl font-black text-green-400">
          GOLD AI
        </h1>
        <p className="text-white text-lg mt-3">
          Trading platform
        </p>
      </div>

      <form
        onSubmit={handleLogin}
        className="bg-gray-900 p-8 rounded-2xl w-full max-w-md space-y-6 shadow-2xl border border-gray-800"
      >
        <h2 className="text-xl font-semibold text-center text-gray-300">
          Login
        </h2>

        {error && (
          <div className="text-red-400 text-sm text-center">
            {error}
          </div>
        )}

        <input
          type="email"
          placeholder="Email"
          className="w-full p-3 bg-gray-800 text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-green-400"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />

        <input
          type="password"
          placeholder="Password"
          className="w-full p-3 bg-gray-800 text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-green-400"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        <button
          type="submit"
          className="w-full bg-green-500 hover:bg-green-600 transition-all p-3 rounded-lg font-semibold"
        >
          Login
        </button>

        <p className="text-center text-gray-400 text-sm">
          Don't have an account?{" "}
          <span
            className="text-green-400 cursor-pointer"
            onClick={switchToRegister}
          >
            Create one
          </span>
        </p>
      </form>
    </div>
  );
}