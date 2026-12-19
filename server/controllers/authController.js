import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";

import User from "../models/User.js";
import {
  getClientUrl,
  isEmailConfigured,
  sendPasswordResetEmail,
  sendVerificationEmail
} from "../services/emailService.js";

const EMAIL_TOKEN_EXPIRY_MS = 24 * 60 * 60 * 1000;
const PASSWORD_TOKEN_EXPIRY_MS = 60 * 60 * 1000;

const createToken = () => randomBytes(32).toString("hex");
const hashToken = (token) =>
  createHash("sha256").update(token).digest("hex");
const normalizeEmail = (email) =>
  typeof email === "string" ? email.trim().toLowerCase() : "";
const publicUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  phone: user.phone,
  addresses: user.addresses,
  emailVerified: user.emailVerified,
  role: user.role
});
const adminUserView = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  phone: user.phone,
  role: user.role,
  isActive: user.isActive,
  emailVerified: user.emailVerified,
  createdAt: user.createdAt
});

const generateToken = (user) =>
  jwt.sign(
    {
      id: user._id,
      role: user.role,
      tokenVersion: user.tokenVersion
    },
    process.env.JWT_SECRET,
    { expiresIn: "1d" }
  );

const createEmailToken = async (user, purpose) => {
  const token = createToken();
  const isVerification = purpose === "verification";
  user[isVerification ? "emailVerificationTokenHash" : "passwordResetTokenHash"] =
    hashToken(token);
  user[isVerification ? "emailVerificationExpiresAt" : "passwordResetExpiresAt"] =
    new Date(
      Date.now() +
        (isVerification ? EMAIL_TOKEN_EXPIRY_MS : PASSWORD_TOKEN_EXPIRY_MS)
    );
  await user.save();
  return token;
};

const emailConfigurationError = (res) =>
  res.status(503).json({
    success: false,
    message: "Email delivery is not configured. Contact the site administrator."
  });

const hasValidAddressFields = (body) =>
  body &&
  typeof body === "object" &&
  !Array.isArray(body);

const addressFields = [
  "label",
  "fullName",
  "phone",
  "addressLine1",
  "addressLine2",
  "city",
  "state",
  "postalCode",
  "country",
  "isDefault"
];

const getAddressChanges = (body) =>
  Object.fromEntries(
    addressFields
      .filter((field) => Object.prototype.hasOwnProperty.call(body, field))
      .map((field) => [field, body[field]])
  );

const loadUser = (id) => User.findById(id);

export const login = async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body?.email);
    const password = req.body?.password;

    if (!email || typeof password !== "string" || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required"
      });
    }

    const user = await User.findOne({ email }).select("+password");
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password"
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: "Your account has been disabled"
      });
    }

    if (user.role === "customer" && !user.emailVerified) {
      return res.status(403).json({
        success: false,
        code: "EMAIL_NOT_VERIFIED",
        message: "Verify your email address before signing in."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Login successful",
      token: generateToken(user),
      user: publicUser(user)
    });
  } catch (error) {
    return next(error);
  }
};

export const register = async (req, res, next) => {
  try {
    const name =
      typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const email = normalizeEmail(req.body?.email);
    const password = req.body?.password;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Name, email and password are required"
      });
    }
    if (name.length > 100) {
      return res.status(400).json({
        success: false,
        message: "Name must be 100 characters or fewer"
      });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid email address"
      });
    }
    if (typeof password !== "string" || password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 8 characters"
      });
    }
    if (
      process.env.NODE_ENV === "production" &&
      !isEmailConfigured()
    ) {
      return emailConfigurationError(res);
    }
    if (await User.exists({ email })) {
      return res.status(409).json({
        success: false,
        message: "Email already registered"
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({
      name,
      email,
      password: passwordHash,
      role: "customer",
      emailVerified: false
    });
    const token = await createEmailToken(user, "verification");
    const sent = await sendVerificationEmail(user, token);

    return res.status(201).json({
      success: true,
      message: sent
        ? "Account created. Check your email to verify your account."
        : "Account created. Verify your email using the local development link.",
      ...(sent
        ? {}
        : { verificationUrl: getClientUrl("verify-email", token) })
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Email already registered"
      });
    }
    return next(error);
  }
};

export const verifyEmail = async (req, res, next) => {
  try {
    const token = req.body?.token;
    if (typeof token !== "string" || !token) {
      return res.status(400).json({
        success: false,
        message: "Verification token is required"
      });
    }

    const user = await User.findOne({
      emailVerificationTokenHash: hashToken(token),
      emailVerificationExpiresAt: { $gt: new Date() }
    }).select("+emailVerificationTokenHash +emailVerificationExpiresAt");

    if (!user) {
      return res.status(400).json({
        success: false,
        message: "This verification link is invalid or has expired."
      });
    }

    user.emailVerified = true;
    user.emailVerificationTokenHash = undefined;
    user.emailVerificationExpiresAt = undefined;
    await user.save();

    return res.json({
      success: true,
      message: "Email verified. You can now sign in."
    });
  } catch (error) {
    return next(error);
  }
};

