const TAVILY_URL = "https://api.tavily.com/search";

export interface TavilyResult {
  title: string;
  url: string;
  content: string;
  score?: number;
  published_date?: string;
}

export interface TavilyResponse {
  query: string;
  answer?: string;
  results: TavilyResult[];
  response_time?: number;
}

export interface TavilySearchOptions {
  searchDepth?: "basic" | "advanced";
  topic?: "general" | "news" | "finance";
  timeRange?: "day" | "week" | "month" | "year";
  maxResults?: number;
  includeAnswer?: boolean;
  includeDomains?: string[];
  excludeDomains?: string[];
  signal?: AbortSignal;
}

function getApiKey(): string | null {
  const k = process.env.EXPO_PUBLIC_TAVILY_API_KEY;
  if (!k || k.trim().length === 0) return null;
  return k.trim();
}

export function isTavilyConfigured(): boolean {
  return getApiKey() !== null;
}

export async function tavilySearch(
  query: string,
  options: TavilySearchOptions = {},
): Promise<TavilyResponse> {
  const apiKey = getApiKey();
  if (!apiKey) {
    throw new Error("Tavily API key missing. Add EXPO_PUBLIC_TAVILY_API_KEY to your .env.");
  }
  if (!query || !query.trim()) {
    throw new Error("Tavily search needs a non-empty query.");
  }

  const body: Record<string, unknown> = {
    query: query.trim(),
    search_depth: options.searchDepth ?? "basic",
    topic: options.topic ?? "general",
    max_results: options.maxResults ?? 5,
    include_answer: options.includeAnswer ?? true,
  };
  if (options.timeRange) body.time_range = options.timeRange;
  if (options.includeDomains) body.include_domains = options.includeDomains;
  if (options.excludeDomains) body.exclude_domains = options.excludeDomains;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  if (options.signal) {
    options.signal.addEventListener("abort", () => controller.abort());
  }

  let res: Response;
  try {
    res = await fetch(TAVILY_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (err) {
    const e = err as Error;
    const msg =
      e.name === "AbortError" ? "Tavily search timed out after 20s." : `Tavily network error: ${e.message}`;
    throw new Error(msg);
  } finally {
    clearTimeout(timer);
  }

  if (!res.ok) {
    let detail = "";
    try {
      detail = await res.text();
    } catch {
      // ignore
    }
    if (typeof console !== "undefined") {
      console.warn("[tavily] error", res.status, detail);
    }
    throw new Error(`Tavily search ${res.status}: ${detail.slice(0, 200)}`);
  }

  return (await res.json()) as TavilyResponse;
}

export function formatTavilyForLLM(response: TavilyResponse): string {
  const parts: string[] = [];
  parts.push(`Search query: ${response.query}`);
  if (response.answer) {
    parts.push(`Quick answer (from Tavily): ${response.answer}`);
  }
  if (response.results && response.results.length > 0) {
    parts.push("Top results:");
    response.results.slice(0, 5).forEach((r, i) => {
      const published = r.published_date ? ` (published ${r.published_date})` : "";
      parts.push(`[${i + 1}] ${r.title}${published}\n${r.url}\n${(r.content ?? "").slice(0, 800)}`);
    });
  } else {
    parts.push("No results returned.");
  }
  return parts.join("\n\n");
}
