/** Pure provider selection so it can be unit tested without Nest's ESM packages. */
export function selectProviderName(): string {
  const selection = (process.env.EXPLAIN_PROVIDER ?? "mock").toLowerCase();
  return selection === "llm" ? "llm" : "mock";
}
