const marketService = require("../services/marketService");
const { getHoldings } = require("../services/holdingsService");

const getPortfolio = async (req, res) => {
  try {
    const portfolio = await getHoldings(req.user._id);

    for (const asset in portfolio) {
      const marketData = marketService.getPrice(asset);

      if (marketData) {
        const currentValue = portfolio[asset].quantity * marketData.price;

        portfolio[asset].currentPrice = marketData.price;
        portfolio[asset].currentValue = currentValue;
        portfolio[asset].profitLoss = currentValue - portfolio[asset].totalSpent;
      }
    }

    let totalPortfolioValue = 0;
    let totalInvested = 0;

    for (const asset in portfolio) {
      totalPortfolioValue += portfolio[asset].currentValue || 0;
      totalInvested += portfolio[asset].totalSpent;
    }

    const summary = {
      totalInvested,
      totalPortfolioValue,
      totalProfitLoss: totalPortfolioValue - totalInvested,
    };

    res.json({ portfolio, summary });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
};

module.exports = { getPortfolio };
