import { Server } from "socket.io";
import { get_user_by_id } from "../models/user.model.js";
import { ERROR_CODES } from "../utils/api_error.util.js";
import { verify_token } from "../utils/jwt.util.js";
import {
  get_user_room,
  register_chat_socket_handlers,
} from "./chat.socket.js";

let io_instance = null;

const extract_handshake_token = (socket) => {
  const auth_token = socket.handshake?.auth?.token;
  if (typeof auth_token === "string" && auth_token.trim().length > 0) {
    return auth_token.startsWith("Bearer ")
      ? auth_token.slice(7).trim()
      : auth_token.trim();
  }

  const header = socket.handshake?.headers?.authorization;
  if (typeof header === "string" && header.startsWith("Bearer ")) {
    return header.slice(7).trim();
  }

  return null;
};

export const initialize_socket_server = (http_server, cors_options) => {
  const io = new Server(http_server, {
    cors: cors_options,
    pingTimeout: 60000,
    pingInterval: 25000,
  });

  io.use(async (socket, next) => {
    try {
      const token = extract_handshake_token(socket);

      if (!token) {
        const err = new Error("Authentication token missing.");
        err.data = {
          code: ERROR_CODES.UNAUTHORIZED_ACCESS,
          message: "Authentication token missing.",
        };
        return next(err);
      }

      const decoded = verify_token(token);
      const user = await get_user_by_id(decoded.id);

      if (!user) {
        const err = new Error("Authenticated user account no longer exists.");
        err.data = {
          code: ERROR_CODES.UNAUTHORIZED_ACCESS,
          message: "Authenticated user account no longer exists.",
        };
        return next(err);
      }

      if (!user.is_active) {
        const err = new Error("Your account has been deactivated.");
        err.data = {
          code: ERROR_CODES.FORBIDDEN,
          message: "Your account has been deactivated.",
        };
        return next(err);
      }

      socket.user = {
        id: user.id,
        full_name: user.full_name,
        email: user.email,
        role: user.role,
        is_active: user.is_active,
      };

      return next();
    } catch (_error) {
      const err = new Error("Invalid or expired token.");
      err.data = {
        code: ERROR_CODES.UNAUTHORIZED_ACCESS,
        message: "Invalid or expired token.",
      };
      return next(err);
    }
  });

  io.on("connection", (socket) => {
    const user_room = get_user_room(socket.user.id);
    socket.join(user_room);

    register_chat_socket_handlers(io, socket);
  });

  io_instance = io;
  return io;
};

export const get_io = () => io_instance;

export default initialize_socket_server;
