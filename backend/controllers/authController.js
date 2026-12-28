import bcrypt from "bcryptjs";
import User from "../models/User.js";
import {
  clearSessionCookie,
  createSessionToken,
  setSessionCookie,
} from "../config/auth.js";
import asyncHandler from "../utils/asyncHandler.js";
import {
  validateLoginInput,
  validateProfileInput,
  validateRegistrationInput,
} from "../utils/authValidation.js";

function publicUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    mobile: user.mobile || "",
    role: user.role,
  };
}

export const register = asyncHandler(async (request, response) => {
  const validationMessage = validateRegistrationInput(request.body);

  if (validationMessage) {
    return response.status(400).json({ message: validationMessage });
  }

  const name = request.body.name.trim();
  const email = request.body.email.trim().toLowerCase();
  const mobile = request.body.mobile?.trim();
  const existingUser = await User.findOne({ email }).select("_id").lean();

  if (existingUser) {
    return response
      .status(409)
      .json({ message: "An account with this email already exists." });
  }

  const hashedPassword = await bcrypt.hash(request.body.password, 12);
  const user = new User({
    name,
    email,
    password: hashedPassword,
    ...(mobile ? { mobile } : {}),
  });

  try {
    await user.save();
  } catch (error) {
    if (error.code === 11000) {
      return response
        .status(409)
        .json({ message: "An account with this email already exists." });
    }

    throw error;
  }

  response.status(201).json({ user: publicUser(user) });
});

export const login = asyncHandler(async (request, response) => {
  const validationMessage = validateLoginInput(request.body);

  if (validationMessage) {
    return response.status(400).json({ message: validationMessage });
  }

  const email = request.body.email.trim().toLowerCase();
  const user = await User.findOne({ email }).select("+password");
  const passwordMatches =
    user && (await bcrypt.compare(request.body.password, user.password));

  if (!passwordMatches) {
    return response
      .status(401)
      .json({ message: "Email or password is incorrect." });
  }

  setSessionCookie(
    response,
    createSessionToken(user.id, user.role),
    user.role,
  );
  response.json({ user: publicUser(user) });
});

export const getCurrentUser = asyncHandler(async (request, response) => {
  response.json({ user: publicUser(request.user) });
});

export const updateProfile = asyncHandler(async (request, response) => {
  if (request.user.role !== "customer") {
    return response.status(403).json({
      message: "Only customer accounts can update profile details here.",
    });
  }

  const validationMessage = validateProfileInput(request.body);
  if (validationMessage) {
    return response.status(400).json({ message: validationMessage });
  }

  const user = await User.findById(request.user._id).select("+password");
  if (!user) {
    return response.status(404).json({ message: "Account not found." });
  }

  const nextEmail =
    request.body.email === undefined
      ? user.email
      : request.body.email.trim().toLowerCase();
  const isEmailChanging = nextEmail !== user.email;

  if (isEmailChanging) {
    if (typeof request.body.currentPassword !== "string") {
      return response.status(400).json({
        message: "Enter your current password to change your email address.",
      });
    }

    const passwordMatches = await bcrypt.compare(
      request.body.currentPassword,
      user.password,
    );
    if (!passwordMatches) {
      return response.status(401).json({
        message: "Your current password is incorrect.",
      });
    }

    const existingUser = await User.findOne({
      email: nextEmail,
      _id: { $ne: user._id },
    })
      .select("_id")
      .lean();
    if (existingUser) {
      return response.status(409).json({
        message: "An account with this email already exists.",
      });
    }
  }

  user.name = request.body.name.trim();
  user.mobile = request.body.mobile.trim();
  user.email = nextEmail;
  try {
    await user.save();
  } catch (error) {
    if (error.code === 11000 && isEmailChanging) {
      return response.status(409).json({
        message: "An account with this email already exists.",
      });
    }
    throw error;
  }

  response.json({ user: publicUser(user) });
});

export function logout(_request, response) {
  clearSessionCookie(response);
  response.json({ message: "You have been signed out." });
}
