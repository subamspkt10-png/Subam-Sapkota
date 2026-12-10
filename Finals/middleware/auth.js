/**
Name: Subam Sapkota
Student Id:3182593
Final Project
 */
function requireAuth(req, res, next) {
    if (!req.session.user) {
        return res.redirect("/login");
    }

    next();
}

module.exports = requireAuth;