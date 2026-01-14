import "dotenv/config";
import express from "express";
import health from "./routes/health";
import auth from "./routes/auth";
import products from "./routes/products";
import artists from "./routes/artists";
import categories from "./routes/categories";
import cart from "./routes/cart";
import orders from "./routes/orders";
import chatbot from "./routes/chatbot";

const app = express();
app.use(express.json());

app.use("/health", health);
app.use("/auth", auth);
app.use("/products", products);
app.use("/artists", artists);
app.use("/categories", categories);
app.use("/cart", cart);
app.use("/orders", orders);
app.use("/chatbot", chatbot);

// Basic error handler
app.use(
  (
    err: any,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    console.error(err);
    res.status(500).json({ ok: false, error: "Internal Server Error" });
  }
);

const port = Number(process.env.PORT || 3000);
app.listen(port, () => console.log(`🚀 API ready on http://localhost:${port}`));
