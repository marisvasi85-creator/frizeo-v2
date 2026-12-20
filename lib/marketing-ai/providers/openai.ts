import OpenAI from "openai";
import { getProviderApiKey } from "./config";
import type {
  MarketingAICompletionRequest,
  MarketingAIProvider,
} from "./types";

export function createOpenAIProvider(model: string): MarketingAIProvider {
  return {
    id: "openai",
    isConfigured() {
      return Boolean(getProviderApiKey("openai"));
    },
    async complete(request: MarketingAICompletionRequest) {
      const apiKey = getProviderApiKey("openai");
      if (!apiKey) {
        throw new Error("Providerul OpenAI nu este configurat.");
      }

      const client = new OpenAI({ apiKey, timeout: 12_000, maxRetries: 0 });

      const completion = await client.chat.completions.create({
        model,
        temperature: request.temperature ?? 0.8,
        max_tokens: 900,
        messages: request.messages,
        response_format: request.jsonMode ? { type: "json_object" } : undefined,
      });

      const message = completion.choices[0]?.message?.content;
      request.onUsage?.({
        provider: "openai", model: completion.model || model,
        inputTokens: completion.usage?.prompt_tokens, outputTokens: completion.usage?.completion_tokens,
        outcome: message ? "success" : "failed",
      });
      if (!message) {
        throw new Error("Nu am primit răspuns de la AI");
      }

      return message;
    },
  };
}
