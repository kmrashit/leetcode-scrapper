import type { Response } from 'express';

export class AppError extends Error {
  public statusCode: number;
  public details?: unknown;

  constructor(message: string, details?: unknown, statusCode = 400) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.details = details;
  }
}

export function fmtRes<T>(res: Response, data: T, statusCode = 200) {
  return res.status(statusCode).json({
    success: true,
    data,
  });
}

export function cleanHTML(html?: string | null): string {
  if (!html) {
    return '';
  }
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function postJson(url: string, body: unknown, headers: Record<string, string> = {}): Promise<any> {
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...headers,
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
  }
  return response.json();
}

export interface ILLMClient {
  generateResponse(prompt: string): Promise<string>;
}

export class StandaloneLlmClient implements ILLMClient {
  async generateResponse(prompt: string): Promise<string> {
    const provider = (process.env.LLM_PROVIDER || 'openRouter').toLowerCase();

    if (provider === 'ollama') {
      const baseUrl = (process.env.OLLAMA_BASE_URL || 'http://localhost:11434').replace(/\/+$/, '');
      const model = process.env.OLLAMA_MODEL || 'llama3.2';
      const res = await postJson(`${baseUrl}/api/generate`, {
        model,
        prompt,
        stream: false,
      });
      return res?.response || '';
    }

    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) {
      throw new AppError('OPENROUTER_API_KEY is not configured', null, 500);
    }
    const model = process.env.OPENROUTER_MODEL || 'openai/gpt-4o-mini';
    const res = await postJson(
      'https://openrouter.ai/api/v1/chat/completions',
      {
        model,
        messages: [{ role: 'user', content: prompt }],
      },
      { Authorization: `Bearer ${apiKey}` },
    );
    return res?.choices?.[0]?.message?.content || '';
  }
}
