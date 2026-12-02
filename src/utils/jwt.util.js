import jwt from "jsonwebtoken";
import env_config from "../config/env.config.js";

export const generate_token = (user) => {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
    },
    env_config.jwt.secret,
    {
      expiresIn: env_config.jwt.expires_in,
    }
  );
};

export const verify_token = (token) => {
  return jwt.verify(token, env_config.jwt.secret);
};
