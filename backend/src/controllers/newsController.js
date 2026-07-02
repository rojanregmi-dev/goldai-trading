const newsService = require("../services/newsService");

exports.getNews = async (req, res) => {
  try {
    const { category = "all", limit = 20, search = "" } = req.query;

    const data = newsService.getNews({
      category,
      limit: Math.min(Number(limit) || 20, 50),
      search,
    });

    res.json(data);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to fetch news" });
  }
};

exports.getArticle = async (req, res) => {
  try {
    const article = newsService.getArticleById(req.params.id);

    if (!article) {
      return res.status(404).json({ message: "Article not found" });
    }

    res.json(article);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to fetch article" });
  }
};
