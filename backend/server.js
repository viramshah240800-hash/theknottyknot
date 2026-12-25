import "dotenv/config";
import app from "./app.js";
import { validateAuthConfig } from "./config/auth.js";
import connectDB from "./config/db.js";

const port = process.env.PORT || 5000;

async function startServer() {
  validateAuthConfig();
  await connectDB();

  app.listen(port, () => {
    console.log(`The Knotty Knot API is running on port ${port}`);
  });
}

startServer().catch((error) => {
  console.error(`Could not start the API server: ${error.message}`);
  process.exitCode = 1;
});
