const getAdminEmails = () =>
  (process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

const isAdminUser = (user) => {
  if (!user) return false;
  if (user.role === "admin") return true;
  return getAdminEmails().includes(user.email?.toLowerCase());
};

const adminMiddleware = (req, res, next) => {
  if (!isAdminUser(req.user)) {
    return res.status(403).json({ message: "Admin access required" });
  }
  next();
};

module.exports = adminMiddleware;
module.exports.isAdminUser = isAdminUser;
module.exports.getAdminEmails = getAdminEmails;
