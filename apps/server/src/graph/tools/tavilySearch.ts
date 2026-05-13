import { TavilySearch } from "@langchain/tavily";
import { getTavilyApiKey } from "../../config/env.js";

let tool: TavilySearch | null = null;

/**
 * Singleton Tavily search tool (real API). Requires `TAVILY_API_KEY`.
 */
export function getTavilySearchTool(): TavilySearch {
  if (!tool) {
    tool = new TavilySearch({
      tavilyApiKey: getTavilyApiKey(),
      maxResults: 6,
      searchDepth: "advanced",
      topic: "general",
      includeAnswer: true,
    });
  }
  return tool;
}