export const resendVerification = async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body?.email);
    if (!email) {
      return res.status(400).json({
        success: false,
        message: "Email is required"
      });
    }
    if (
      process.env.NODE_ENV === "production" &&
      !isEmailConfigured()
    ) {
      return emailConfigurationError(res);
    }

    const user = await User.findOne({ email, role: "customer" });
    let verificationUrl;
    if (user && !user.emailVerified) {
      const token = await createEmailToken(user, "verification");
      const sent = await sendVerificationEmail(user, token);
      if (!sent) verificationUrl = getClientUrl("verify-email", token);
    }

    return res.json({
      success: true,
      message: "If the account needs verification, a link has been sent.",
      ...(verificationUrl ? { verificationUrl } : {})
    });
  } catch (error) {
    return next(error);
  }
};

export const requestPasswordReset = async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body?.email);
    if (!email) {
      return res.status(400).json({
        success: false,
        message: "Email is required"
      });
    }
    if (
      process.env.NODE_ENV === "production" &&
      !isEmailConfigured()
    ) {
      return emailConfigurationError(res);
    }

    const user = await User.findOne({ email });
    let passwordResetUrl;
    if (user) {
      const token = await createEmailToken(user, "passwordReset");
      const sent = await sendPasswordResetEmail(user, token);
      if (!sent) passwordResetUrl = getClientUrl("reset-password", token);
    }

    return res.json({
      success: true,
      message: "If an account exists for that email, reset instructions have been sent.",
      ...(passwordResetUrl ? { passwordResetUrl } : {})
    });
  } catch (error) {
    return next(error);
  }
};

export const resetPassword = async (req, res, next) => {
  try {
    const { token, password } = req.body || {};
    if (typeof token !== "string" || !token) {
      return res.status(400).json({
        success: false,
        message: "Password reset token is required"
      });
    }
    if (typeof password !== "string" || password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 8 characters"
      });
    }

    const user = await User.findOne({
      passwordResetTokenHash: hashToken(token),
      passwordResetExpiresAt: { $gt: new Date() }
    }).select("+passwordResetTokenHash +passwordResetExpiresAt");
    if (!user) {
      return res.status(400).json({
        success: false,
        message: "This password reset link is invalid or has expired."
      });
    }

    user.password = await bcrypt.hash(password, 12);
    user.passwordResetTokenHash = undefined;
    user.passwordResetExpiresAt = undefined;
    user.tokenVersion += 1;
    await user.save();

    return res.json({
      success: true,
      message: "Password reset successfully. Please sign in with your new password."
    });
  } catch (error) {
    return next(error);
  }
};

export const createUser = async (req, res, next) => {
  try {
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const email = normalizeEmail(req.body?.email);
    const { password, role } = req.body || {};
    if (!name || name.length > 100 || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Name (up to 100 characters), email and password are required"
      });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid email address"
      });
    }
    if (typeof password !== "string" || password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 8 characters"
      });
    }
    if (role && !["admin", "pharmacist", "staff"].includes(role)) {
      return res.status(400).json({
        success: false,
        message: "Role must be admin, pharmacist or staff"
      });
    }
    if (await User.exists({ email })) {
      return res.status(409).json({
        success: false,
        message: "Email already registered"
      });
    }

    const user = await User.create({
      name,
      email,
      password: await bcrypt.hash(password, 12),
      role: role || "staff",
      emailVerified: true
    });
    return res.status(201).json({
      success: true,
      message: "User created successfully",
      user: adminUserView(user)
    });
  } catch (error) {
    return next(error);
  }
};

export const getAdminUsers = async (req, res, next) => {
  try {
    const page = Math.max(1, Math.floor(Number(req.query.page) || 1));
    const limit = Math.min(100, Math.max(1, Math.floor(Number(req.query.limit) || 25)));
    const filter = {};
    if (req.query.role) {
      if (!["admin", "pharmacist", "staff", "customer"].includes(req.query.role)) {
        return res.status(400).json({ success: false, message: "Choose a valid user role" });
      }
      filter.role = req.query.role;
    }
    if (req.query.isActive === "true" || req.query.isActive === "false") {
      filter.isActive = req.query.isActive === "true";
    }
    if (typeof req.query.search === "string" && req.query.search.trim()) {
      const search = req.query.search.trim().slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const pattern = new RegExp(search, "i");
      filter.$or = [{ name: pattern }, { email: pattern }];
    }

    const [users, total] = await Promise.all([
      User.find(filter)
        .select("name email phone role isActive emailVerified createdAt")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      User.countDocuments(filter)
    ]);
    return res.json({
      success: true,
      users: users.map(adminUserView),
      total,
      page,
      pages: Math.ceil(total / limit)
    });
  } catch (error) {
    return next(error);
  }
};

