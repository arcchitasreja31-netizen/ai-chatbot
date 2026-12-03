const User = require("../models/User");

const adminOnly = async (req, res, next) => {
    try {
        const user = await User.findById(req.userId).select("role");

        if (!user || user.role !== "admin") {
            return res.status(403).json({
                message: "Access denied. Admin privileges required."
            });
        }

        next();

    } catch (error) {
        console.error("Admin authorization error:", error.message);

        res.status(500).json({
            message: "Authorization failed."
        });
    }
};

module.exports = adminOnly;
