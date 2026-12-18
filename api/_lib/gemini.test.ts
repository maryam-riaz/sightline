import { beforeEach, describe, expect, it, vi } from 'vitest';

// Replace the Google library with a fake, so these tests need no key, no network and cost no quota.
const generateContent = vi.hoisted(() => vi.fn());
vi.mock('@google/genai', () => ({
  GoogleGenAI: class {
    models = { generateContent };
  },
}));

import { ModelError, callGemini } from './gemini.js';

const VALID = {
  summary: 'Cluttered desk with a laptop.',
  objects: [{ name: 'laptop', direction: 12, distance: 'near', confidence: 'high' }],
  text: null,
  confidence: 'high',
  imageIssue: null,
};

const httpError = (status: number, message = 'failed') => Object.assign(new Error(message), { status });

beforeEach(() => {
  generateContent.mockReset();
  process.env.GEMINI_API_KEY = 'test-key-123';
  process.env.GEMINI_MODEL = 'test-model';
});

describe('callGemini', () => {
  it('returns the validated output and how long the model took', async () => {
    generateContent.mockResolvedValue({ text: JSON.stringify(VALID) });
    const { output, modelMs } = await callGemini('abc', 'describe', 'short');
    expect(output).toEqual(VALID);
    expect(modelMs).toBeGreaterThanOrEqual(0);
  });

  it('sends the photo, the prompt, the model name and the JSON schema', async () => {
    generateContent.mockResolvedValue({ text: JSON.stringify(VALID) });
    await callGemini('PHOTO64', 'describe', 'detailed');
    const request = generateContent.mock.calls[0]?.[0];
    expect(request.model).toBe('test-model');
    const parts = request.contents[0].parts;
    expect(parts[0].inlineData).toEqual({ mimeType: 'image/jpeg', data: 'PHOTO64' });
    expect(parts[1].text).toContain('describe the scene');
    expect(request.config.responseMimeType).toBe('application/json');
    expect(request.config.responseJsonSchema.properties).toHaveProperty('summary');
    expect(request.config.responseJsonSchema).not.toHaveProperty('$schema');
  });

  it('uses the read prompt in read mode', async () => {
    generateContent.mockResolvedValue({ text: JSON.stringify({ ...VALID, objects: [], text: 'Honey Oat' }) });
    await callGemini('abc', 'read', 'short');
    expect(generateContent.mock.calls[0]?.[0].contents[0].parts[1].text).toContain('read the main text');
  });

  // Member 2, read-v0.3: Read copies text, so no variety; Describe keeps the model's default.
  it('uses temperature 0 in read mode only', async () => {
    generateContent.mockResolvedValue({
      text: JSON.stringify({ ...VALID, objects: [], text: 'Honey Oat' }),
    });
    await callGemini('abc', 'read', 'detailed');
    expect(generateContent.mock.calls[0]?.[0].config.temperature).toBe(0);
    generateContent.mockResolvedValue({ text: JSON.stringify(VALID) });
    await callGemini('abc', 'describe', 'short');
    expect(generateContent.mock.calls[1]?.[0].config).not.toHaveProperty('temperature');
  });

  // Member 2, after read-v0.4: in Read the photo is judged (imageIssue) before the text is read.
  it('asks for imageIssue first in read mode only; same fields, same reply', async () => {
    const READ_ORDER = ['imageIssue', 'summary', 'objects', 'text', 'confidence'];
    // The model answers in the read order...
    const { imageIssue, summary, text, confidence } = { ...VALID, text: 'Honey Oat' };
    const readReply = { imageIssue, summary, objects: [], text, confidence };
    generateContent.mockResolvedValue({ text: JSON.stringify(readReply) });
    const { output } = await callGemini('abc', 'read', 'short');
    generateContent.mockResolvedValue({ text: JSON.stringify(VALID) });
    await callGemini('abc', 'describe', 'short');

    const read = generateContent.mock.calls[0]?.[0].config.responseJsonSchema;
    const describeSchema = generateContent.mock.calls[1]?.[0].config.responseJsonSchema;
    expect(Object.keys(read.properties)).toEqual(READ_ORDER);
    expect(read.propertyOrdering).toEqual(READ_ORDER);
    expect(Object.keys(describeSchema.properties)).toEqual([
      'summary',
      'objects',
      'text',
      'confidence',
      'imageIssue',
    ]);
    expect(describeSchema).not.toHaveProperty('propertyOrdering');
    // Only the order differs: the same fields, types and required list.
    expect(read.properties).toEqual(describeSchema.properties);
    expect(read.required).toEqual(describeSchema.required);
    // ...and the server's reply is the same as before: same values, same field order.
    expect(output).toEqual(readReply);
    expect(Object.keys(output)).toEqual(['summary', 'objects', 'text', 'confidence', 'imageIssue']);
  });

  it('INTERNAL when the key or the model name is missing', async () => {
    delete process.env.GEMINI_API_KEY;
    await expect(callGemini('abc', 'describe', 'short')).rejects.toMatchObject({ code: 'INTERNAL' });
    process.env.GEMINI_API_KEY = 'k';
    delete process.env.GEMINI_MODEL;
    await expect(callGemini('abc', 'describe', 'short')).rejects.toMatchObject({ code: 'INTERNAL' });
    expect(generateContent).not.toHaveBeenCalled();
  });

  it('RATE_LIMITED for a 429 or a quota message', async () => {
    generateContent.mockRejectedValueOnce(httpError(429));
    await expect(callGemini('abc', 'describe', 'short')).rejects.toMatchObject({ code: 'RATE_LIMITED' });
    generateContent.mockRejectedValueOnce(new Error('RESOURCE_EXHAUSTED: quota exceeded'));
    await expect(callGemini('abc', 'describe', 'short')).rejects.toMatchObject({ code: 'RATE_LIMITED' });
  });

  it('MODEL_ERROR for any other Gemini failure, with the status in the message', async () => {
    generateContent.mockRejectedValue(httpError(503, 'The model is overloaded'));
    const error = await callGemini('abc', 'describe', 'short').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ModelError);
    expect(error).toMatchObject({ code: 'MODEL_ERROR' });
    expect((error as Error).message).toContain('503');
  });

  it('MODEL_ERROR for an empty reply, invalid JSON, or JSON that breaks the schema', async () => {
    for (const text of [undefined, '', 'not json {', JSON.stringify({ ...VALID, objects: [{ ...VALID.objects[0], direction: 15 }] })]) {
      generateContent.mockResolvedValueOnce({ text });
      await expect(callGemini('abc', 'describe', 'short')).rejects.toMatchObject({ code: 'MODEL_ERROR' });
    }
  });

  it('never puts the key, the photo or the model text into an error message', async () => {
    generateContent.mockResolvedValueOnce({ text: 'SECRET-MODEL-TEXT' });
    const parseError = await callGemini('PHOTO64', 'describe', 'short').catch((e: unknown) => e);
    generateContent.mockRejectedValueOnce(httpError(500, 'boom test-key-123 PHOTO64'));
    const apiError = await callGemini('PHOTO64', 'describe', 'short').catch((e: unknown) => e);
    for (const error of [parseError, apiError]) {
      const message = (error as Error).message;
      expect(message).not.toContain('test-key-123');
      expect(message).not.toContain('PHOTO64');
      expect(message).not.toContain('SECRET-MODEL-TEXT');
    }
  });
});