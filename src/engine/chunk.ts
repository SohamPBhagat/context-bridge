export function chunk(text: string, maxWords = 600): string[] {
  const words = text.split(/\s+/);
  if (words.length <= maxWords) {
    return [text];
  }

  const chunks: string[] = [];
  for (let i = 0; i < words.length; i += maxWords) {
    chunks.push(words.slice(i, i + maxWords).join(' '));
  }
  return chunks;
}