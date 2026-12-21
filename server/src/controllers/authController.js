import { loginUser, signupFan } from '../services/authService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { validateLoginPayload, validateSignupPayload } from '../validators/authValidator.js';

export const signup = asyncHandler(async (req, res) => {
  const payload = validateSignupPayload(req.body);
  const result = await signupFan(payload);
  res.status(201).json(result);
});

export const login = asyncHandler(async (req, res) => {
  const payload = validateLoginPayload(req.body);
  const result = await loginUser(payload);
  res.status(200).json(result);
});

export const getMe = asyncHandler(async (req, res) => {
  res.status(200).json({
    user: req.user,
  });
});

export const adminCheck = asyncHandler(async (req, res) => {
  res.status(200).json({
    status: 'ok',
    message: 'Admin access verified',
    user: req.user,
  });
});
