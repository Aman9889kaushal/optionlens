export interface ExplainRequest {
  input: Record<string, unknown>;
  result: Record<string, unknown>;
}

export interface ExplainService {
  readonly name: string;
  explain(request: ExplainRequest): Promise<string>;
}
