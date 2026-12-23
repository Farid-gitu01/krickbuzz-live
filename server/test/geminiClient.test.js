import test from 'node:test';
import assert from 'node:assert/strict';
import {
  callGeminiGenerateContent,
  DEFAULT_GEMINI_MODEL,
  isGeminiConfigured,
} from '../src/services/geminiClient.js';

test('Gemini client uses a model alias that is available through model discovery', () => {
  assert.equal(DEFAULT_GEMINI_MODEL, 'gemini-flash-lite-latest');
});

test('Gemini configuration rejects placeholder keys', () => {
  assert.equal(isGeminiConfigured({ geminiApiKey: 'replace_with_key' }), false);
  assert.equal(isGeminiConfigured({ geminiApiKey: 'configured-test-key' }), true);
});

test('Gemini client parses a supported generateContent response', async () => {
  const fetchImpl = async () => new Response(
    JSON.stringify({
      candidates: [{
        finishReason: 'STOP',
        content: { parts: [{ text: 'Verified momentum increased across the latest sequence window.' }] },
      }],
    }),
    { status: 200, headers: { 'Content-Type': 'application/json' } }
  );

  const result = await callGeminiGenerateContent({
    config: { geminiApiKey: 'test-only-key' },
    fetchImpl,
    systemInstruction: 'Explain verified facts.',
    userContent: JSON.stringify({ momentum: { index: 61 } }),
  });

  assert.equal(result.text, 'Verified momentum increased across the latest sequence window.');
  assert.equal(result.finishReason, 'STOP');
});

test('Gemini client exposes category and status for provider HTTP failures', async () => {
  const fetchImpl = async () => new Response(
    JSON.stringify({ error: { status: 'NOT_FOUND' } }),
    { status: 404, headers: { 'Content-Type': 'application/json' } }
  );

  await assert.rejects(
    () => callGeminiGenerateContent({
      config: { geminiApiKey: 'test-only-key' },
      fetchImpl,
      systemInstruction: 'test',
      userContent: 'test',
      model: 'gemini-3.5-flash-lite',
    }),
    (error) => error.code === 'GEMINI_HTTP_404' && error.statusCode === 503
  );
});
