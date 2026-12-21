// R42 — AI-model names borrow element words (Gemini 4 Hydrogen / Helium / Carbon / Neon / Titanium). An
// energy-word lane match is ignored when the title is about an AI model: a model family name (Gemini,
// Claude, GPT, Llama, Qwen, Grok, Mistral, Phi, DeepSeek) next to the element word or a version number, or
// "model"/"launch" + a version. Hydrogen / microgrid TRADE stories stay in the Energy lane (R30). Pure.
const FAMILY = /\b(gemini|claude|gpt|chatgpt|llama|qwen|grok|mistral|phi|deepseek|gemma|copilot)\b/i;
const ELEMENT = /\b(hydrogen|helium|carbon|neon|titanium|lithium|argon|xenon|krypton|oxygen|nitrogen|uranium|plutonium)\b/i;
// a version number directly attached to an element name inside an AI-model phrase ("4 Hydrogen" after a
// family name is caught by FAMILY); a bare count ("43 Hydrogen Trials") is not a version.
const VERSIONED = /\b(ai|llm)\s+(model|models)\b/i;
export function isAiModelTitle(title) {
  const t = String(title || '');
  if (!ELEMENT.test(t)) return false;
  return FAMILY.test(t) || VERSIONED.test(t);
}
