import { useEffect, useState } from "react";
import api from "../api/axios";
import AppShell from "../components/AppShell";

export default function OpenOrders({ balance, onLogout, isAdmin }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadOrders = async () => {
    try {
      const res = await api.get("/orders?status=open");
      setOrders(res.data);
    } catch (error) {
      console.error("Failed to load orders:", error);
    } finally {
      setLoading(false);
    }
  };

  const cancelOrder = async (orderId) => {
    try {
      await api.patch(`/orders/${orderId}/cancel`);
      loadOrders();
    } catch (error) {
      console.error("Failed to cancel order:", error);
    }
  };

  useEffect(() => {
    loadOrders();
    const interval = setInterval(loadOrders, 10000);
    return () => clearInterval(interval);
  }, []);

  if (loading) {
    return (
      <AppShell balance={balance} onLogout={onLogout} isAdmin={isAdmin}>
        <div className="flex justify-center items-center min-h-[50vh] text-gray-400">
          Loading orders...
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell balance={balance} onLogout={onLogout} isAdmin={isAdmin}>
      <div className="p-6 md:p-10">
        <h1 className="text-4xl font-bold mb-8">Open orders</h1>

        {orders.length === 0 ? (
          <div className="bg-gray-900 rounded-xl p-8 text-center text-gray-400">
            No open orders
          </div>
        ) : (
          <div className="bg-gray-900 rounded-xl overflow-hidden">
            <table className="w-full">
              <thead className="bg-gray-800">
                <tr>
                  <th className="p-4 text-left">Asset</th>
                  <th className="p-4 text-left">Side</th>
                  <th className="p-4 text-left">Type</th>
                  <th className="p-4 text-left">Qty</th>
                  <th className="p-4 text-left">Limit</th>
                  <th className="p-4 text-left">Status</th>
                  <th className="p-4 text-left"></th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order._id} className="border-t border-gray-800">
                    <td className="p-4">{order.asset}</td>
                    <td
                      className={`p-4 font-semibold ${
                        order.side === "buy" ? "text-green-400" : "text-red-400"
                      }`}
                    >
                      {order.side.toUpperCase()}
                    </td>
                    <td className="p-4">{order.orderType}</td>
                    <td className="p-4">{order.quantity}</td>
                    <td className="p-4">${order.limitPrice}</td>
                    <td className="p-4">{order.status}</td>
                    <td className="p-4">
                      <button
                        onClick={() => cancelOrder(order._id)}
                        className="bg-red-500 hover:bg-red-600 px-4 py-2 rounded-lg"
                      >
                        Cancel
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppShell>
  );
}
