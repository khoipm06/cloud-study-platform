import {
  BedrockRuntimeClient,
  ConverseCommand,
  InvokeModelCommand,
} from "@aws-sdk/client-bedrock-runtime";

export type AiConfiguration =
  | {
      provider: "bedrock";
      chat: string;
      embedding: string;
      region: string;
      key: string;
    }
  | {
      provider: "gemini";
      chat: string;
      embedding: string;
      region: string;
      key: string;
    }
  | {
      provider: "openai";
      chat: string;
      embedding: string;
      baseUrl: string;
      disableThinking: boolean;
      embeddingInputType: boolean;
      region: string;
      key: string;
    };
export function aiConfiguration(
  environment: Record<string, string | undefined> = process.env,
): AiConfiguration | null {
  const provider = environment.AI_PROVIDER || "bedrock";
  if (environment.AI_ENABLED !== "true") return null;
  if (provider === "bedrock" && environment.BEDROCK_CHAT_MODEL_ID)
    return {
      provider: "bedrock",
      chat: environment.BEDROCK_CHAT_MODEL_ID,
      embedding:
        environment.BEDROCK_EMBEDDING_MODEL_ID ||
        "amazon.titan-embed-text-v2:0",
      region: environment.AWS_REGION || "ap-southeast-1",
      key: "",
    };
  if (provider === "gemini" && environment.GEMINI_API_KEY)
    return {
      provider: "gemini",
      chat: environment.GEMINI_CHAT_MODEL || "gemini-2.5-flash",
      embedding: environment.GEMINI_EMBEDDING_MODEL || "gemini-embedding-001",
      region: "",
      key: environment.GEMINI_API_KEY,
    };
  if (
    provider === "openai" &&
    environment.OPENAI_API_KEY &&
    environment.OPENAI_CHAT_MODEL
  ) {
    let url: URL;
    try {
      url = new URL(environment.OPENAI_BASE_URL || "https://api.openai.com/v1");
    } catch {
      return null;
    }
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.search ||
      url.hash
    )
      return null;
    return {
      provider: "openai",
      chat: environment.OPENAI_CHAT_MODEL,
      embedding:
        environment.OPENAI_EMBEDDING_MODEL || "nvidia/nemotron-3.5-embed-1b",
      baseUrl: url.href.replace(/\/+$/, ""),
      disableThinking: environment.OPENAI_DISABLE_THINKING === "true",
      embeddingInputType: environment.OPENAI_EMBEDDING_INPUT_TYPE === "true",
      region: "",
      key: environment.OPENAI_API_KEY,
    };
  }
  return null;
}

export class AiProvider {
  constructor(readonly config: AiConfiguration) {}
  async json(
    system: string,
    data: unknown,
    signal: AbortSignal,
  ): Promise<unknown> {
    let text: string;
    if (this.config.provider === "bedrock") {
      const client = new BedrockRuntimeClient({ region: this.config.region });
      const result = await client.send(
        new ConverseCommand({
          modelId: this.config.chat,
          system: [
            {
              text:
                system + " Return exactly one JSON object without markdown.",
            },
          ],
          messages: [
            { role: "user", content: [{ text: JSON.stringify(data) }] },
          ],
          inferenceConfig: { maxTokens: 2000, temperature: 0.1 },
        }),
        { abortSignal: signal },
      );
      text =
        result.output?.message?.content
          ?.map((block) => block.text || "")
          .join("") || "";
    } else if (this.config.provider === "openai") {
      const bodyPayload: Record<string, unknown> = {
        model: this.config.chat,
        messages: [
          {
            role: "system",
            content:
              system + " Return exactly one JSON object without markdown.",
          },
          { role: "user", content: JSON.stringify(data) },
        ],
        temperature: 0.1,
        max_tokens: 2500,
        response_format: { type: "json_object" },
      };
      if (this.config.disableThinking)
        bodyPayload.chat_template_kwargs = { enable_thinking: false };
      const result = await fetch(this.config.baseUrl + "/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + this.config.key,
        },
        body: JSON.stringify(bodyPayload),
        signal,
        redirect: "error",
      });
      if (!result.ok) throw Error("AI provider request failed");
      const body: any = await result.json();
      text = body.choices?.[0]?.message?.content || "";
    } else {
      const result = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/" +
          encodeURIComponent(this.config.chat) +
          ":generateContent",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": this.config.key,
          },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: system }] },
            contents: [
              { role: "user", parts: [{ text: JSON.stringify(data) }] },
            ],
            generationConfig: {
              responseMimeType: "application/json",
              temperature: 0.1,
              maxOutputTokens: 2500,
            },
          }),
          signal,
          redirect: "error",
        },
      );
      if (!result.ok) throw Error("AI provider request failed");
      const body: any = await result.json();
      text =
        body.candidates?.[0]?.content?.parts
          ?.map((part: any) => part.text || "")
          .join("") || "";
    }
    if (text.length > 20000) throw Error("AI response exceeds the limit");
    return JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, ""));
  }
  async embed(
    text: string,
    signal: AbortSignal,
    kind: "query" | "passage" = "passage",
  ): Promise<number[]> {
    let vector: number[];
    if (this.config.provider === "bedrock") {
      const client = new BedrockRuntimeClient({ region: this.config.region });
      const result = await client.send(
        new InvokeModelCommand({
          modelId: this.config.embedding,
          contentType: "application/json",
          body: JSON.stringify({
            inputText: text.slice(0, 12000),
            dimensions: 1024,
            normalize: true,
          }),
        }),
        { abortSignal: signal },
      );
      vector = JSON.parse(new TextDecoder().decode(result.body)).embedding;
    } else if (this.config.provider === "openai") {
      const bodyPayload: Record<string, unknown> = {
        model: this.config.embedding,
        input: [text.slice(0, 12000)],
        dimensions: 1024,
      };
      if (this.config.embeddingInputType) {
        bodyPayload.input_type = kind;
        bodyPayload.truncate = "END";
      }
      const result = await fetch(this.config.baseUrl + "/embeddings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + this.config.key,
        },
        body: JSON.stringify(bodyPayload),
        signal,
        redirect: "error",
      });
      if (!result.ok) throw Error("Embedding request failed");
      vector = ((await result.json()) as any).data?.[0]?.embedding;
    } else {
      const result = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/" +
          encodeURIComponent(this.config.embedding) +
          ":embedContent",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": this.config.key,
          },
          body: JSON.stringify({
            model: "models/" + this.config.embedding,
            content: { parts: [{ text: text.slice(0, 12000) }] },
            outputDimensionality: 1024,
          }),
          signal,
          redirect: "error",
        },
      );
      if (!result.ok) throw Error("Embedding request failed");
      vector = ((await result.json()) as any).embedding?.values;
    }
    if (
      !Array.isArray(vector) ||
      vector.length !== 1024 ||
      !vector.every(Number.isFinite)
    )
      throw Error("Invalid embedding");
    return vector;
  }
  get indexKey() {
    return this.config.provider + ":" + this.config.embedding;
  }
}
