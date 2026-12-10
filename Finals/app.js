/**
Name: Subam Sapkota
Student Id:3182593
Final Project
 */
//importing modules and database models
require("dotenv").config();
const mongoose = require("mongoose");
const express = require("express");
const nunjucks = require("nunjucks");
const path = require("path");
const Product = require("./models/Product");
const User = require("./models/User");
const bcrypt = require("bcrypt");
const session = require("express-session");
const { MongoStore } = require("connect-mongo");
const requireAuth = require("./middleware/auth");
const Delivery = require("./models/Delivery");
const InventoryRecord = require("./models/InventoryRecord");
const Order = require("./models/Order");
//express server
const app = express();
app.set("trust proxy", 1);
const PORT = process.env.PORT || 3001;
//middleware for static files and http 
app.use(express.static(path.join(__dirname, "public")));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
//mongoDB session management
app.use(session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    store: MongoStore.create({
        mongoUrl: process.env.MONGODB_URI,
        collectionName: "sessions"
    }),
    cookie: {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 1000 * 60 * 60 * 8
    }
}));
//user session information 
app.use((req, res, next) => {
    res.locals.user = req.session.user || null;
    next();
});
//nunjuck template
nunjucks.configure("views", {
    autoescape: true,
    express: app
});

app.set("view engine", "njk");
//for submitting weekly count
function getNextSubmission(products) {
    const startedProducts = products.filter(product =>
        product.weekStart
    );

    return startedProducts.length > 0
        ? Math.max(...startedProducts.map(product =>
            new Date(product.weekStart).getTime() + 60000
        ))
        : 0;
}
//dashboard segment
app.get("/", async (req, res, next) => {
    try {
        const products = await Product.find({
            isActive: { $ne: false }
        });

        const totalProducts = products.length;

        const sufficientStock = products.filter(product =>
            product.currentStock >= product.minimumStock &&
            product.currentStock > 0
        ).length;

        const lowStock = products.filter(product =>
            product.currentStock < product.minimumStock &&
            product.currentStock > 0
        ).length;

        const outOfStock = products.filter(product =>
            product.currentStock === 0
        ).length;

        res.render("dashboard.njk", {
            totalProducts,
            sufficientStock,
            lowStock,
            outOfStock
        });

    } catch (error) {
        next(error);
    }
});
//it displays items available
app.get("/products", async (req, res, next) => {    try {
        const products = await Product.find({
            isActive: { $ne: false }
        }).sort({
            productName: 1
        });

        res.render("products.njk", {
            products: products
        });

    } catch (error) {
        next(error);
    }
});
//handles new added products and need authentication to add products
app.post("/products/add", requireAuth, async (req, res, next) => {
    try {
        const product = new Product({
            productName: req.body.productName,
            category: req.body.category,
            unit: req.body.unit,
            minimumStock: req.body.minimumStock,
            currentStock: req.body.currentStock,
            orderingAmount: req.body.orderingAmount,
            usedWeekly: 0,
            isActive: true
        });

        await product.save();

        res.redirect("/products");

    } catch (error) {
        if (error.name !== "ValidationError") {
            return next(error);
        }

        try {
            const products = await Product.find({
                isActive: { $ne: false }
            }).sort({
                productName: 1
            });

            res.status(400).render("products.njk", {
                products: products,
                error: error.message
            });

        } catch (dbError) {
            next(dbError);
        }
    }
});
//handles remove product and need authentication to remove
app.post("/products/remove/:id", requireAuth, async (req, res, next) => {
    try {
        if (req.session.user.role !== "supervisor") {
            return res.status(403).send("Access denied");
        }

        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).send("Invalid product ID");
        }

        const activeOrder = await Order.findOne({
            product: req.params.id,
            status: { $in: ["Pending", "Ordered"] }
        });

        if (activeOrder) {
            const products = await Product.find({
                isActive: { $ne: false }
            }).sort({
                productName: 1
            });

            return res.status(400).render("products.njk", {
                products,
                error: "Cannot remove a product with an active order."
            });
        }

        const product = await Product.findOneAndUpdate(
            {
                _id: req.params.id,
                isActive: { $ne: false }
            },
            {
                $set: { isActive: false }
            },
            {
                new: true,
                runValidators: true
            }
        );

        if (!product) {
            return res.status(404).render("404.njk");
        }

        res.redirect("/products");

    } catch (error) {
        next(error);
    }
});
//display our current inventory 
app.get("/inventory", async (req, res, next) => {    try {
        const products = await Product.find({
            isActive: { $ne: false }
        }).sort({
            productName: 1
        });

        const nextSubmission = getNextSubmission(products);

        res.render("inventory.njk", {
            products,
            nextSubmission,
            success: req.query.success === "weekly"
                ? "Weekly count submitted successfully."
                : null
        });

    } catch (error) {
        next(error);
    }
});
//handles update inventory and require authentication to update inventory
app.post("/inventory/update/:id", requireAuth, async (req, res, next) => {
    const isAjax = req.get("Accept") === "application/json";

    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            if (isAjax) {
                return res.status(400).json({
                    error: "Invalid product ID"
                });
            }

            return res.status(400).send("Invalid product ID");
        }

        const product = await Product.findOne({
            _id: req.params.id,
            isActive: { $ne: false }
        });

        if (!product) {
            if (isAjax) {
                return res.status(404).json({
                    error: "Product not found"
                });
            }

            return res.status(404).send("Product not found");
        }

        const stock = req.body?.currentStock;

        if (
            (typeof stock !== "string" && typeof stock !== "number") ||
            String(stock).trim() === "" ||
            !Number.isFinite(Number(stock)) ||
            Number(stock) < 0
        ) {
            throw new Error("Invalid stock quantity");
        }

        product.currentStock = Number(stock);

        await product.save();

        const lowStock =
            product.currentStock < product.minimumStock ||
            product.currentStock === 0;

        let status = "Sufficient";

        if (product.currentStock === 0) {
            status = "Out of Stock";
        } else if (lowStock) {
            status = "* Order Required";
        }

        if (isAjax) {
            return res.json({
                success: true,
                currentStock: product.currentStock,
                lowStock: lowStock,
                status: status
            });
        }

        res.redirect("/inventory");

    } catch (error) {
        if (
            error.name === "ValidationError" ||
            error.message === "Invalid stock quantity"
        ) {
            if (isAjax) {
                return res.status(400).json({
                    error: error.message
                });
            }

            try {
                const products = await Product.find({
                    isActive: { $ne: false }
                }).sort({
                    productName: 1
                });

                return res.status(400).render("inventory.njk", {
                    products,
                    nextSubmission: getNextSubmission(products),
                    error: error.message
                });

            } catch (dbError) {
                return next(dbError);
            }
        }

        if (isAjax) {
            return res.status(500).json({
                error: "Unable to update inventory"
            });
        }

        next(error);
    }
});
//login page
app.get("/login", (req, res) => {
    if (req.session.user) {
        return res.redirect("/");
    }

    res.render("login.njk");
});
//user authentication using bcrypt and session
app.post("/login", async (req, res, next) => {
    try {
        const { username, password } = req.body;

        if (
            typeof username !== "string" ||
            typeof password !== "string" ||
            Buffer.byteLength(password, "utf8") > 72
        ) {
            return res.status(400).render("login.njk", {
                error: "Invalid username or password"
            });
        }

        const user = await User.findOne({
            username: username.trim().toLowerCase()
        }).select("+password");

        if (!user || !(await bcrypt.compare(password, user.password))) {
            return res.status(401).render("login.njk", {
                error: "Invalid username or password"
            });
        }

        req.session.regenerate(error => {
            if (error) {
                return next(error);
            }

            req.session.user = {
                id: user._id.toString(),
                fullName: user.fullName,
                username: user.username,
                role: user.role
            };

            req.session.save(error => {
                if (error) {
                    return next(error);
                }

                res.redirect("/");
            });
        });

    } catch (error) {
        next(error);
    }
});
//handles user logout and session
app.post("/logout", (req, res, next) => {
    req.session.destroy(error => {
        if (error) {
            return next(error);
        }

        res.clearCookie("connect.sid");
        res.redirect("/");
    });
});
//shows delivery information
app.get("/deliveries", async (req, res, next) => {    try {
        const products = await Product.find({
            isActive: { $ne: false }
        }).sort({
            productName: 1
        });

        const deliveries = await Delivery.find()
            .populate("product")
            .populate("receivedBy", "fullName")
            .sort({ deliveryDate: -1 })
            .lean();

        deliveries.forEach(delivery => {
            delivery.formattedDate =
                delivery.deliveryDate.toLocaleString("en-CA", {
                    timeZone: "America/Winnipeg"
                });
        });

        res.render("deliveries.njk", {
            products,
            deliveries,
            error: req.query.error === "invalid"
                ? "Invalid product or delivery quantity"
                : null
        });

    } catch (error) {
        next(error);
    }
});
//require authentication to recieve delivery and updates inventory
app.post("/deliveries/add", requireAuth, async (req, res, next) => {
    try {
        const quantity = Number(req.body.receivedQuantity);
        const productId = req.body.product;

        if (
            !Number.isFinite(quantity) ||
            quantity < 0.01 ||
            !mongoose.isValidObjectId(productId)
        ) {
            return res.redirect("/deliveries?error=invalid");
        }

        await mongoose.connection.transaction(async dbSession => {
            const product = await Product.findOne({
                _id: productId,
                isActive: { $ne: false }
            }).session(dbSession);

            if (!product) {
                throw new Error("Product not found");
            }

            const previousStock = product.currentStock;

            product.currentStock += quantity;

            await product.save({ session: dbSession });

            const delivery = new Delivery({
                product: product._id,
                receivedQuantity: quantity,
                deliveryDate: new Date(),
                receivedBy: req.session.user.id,
                previousStock: previousStock,
                updatedStock: product.currentStock
            });

            await delivery.save({ session: dbSession });
        });

        res.redirect("/deliveries");

    } catch (error) {
        if (
            error.name === "ValidationError" ||
            error.message === "Product not found"
        ) {
            return res.redirect("/deliveries?error=invalid");
        }

        next(error);
    }
});
//starts the weekly count and need authentication to access it
app.post("/inventory/start-week", requireAuth, async (req, res, next) => {
    try {
        const products = await Product.find({
            weekStart: null,
            isActive: { $ne: false }
        });

        const startDate = new Date();

        await mongoose.connection.transaction(async dbSession => {
            for (const product of products) {
                const currentProduct = await Product.findOne({
                    _id: product._id,
                    weekStart: null,
                    isActive: { $ne: false }
                }).session(dbSession);

                if (currentProduct) {
                    currentProduct.openingStock =
                        currentProduct.currentStock;

                    currentProduct.weekStart = startDate;

                    await currentProduct.save({
                        session: dbSession
                    });
                }
            }
        });

        res.redirect("/inventory");

    } catch (error) {
        next(error);
    }
});
//calculate used/weekly and update inventory
app.post("/inventory/submit-week", requireAuth, async (req, res, next) => {
    try {
        await mongoose.connection.transaction(async dbSession => {

            const products = await Product.find({
                weekStart: { $ne: null },
                isActive: { $ne: false }
            }).session(dbSession);

            const endDate = new Date();

            if (products.length === 0) {
                throw new Error(
                    "Please start the weekly count first."
                );
            }

            const recentlySubmitted = products.some(product =>
                endDate - product.weekStart < 60 * 1000
            );

            if (recentlySubmitted) {
                throw new Error(
                    "Please wait at least 60 seconds before submitting the weekly count."
                );
            }

            for (const product of products) {

                const deliveries = await Delivery.find({
                    product: product._id,
                    deliveryDate: {
                        $gte: product.weekStart,
                        $lt: endDate
                    }
                }).session(dbSession);

                const receivedStock = deliveries.reduce(
                    (total, delivery) =>
                        total + delivery.receivedQuantity, 0
                );

                const usedWeekly = Number((
                    product.openingStock +
                    receivedStock -
                    product.currentStock
                ).toFixed(6));

                if (usedWeekly < 0) {
                    throw new Error(
                        "Stock discrepancy: " + product.productName
                    );
                }

                const record = new InventoryRecord({
                    product: product._id,
                    openingStock: product.openingStock,
                    receivedStock: receivedStock,
                    closingStock: product.currentStock,
                    usedWeekly: usedWeekly,
                    periodStart: product.weekStart,
                    periodEnd: endDate,
                    countedBy: req.session.user.id
                });

                await record.save({ session: dbSession });

                product.usedWeekly = usedWeekly;
                product.openingStock = product.currentStock;
                product.weekStart = endDate;

                await product.save({ session: dbSession });
            }
        });

        res.redirect("/inventory?success=weekly");

    } catch (error) {
        if (
            error.message.startsWith("Stock discrepancy:") ||
            error.message === "Please start the weekly count first." ||
            error.message.startsWith("Please wait at least")
        ) {
            try {
                const products = await Product.find({
                    isActive: { $ne: false }
                }).sort({
                    productName: 1
                });

                return res.status(400).render("inventory.njk", {
                    products,
                    nextSubmission: getNextSubmission(products),
                    error: error.message
                });

            } catch (dbError) {
                return next(dbError);
            }
        }

        next(error);
    }
});
//displays the orders and recommend new order for low stock items
app.get("/orders", async (req, res, next) => {
    try {
        const products = await Product.find({            isActive: { $ne: false }
        }).sort({
            productName: 1
        });

        const orders = await Order.find()
            .populate("product")
            .populate("requestedBy", "fullName")
            .sort({ orderDate: -1 });

        const activeOrders = orders
            .filter(order =>
                order.product &&
                (
                    order.status === "Pending" ||
                    order.status === "Ordered"
                )
            )
            .map(order => order.product._id.toString());

        const recommendedProducts = products.filter(product =>
            product.currentStock < product.minimumStock &&
            !activeOrders.includes(product._id.toString())
        );

        res.render("orders.njk", {
            recommendedProducts,
            orders
        });

    } catch (error) {
        next(error);
    }
});
//create nww order and prevent duplicate orders
app.post("/orders/create/:id", requireAuth, async (req, res, next) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).send("Invalid product ID");
        }

        const product = await Product.findOne({
            _id: req.params.id,
            isActive: { $ne: false }
        });

        if (!product) {
            return res.status(404).send("Product not found");
        }

        if (product.currentStock >= product.minimumStock) {
            return res.redirect("/orders");
        }

        await Order.init();

        const existingOrder = await Order.findOne({
            product: product._id,
            status: { $in: ["Pending", "Ordered"] }
        });

        if (existingOrder) {
            return res.redirect("/orders");
        }

        const order = new Order({
            product: product._id,
            orderQuantity: product.orderingAmount,
            stockAtOrder: product.currentStock,
            minimumStock: product.minimumStock,
            status: "Pending",
            requestedBy: req.session.user.id,
            orderDate: new Date()
        });

        await order.save();

        res.redirect("/orders");

    } catch (error) {
        if (error.code === 11000) {
            return res.redirect("/orders");
        }

        next(error);
    }
});
//update the order status
app.post("/orders/ordered/:id", requireAuth, async (req, res, next) => {
    try {
        await Order.findOneAndUpdate(
            {
                _id: req.params.id,
                status: "Pending"
            },
            {
                $set: { status: "Ordered" }
            },
            { runValidators: true }
        );

        res.redirect("/orders");

    } catch (error) {
        next(error);
    }
});
//cancel order
app.post("/orders/cancel/:id", requireAuth, async (req, res, next) => {
    try {
        await Order.findOneAndUpdate(
            {
                _id: req.params.id,
                status: { $in: ["Pending", "Ordered"] }
            },
            {
                $set: { status: "Cancelled" }
            },
            { runValidators: true }
        );

        res.redirect("/orders");

    } catch (error) {
        next(error);
    }
});
//recieve new order and update inventory 
app.post("/orders/receive/:id", requireAuth, async (req, res, next) => {
    try {
        await mongoose.connection.transaction(async dbSession => {

            const order = await Order.findOne({
                _id: req.params.id,
                status: "Ordered"
            }).session(dbSession);

            if (!order) {
                return;
            }

            const product = await Product.findOne({
                _id: order.product,
                isActive: { $ne: false }
            }).session(dbSession);

            if (!product) {
                throw new Error("Product not found");
            }

            const previousStock = product.currentStock;

            product.currentStock += order.orderQuantity;

            await product.save({ session: dbSession });

            const delivery = new Delivery({
                product: product._id,
                receivedQuantity: order.orderQuantity,
                deliveryDate: new Date(),
                receivedBy: req.session.user.id,
                previousStock: previousStock,
                updatedStock: product.currentStock
            });

            await delivery.save({ session: dbSession });

            order.status = "Received";
            order.receivedDate = new Date();

            await order.save({ session: dbSession });
        });

        res.redirect("/orders");

    } catch (error) {
        next(error);
    }
});
//displays all history of inventory
app.get("/history", async (req, res, next) => {    try {
        const records = await InventoryRecord.find()
            .populate("product")
            .populate("countedBy", "fullName")
            .sort({ periodEnd: -1 })
            .lean();

        records.forEach(record => {
            record.startDate = record.periodStart.toLocaleDateString(
                "en-CA", { timeZone: "America/Winnipeg" }
            );

            record.endDate = record.periodEnd.toLocaleDateString(
                "en-CA", { timeZone: "America/Winnipeg" }
            );
        });

        res.render("history.njk", {
            records
        });

    } catch (error) {
        next(error);
    }
});
//generate csv report 
app.get("/reports", async (req, res, next) => {    try {
        const products = await Product.find({
            isActive: { $ne: false }
        }).sort({
            productName: 1
        });

        const totalProducts = products.length;

        const lowStockProducts = products.filter(product =>
            product.currentStock < product.minimumStock
        );

        const pendingOrders = await Order.countDocuments({
            status: "Pending"
        });

        const orderedProducts = await Order.countDocuments({
            status: "Ordered"
        });

        res.render("reports.njk", {
            products,
            totalProducts,
            lowStockProducts,
            pendingOrders,
            orderedProducts
        });

    } catch (error) {
        next(error);
    }
});
//download inventory report in CSV form
app.get("/reports/download", requireAuth, async (req, res, next) => {
    try {
        const products = await Product.find({
            isActive: { $ne: false }
        }).sort({
            productName: 1
        });

        function escapeCSV(value) {
            let text = String(value ?? "");

            if (
                /^[\s]*[=+\-@]/.test(text) ||
                /^[\t\r\n]/.test(text)
            ) {
                text = "'" + text;
            }

            return '"' + text.replace(/"/g, '""') + '"';
        }

        const rows = [
            [
                "Product Name",
                "Unit",
                "Minimum Stock",
                "Current Stock",
                "Used Weekly",
                "Ordering Amount",
                "Status"
            ]
        ];

        for (const product of products) {
            rows.push([
                product.productName,
                product.unit,
                product.minimumStock,
                product.currentStock,
                product.usedWeekly,
                product.orderingAmount,
                product.currentStock === 0
                    ? "Out of Stock"
                    : product.currentStock < product.minimumStock
                        ? "Order Required"
                        : "Sufficient"
            ]);
        }

        const csv = rows.map(row =>
            row.map(escapeCSV).join(",")
        ).join("\r\n");

        res.setHeader("Content-Type", "text/csv; charset=utf-8");

        res.setHeader(
            "Content-Disposition",
            'attachment; filename="sanitation_inventory.csv"'
        );

        res.send("\uFEFF" + csv);

    } catch (error) {
        next(error);
    }
});
//ApI end point for website name
app.get("/api/getName", (req, res) => {
    res.set("Access-Control-Allow-Origin", "*");

    res.json({
        name: "Sanitation Inventory Management System"
    });
});
//API end point for website image
app.get("/api/getImage", (req, res) => {
    res.set("Access-Control-Allow-Origin", "*");

    res.sendFile(
        path.join(__dirname, "public", "images", "background.jpg")
    );
});
//custom 404 handler
app.use((req, res) => {
    res.status(404).render("404.njk");
});
//custom 500 handler
app.use((error, req, res, next) => {
    console.error(error);

    if (res.headersSent) {
        return next(error);
    }

    res.status(500).render("500.njk");
});
//connection to mongo db and starting our express server
mongoose.connect(process.env.MONGODB_URI)
    .then(() => {
        console.log("MongoDB connected successfully");

        app.listen(PORT, () => {
            console.log(`App listening on port ${PORT}`);
        });
    })
    .catch((error) => {
        console.error("MongoDB connection failed:", error.message);
    });
