const axios = require("axios");

let cachedPrices = {};
let cachedMarketList = [];
let lastUpdated = null;
let isFetching = false;
let refreshCount = 0;
let retryTimeout = null;

const REFRESH_INTERVAL = 3 * 60 * 1000;
const CACHE_TTL = 5 * 60 * 1000;
const RETRY_ON_ERROR_MS = 90 * 1000;

const coinDetailCache = new Map();
const chartCache = new Map();

const coingecko = axios.create({
  baseURL: "https://api.coingecko.com/api/v3",
  timeout: 15_000,
  headers: { Accept: "application/json" },
});

coingecko.interceptors.request.use((config) => {
  const apiKey = process.env.COINGECKO_API_KEY;
  if (apiKey && apiKey.startsWith("CG-")) {
    config.headers["x-cg-demo-api-key"] = apiKey;
  }
  return config;
});

const scheduleRetry = () => {
  if (retryTimeout) return;
  retryTimeout = setTimeout(() => {
    retryTimeout = null;
    fetchMarketPrices();
  }, RETRY_ON_ERROR_MS);
};

const applyGoldFromCoin = (coin) => {
  if (coin.id === "pax-gold") {
    cachedPrices.PAXG = {
      price: coin.current_price,
      name: coin.name,
      change24h: coin.price_change_percentage_24h,
      type: "gold",
    };
  }

  if (coin.id === "tether-gold") {
    cachedPrices.XAUT = {
      price: coin.current_price,
      name: coin.name,
      change24h: coin.price_change_percentage_24h,
      type: "gold",
    };
  }

  const goldPrice = cachedPrices.PAXG?.price || cachedPrices.XAUT?.price;
  if (goldPrice) {
    cachedPrices.XAU = {
      price: goldPrice,
      name: "Gold (XAU/USD)",
      change24h: cachedPrices.PAXG?.change24h || cachedPrices.XAUT?.change24h,
      type: "gold",
    };
  }
};

const fetchGoldPrice = async () => {
  if (cachedPrices.XAU) return true;

  try {
    const response = await coingecko.get("/simple/price", {
      params: {
        ids: "pax-gold,tether-gold",
        vs_currencies: "usd",
        include_24hr_change: true,
      },
    });

    const paxg = response.data["pax-gold"];
    const xaut = response.data["tether-gold"];

    if (paxg) {
      cachedPrices.PAXG = {
        price: paxg.usd,
        name: "PAX Gold",
        change24h: paxg.usd_24h_change,
        type: "gold",
      };
    }

    if (xaut) {
      cachedPrices.XAUT = {
        price: xaut.usd,
        name: "Tether Gold",
        change24h: xaut.usd_24h_change,
        type: "gold",
      };
    }

    const goldPrice = paxg?.usd || xaut?.usd;
    if (goldPrice) {
      cachedPrices.XAU = {
        price: goldPrice,
        name: "Gold (XAU/USD)",
        change24h: paxg?.usd_24h_change || xaut?.usd_24h_change,
        type: "gold",
      };
    }

    return Boolean(cachedPrices.XAU);
  } catch (error) {
    const status = error.response?.status;
    console.error(
      `Gold price fetch failed${status ? ` (${status})` : ""}:`,
      error.response?.data?.status?.error_message || error.message
    );
    if (status === 429) scheduleRetry();
    return false;
  }
};

const fetchCryptoPrices = async () => {
  try {
    const response = await coingecko.get("/coins/markets", {
      params: {
        vs_currency: "usd",
        order: "market_cap_desc",
        per_page: 50,
        page: 1,
        sparkline: false,
      },
    });

    const nextPrices = { ...cachedPrices };

    for (const key of Object.keys(nextPrices)) {
      if (nextPrices[key].type === "crypto") {
        delete nextPrices[key];
      }
    }

    response.data.forEach((coin) => {
      nextPrices[coin.symbol.toUpperCase()] = {
        price: coin.current_price,
        name: coin.name,
        change24h: coin.price_change_percentage_24h,
        image: coin.image,
        marketCap: coin.market_cap,
        id: coin.id,
        type: "crypto",
      };

      if (coin.id === "pax-gold" || coin.id === "tether-gold") {
        applyGoldFromCoin(coin);
      }
    });

    cachedPrices = nextPrices;
    cachedMarketList = response.data;
    return true;
  } catch (error) {
    const status = error.response?.status;
    console.error(
      `Crypto market fetch failed${status ? ` (${status})` : ""}:`,
      error.response?.data?.status?.error_message || error.message
    );
    if (status === 429) {
      console.error("CoinGecko rate limit — keeping cached data, retry in 90s");
      scheduleRetry();
    }
    return false;
  }
};

