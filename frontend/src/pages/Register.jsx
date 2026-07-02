import { useState } from "react";
import api from "../api/axios";

export default function Register({ switchToLogin }) {

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const handleRegister = async (e) => {
    e.preventDefault();
    setError("");

    try {
      await api.post("/auth/register", {
        email,
        password,
      });

      switchToLogin();

    } catch (err) {
      setError("Registration failed. Email may already exist.");
    }
  };

  return (
    <div className="min-h-screen bg-gray-950 flex flex-col items-center justify-center px-4">

      <div className="mb-12 text-center">
        <h1 className="text-5xl font-black text-green-400">
          GOLD AI
        </h1>
        <p className="text-white text-lg mt-3">
          Create your trading account
        </p>
      </div>

      <form
        onSubmit={handleRegister}
        className="bg-gray-900 p-8 rounded-2xl w-full max-w-md space-y-6 shadow-2xl border border-gray-800"
      >
        <h2 className="text-xl font-semibold text-center text-gray-300">
          Sign Up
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
          Create Account
        </button>

        <p className="text-center text-gray-400 text-sm">
          Already have an account?{" "}
          <span
            className="text-green-400 cursor-pointer"
            onClick={switchToLogin}
          >
            Login
          </span>
        </p>
      </form>
    </div>
  );
}