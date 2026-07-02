import { config } from './config.js';

export interface Embedder {
  embed(texts: string[]): Promise<number[][]>;
}

class LocalHashEmbedder implements Embedder {
  private dim: number;

  constructor(dim: number = 256) {
    this.dim = dim;
  }

  async embed(texts: string[]): Promise<number[][]> {
    return texts.map((text) => this.hashText(text));
  }

  private hashText(text: string): number[] {
    const words = text.toLowerCase().split(/\s+/).filter(Boolean);
    const counts: Record<string, number> = {};
    for (const word of words) {
      counts[word] = (counts[word] || 0) + 1;
    }

    const vec = new Array(this.dim).fill(0);
    for (let i = 0; i < this.dim; i++) {
      const char = String.fromCharCode(i % 256);
      vec[i] = counts[char] || 0;
      for (const word of words) {
        const code = word.charCodeAt(i % word.length);
        vec[i] += code;
      }
    }

    const norm = Math.sqrt(vec.reduce((sum, v) => sum + v * v, 0));
    if (norm === 0) return vec;
    return vec.map((v) => v / norm);
  }
}

class OpenAIEmbedder implements Embedder {
  private apiKey: string;
  private model: string;

  constructor(apiKey: string, model: string = 'text-embedding-3-small') {
    this.apiKey = apiKey;
    this.model = model;
  }

  async embed(texts: string[]): Promise<number[][]> {
    const response = await fetch('https://api.openai.com/v1/embeddings', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        input: texts,
      }),
    });

    if (!response.ok) {
      throw new Error(`OpenAI API error: ${response.status}`);
    }

    const data = await response.json() as { data: Array<{ embedding: number[] }> };
    return data.data.map((item) => item.embedding);
  }
}

export function makeEmbedder(): Embedder {
  if (config.openaiApiKey) {
    return new OpenAIEmbedder(config.openaiApiKey, config.embeddingModel);
  }
  return new LocalHashEmbedder(config.embeddingDim);
}