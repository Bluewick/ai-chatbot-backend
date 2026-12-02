import { GoogleGenAI } from "@google/genai";
import env_config from "./env.config.js";
import ApiError from "../utils/api_error.util.js";

let gemini_client = null;

export const get_gemini_client = () => {
  const api_key = env_config.gemini.api_key || process.env.GEMINI_API_KEY;

  if (!api_key || api_key.trim() === "") {
    throw ApiError.ai_error(
      "GEMINI_API_KEY is not configured on the server."
    );
  }

  if (!gemini_client) {
    gemini_client = new GoogleGenAI({ apiKey: api_key.trim() });
  }

  return gemini_client;
};

export const set_gemini_client_for_testing = (mock_client) => {
  gemini_client = mock_client;
};

export default get_gemini_client;