const fetchMarketPrices = async () => {
  if (isFetching) return;
  isFetching = true;
  refreshCount++;

  try {
    console.log("Refreshing market prices (free API)...");
    const cryptoOk = await fetchCryptoPrices();

    if (!cachedPrices.XAU) {
      await fetchGoldPrice();
    }

    if (cryptoOk || Object.keys(cachedPrices).length > 0) {
      lastUpdated = new Date();
      console.log("Market prices updated at", lastUpdated);
    }
  } finally {
    isFetching = false;
  }
};

setInterval(fetchMarketPrices, REFRESH_INTERVAL);
fetchMarketPrices();

const getCached = (cache, key) => {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expires) {
    cache.delete(key);
    return null;
  }
  return entry.data;
};

const setCache = (cache, key, data) => {
  cache.set(key, { data, expires: Date.now() + CACHE_TTL });
};

const getCoinDetail = async (id) => {
  const cached = getCached(coinDetailCache, id);
  if (cached) return cached;

  const fromList = cachedMarketList.find((c) => c.id === id);
  if (fromList) {
    const detail = {
      id: fromList.id,
      name: fromList.name,
      image: { large: fromList.image },
      market_data: {
        current_price: { usd: fromList.current_price },
        price_change_percentage_24h: fromList.price_change_percentage_24h,
      },
    };
    setCache(coinDetailCache, id, detail);
    return detail;
  }

  if (!cachedPrices.BTC && Object.keys(cachedPrices).length === 0) {
    throw new Error("Market data loading — please wait a moment and refresh");
  }

  const response = await coingecko.get(`/coins/${id}`, {
    params: {
      localization: false,
      tickers: false,
      community_data: false,
      developer_data: false,
    },
  });

  setCache(coinDetailCache, id, response.data);
  return response.data;
};

const getCoinChart = async (id, days = 1) => {
  const key = `${id}-${days}`;
  const cached = getCached(chartCache, key);
  if (cached) return cached;

  const response = await coingecko.get(`/coins/${id}/market_chart`, {
    params: { vs_currency: "usd", days },
  });

  setCache(chartCache, key, response.data);
  return response.data;
};

const FALLBACK_PRICES = {
  BTC: { price: 63000, name: "Bitcoin", change24h: 0, type: "crypto", id: "bitcoin" },
  ETH: { price: 1750, name: "Ethereum", change24h: 0, type: "crypto", id: "ethereum" },
  SOL: { price: 140, name: "Solana", change24h: 0, type: "crypto", id: "solana" },
  XRP: { price: 0.55, name: "XRP", change24h: 0, type: "crypto", id: "ripple" },
  DOGE: { price: 0.12, name: "Dogecoin", change24h: 0, type: "crypto", id: "dogecoin" },
  ADA: { price: 0.45, name: "Cardano", change24h: 0, type: "crypto", id: "cardano" },
  XAU: { price: 2650, name: "Gold (XAU/USD)", change24h: 0, type: "gold" },
  PAXG: { price: 2650, name: "PAX Gold", change24h: 0, type: "gold", id: "pax-gold" },
};

const getPrice = (symbol) => {
  const upper = symbol?.toUpperCase();
  return cachedPrices[upper] || FALLBACK_PRICES[upper] || null;
};

const getAllPrices = () => cachedPrices;

const getMarketList = (limit = 10) => {
  return cachedMarketList.slice(0, limit);
};

const getGoldAssets = () => {
  return Object.entries(cachedPrices)
    .filter(([, data]) => data.type === "gold")
    .map(([symbol, data]) => ({ symbol, ...data }));
};

const getStatus = () => ({
  lastUpdated,
  assetCount: Object.keys(cachedPrices).length,
  hasData: Object.keys(cachedPrices).length > 0,
  mode: "free",
});

module.exports = {
  getPrice,
  getAllPrices,
  getMarketList,
  getGoldAssets,
  getStatus,
  getCoinDetail,
  getCoinChart,
};
