import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { sessionCookieName } from "../config/auth.js";
import asyncHandler from "../utils/asyncHandler.js";

const authenticate = asyncHandler(async (request, response, next) => {
  const token = request.cookies?.[sessionCookieName];

  if (!token) {
    return response.status(401).json({ message: "Please sign in to continue." });
  }

  let tokenPayload;

  try {
    tokenPayload = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ["HS256"],
    });
  } catch (error) {
    if (error.name === "TokenExpiredError" || error.name === "JsonWebTokenError") {
      return response.status(401).json({ message: "Your session has expired. Please sign in again." });
    }

    throw error;
  }

  const user = await User.findById(tokenPayload.sub)
    .select("_id name email mobile role")
    .lean();

  if (!user) {
    return response.status(401).json({ message: "Please sign in to continue." });
  }

  request.user = user;
  next();
});

export default authenticate;