export const updateAdminUser = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.userId)) {
      return res.status(404).json({ success: false, message: "User not found" });
    }
    const user = await User.findById(req.params.userId);
    if (!user) return res.status(404).json({ success: false, message: "User not found" });
    const { name, phone, role, isActive } = req.body || {};
    if (name === undefined && phone === undefined && role === undefined && isActive === undefined) {
      return res.status(400).json({ success: false, message: "Provide at least one user field to update" });
    }
    if (name !== undefined) {
      if (typeof name !== "string" || !name.trim() || name.trim().length > 100) {
        return res.status(400).json({ success: false, message: "Name must be between 1 and 100 characters" });
      }
      user.name = name.trim();
    }
    if (phone !== undefined) {
      if (typeof phone !== "string" || phone.trim().length > 30) {
        return res.status(400).json({ success: false, message: "Phone number must be 30 characters or fewer" });
      }
      user.phone = phone.trim();
    }
    if (role !== undefined && !["admin", "pharmacist", "staff", "customer"].includes(role)) {
      return res.status(400).json({ success: false, message: "Choose a valid user role" });
    }
    if (isActive !== undefined && typeof isActive !== "boolean") {
      return res.status(400).json({ success: false, message: "Active status must be true or false" });
    }

    const removesActiveAdmin =
      user.role === "admin" &&
      user.isActive &&
      ((role !== undefined && role !== "admin") || isActive === false);
    if (removesActiveAdmin) {
      const activeAdmins = await User.countDocuments({ role: "admin", isActive: true });
      if (activeAdmins <= 1) {
        return res.status(409).json({
          success: false,
          message: "The last active admin account cannot be disabled or demoted"
        });
      }
    }
    if (
      user._id.toString() === req.user.id.toString() &&
      ((role !== undefined && role !== user.role) || isActive === false)
    ) {
      return res.status(409).json({
        success: false,
        message: "You cannot disable or change the role of your own account"
      });
    }
    const credentialsChanged =
      (role !== undefined && role !== user.role) ||
      (isActive !== undefined && isActive !== user.isActive);
    if (role !== undefined) user.role = role;
    if (isActive !== undefined) user.isActive = isActive;
    if (credentialsChanged) user.tokenVersion += 1;
    await user.save();
    return res.json({ success: true, user: adminUserView(user) });
  } catch (error) {
    return next(error);
  }
};

export const getMe = (req, res) =>
  res.json({ success: true, user: req.user });

export const updateMe = async (req, res, next) => {
  try {
    const user = await loadUser(req.user.id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Account not found"
      });
    }

    const { name, phone } = req.body || {};
    if (name !== undefined) {
      if (typeof name !== "string" || !name.trim() || name.trim().length > 100) {
        return res.status(400).json({
          success: false,
          message: "Name must be between 1 and 100 characters"
        });
      }
      user.name = name.trim();
    }
    if (phone !== undefined) {
      if (typeof phone !== "string" || phone.trim().length > 30) {
        return res.status(400).json({
          success: false,
          message: "Phone number must be 30 characters or fewer"
        });
      }
      user.phone = phone.trim();
    }
    if (name === undefined && phone === undefined) {
      return res.status(400).json({
        success: false,
        message: "Provide a name or phone number to update"
      });
    }

    await user.save();
    return res.json({ success: true, user: publicUser(user) });
  } catch (error) {
    return next(error);
  }
};

export const addAddress = async (req, res, next) => {
  try {
    if (!hasValidAddressFields(req.body)) {
      return res.status(400).json({
        success: false,
        message: "Address details are required"
      });
    }
    const user = await loadUser(req.user.id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Account not found"
      });
    }

    const address = getAddressChanges(req.body);
    if (user.addresses.length === 0) address.isDefault = true;
    if (address.isDefault) {
      user.addresses.forEach((savedAddress) => {
        savedAddress.isDefault = false;
      });
    }
    user.addresses.push(address);
    await user.save();
    return res.status(201).json({
      success: true,
      addresses: user.addresses
    });
  } catch (error) {
    return next(error);
  }
};

export const updateAddress = async (req, res, next) => {
  try {
    if (!hasValidAddressFields(req.body)) {
      return res.status(400).json({
        success: false,
        message: "Address changes are required"
      });
    }
    const user = await loadUser(req.user.id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Account not found"
      });
    }
    const address = user.addresses.id(req.params.addressId);
    if (!address) {
      return res.status(404).json({
        success: false,
        message: "Address not found"
      });
    }

    const changes = getAddressChanges(req.body);
    if (Object.keys(changes).length === 0) {
      return res.status(400).json({
        success: false,
        message: "Provide at least one valid address field"
      });
    }
    if (changes.isDefault === true) {
      user.addresses.forEach((savedAddress) => {
        savedAddress.isDefault = false;
      });
    }
    Object.assign(address, changes);
    await user.save();
    return res.json({ success: true, addresses: user.addresses });
  } catch (error) {
    return next(error);
  }
};

export const deleteAddress = async (req, res, next) => {
  try {
    const user = await loadUser(req.user.id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Account not found"
      });
    }
    const address = user.addresses.id(req.params.addressId);
    if (!address) {
      return res.status(404).json({
        success: false,
        message: "Address not found"
      });
    }
    const wasDefault = address.isDefault;
    address.deleteOne();
    if (wasDefault && user.addresses.length > 0) {
      user.addresses[0].isDefault = true;
    }
    await user.save();
    return res.json({ success: true, addresses: user.addresses });
  } catch (error) {
    return next(error);
  }
};
