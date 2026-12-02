import { performance } from "node:perf_hooks";
import env_config from "../config/env.config.js";
import get_gemini_client from "../config/gemini.config.js";
import ApiError from "../utils/api_error.util.js";

export const is_abort_error = (error) => {
  if (!error) return false;
  return (
    error.name === "AbortError" ||
    error.code === "ABORT_ERR" ||
    (typeof error.message === "string" &&
      error.message.toLowerCase().includes("abort"))
  );
};

export const build_system_instruction = (preferences = {}) => {
  const chatbot_name =
    typeof preferences?.chatbot_name === "string" &&
    preferences.chatbot_name.trim().length > 0
      ? preferences.chatbot_name.trim()
      : "Assistant";

  const base_instruction = [
    `You are ${chatbot_name}, a helpful, accurate, and conversational AI assistant.`,
    "Provide clear, well-structured answers using Markdown formatting when helpful.",
    "Maintain continuity with the conversation history and ask clarifying questions if a request is ambiguous.",
  ];

  if (
    typeof preferences?.system_persona === "string" &&
    preferences.system_persona.trim().length > 0
  ) {
    base_instruction.push(
      `User personalization instructions: ${preferences.system_persona.trim()}`
    );
  }

  return base_instruction.join("\n");
};

/**
 * Formats stored PostgreSQL messages into Gemini multi-turn contents.
 * Merges consecutive identical-role messages and ensures the sequence begins with a 'user' turn.
 */
export const format_gemini_contents = (
  history_messages = [],
  extra_user_prompt = null
) => {
  const turns = [];

  for (const msg of history_messages) {
    if (!msg || typeof msg.content !== "string" || msg.content.trim() === "") {
      continue;
    }

    if (msg.sender_role !== "user" && msg.sender_role !== "assistant") {
      continue;
    }

    const gemini_role = msg.sender_role === "assistant" ? "model" : "user";
    const text = msg.content;
    const previous_turn = turns[turns.length - 1];

    if (previous_turn && previous_turn.role === gemini_role) {
      previous_turn.parts[0].text += `\n\n${text}`;
    } else {
      turns.push({
        role: gemini_role,
        parts: [{ text }],
      });
    }
  }

  if (
    typeof extra_user_prompt === "string" &&
    extra_user_prompt.trim().length > 0
  ) {
    const previous_turn = turns[turns.length - 1];
    if (previous_turn && previous_turn.role === "user") {
      previous_turn.parts[0].text += `\n\n${extra_user_prompt.trim()}`;
    } else {
      turns.push({
        role: "user",
        parts: [{ text: extra_user_prompt.trim() }],
      });
    }
  }

  while (turns.length > 0 && turns[0].role !== "user") {
    turns.shift();
  }

  return turns;
};

export const generate_ai_response = async ({
  model = env_config.gemini.model,
  history_messages = [],
  system_instruction = "",
  abort_signal,
} = {}) => {
  const client = get_gemini_client();
  const contents = format_gemini_contents(history_messages);

  if (contents.length === 0) {
    throw ApiError.validation_error(
      "Cannot generate AI response without a user prompt."
    );
  }

  const start_time = performance.now();

  try {
    const config = {};
    if (system_instruction) {
      config.systemInstruction = system_instruction;
    }
    if (abort_signal) {
      config.abortSignal = abort_signal;
    }

    const response = await client.models.generateContent({
      model,
      contents,
      config,
    });

    const latency_ms = Math.max(1, Math.round(performance.now() - start_time));
    const text = typeof response?.text === "string" ? response.text.trim() : "";

    if (!text) {
      throw ApiError.ai_error("Gemini returned an empty response.");
    }

    return {
      content: text,
      prompt_tokens: response?.usageMetadata?.promptTokenCount ?? null,
      completion_tokens: response?.usageMetadata?.candidatesTokenCount ?? null,
      latency_ms,
    };
  } catch (error) {
    if (is_abort_error(error) || error instanceof ApiError) {
      throw error;
    }

    throw ApiError.ai_error(
      `Gemini API request failed: ${error.message || "Unknown provider error."}`
    );
  }
};

export async function* stream_ai_response({
  model = env_config.gemini.model,
  history_messages = [],
  system_instruction = "",
  abort_signal,
} = {}) {
  const client = get_gemini_client();
  const contents = format_gemini_contents(history_messages);

  if (contents.length === 0) {
    throw ApiError.validation_error(
      "Cannot stream AI response without a user prompt."
    );
  }

  const start_time = performance.now();
  let accumulated_text = "";
  let prompt_tokens = null;
  let completion_tokens = null;

  try {
    const config = {};
    if (system_instruction) {
      config.systemInstruction = system_instruction;
    }
    if (abort_signal) {
      config.abortSignal = abort_signal;
    }

    const stream = await client.models.generateContentStream({
      model,
      contents,
      config,
    });

    for await (const chunk of stream) {
      if (chunk?.usageMetadata) {
        if (chunk.usageMetadata.promptTokenCount !== undefined) {
          prompt_tokens = chunk.usageMetadata.promptTokenCount;
        }
        if (chunk.usageMetadata.candidatesTokenCount !== undefined) {
          completion_tokens = chunk.usageMetadata.candidatesTokenCount;
        }
      }

      const delta = typeof chunk?.text === "string" ? chunk.text : "";
      if (delta.length > 0) {
        accumulated_text += delta;
        yield {
          type: "chunk",
          chunk: delta,
        };
      }
    }

    const latency_ms = Math.max(1, Math.round(performance.now() - start_time));
    const final_content = accumulated_text.trim();

    if (!final_content) {
      throw ApiError.ai_error("Gemini stream produced an empty response.");
    }

    yield {
      type: "done",
      content: final_content,
      prompt_tokens,
      completion_tokens,
      latency_ms,
    };
  } catch (error) {
    if (is_abort_error(error) || error instanceof ApiError) {
      error.partial_content = accumulated_text.trim();
      error.prompt_tokens = prompt_tokens;
      error.completion_tokens = completion_tokens;
      error.latency_ms = Math.max(
        1,
        Math.round(performance.now() - start_time)
      );
      throw error;
    }

    throw ApiError.ai_error(
      `Gemini streaming request failed: ${error.message || "Unknown provider error."}`
    );
  }
}

const build_fallback_title = (prompt_text = "") => {
  const cleaned = prompt_text.replace(/\s+/g, " ").trim();
  if (!cleaned) {
    return "New Conversation";
  }
  return cleaned.length <= 60 ? cleaned : `${cleaned.slice(0, 57).trim()}...`;
};

export const generate_conversation_title = async ({
  first_prompt,
  model = env_config.gemini.model,
}) => {
  if (typeof first_prompt !== "string" || first_prompt.trim() === "") {
    return "New Conversation";
  }

  try {
    const client = get_gemini_client();
    const response = await client.models.generateContent({
      model,
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `Summarize the following user message into a concise chat title of 3 to 6 words. Output ONLY the plain title text with no quotes, no markdown, and no trailing period:\n\n${first_prompt.slice(0, 500)}`,
            },
          ],
        },
      ],
    });

    const raw_title = typeof response?.text === "string" ? response.text : "";
    const sanitized_title = raw_title
      .replace(/^["'`#*\s]+|["'`.*#\s]+$/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 120);

    return sanitized_title || build_fallback_title(first_prompt);
  } catch (_error) {
    return build_fallback_title(first_prompt);
  }
};
