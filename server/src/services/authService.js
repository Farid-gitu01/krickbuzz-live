import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { getEnv } from '../config/env.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';

export const BCRYPT_SALT_ROUNDS = 10;
export const JWT_EXPIRES_IN = '7d';

export function formatSafeUser(user) {
  return {
    id: String(user._id ?? user.id),
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

export async function hashPassword(plainPassword) {
  return bcrypt.hash(plainPassword, BCRYPT_SALT_ROUNDS);
}

export async function verifyPassword(plainPassword, passwordHash) {
  return bcrypt.compare(plainPassword, passwordHash);
}

export function signAuthToken(user) {
  const { jwtSecret } = getEnv();
  const userId = String(user._id ?? user.id);

  return jwt.sign(
    {
      sub: userId,
      userId,
      role: user.role,
    },
    jwtSecret,
    { expiresIn: JWT_EXPIRES_IN }
  );
}

export function verifyAuthToken(token) {
  const { jwtSecret } = getEnv();
  return jwt.verify(token, jwtSecret);
}

export async function signupFan({ name, email, password }) {
  const existingUser = await User.findOne({ email }).lean();
  if (existingUser) {
    throw new ApiError(409, 'Email is already registered');
  }

  const passwordHash = await hashPassword(password);

  let user;
  try {
    user = await User.create({
      name,
      email,
      passwordHash,
      role: 'fan',
      isActive: true,
    });
  } catch (error) {
    if (error?.code === 11000) {
      throw new ApiError(409, 'Email is already registered');
    }
    throw error;
  }

  const token = signAuthToken(user);
  return {
    token,
    user: formatSafeUser(user),
  };
}

export async function loginUser({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) {
    throw new ApiError(401, 'Invalid email or password');
  }

  const isMatch = await verifyPassword(password, user.passwordHash);
  if (!isMatch) {
    throw new ApiError(401, 'Invalid email or password');
  }

  if (!user.isActive) {
    throw new ApiError(401, 'Account is disabled');
  }

  const token = signAuthToken(user);
  return {
    token,
    user: formatSafeUser(user),
  };
}
