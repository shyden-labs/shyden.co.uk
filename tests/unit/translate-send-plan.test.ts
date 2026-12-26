import { describe, it, expect } from 'vitest';
import {
  HAND_WRITTEN_LOCALES,
  sendPlan,
  sendReport,
} from '../../src/lib/i18n/translate.ts';
import { writerOf } from '../../src/lib/i18n/read-back.ts';

/**
 * #874: a whole-locale send to a hand-written locale drafted every uncached
 * sentence, and the cache then credited DeepL with each hand-written line its
 * draft happened to match. Shyden's ruling (26 Dec 2026): the tool sends only
 * the sentences no line of that locale holds yet.
 */
describe('a send to a hand-written locale (#874)', () => {
  const strings = new Set(['Start', 'Stop', 'New copy']);
  const held = new Set(['Start', 'Stop']);

  it('Indonesian is the hand-written locale', () => {
    expect(HAND_WRITTEN_LOCALES).toEqual(['id']);
  });

  it('sends only the sentences no Indonesian line holds yet', () => {
    expect(sendPlan('id', strings, {}, held)).toEqual({
      send: ['New copy'],
      handWritten: ['Start', 'Stop'],
    });
  });

  it('still leaves a cached, slot-perfect draft unsent', () => {
    expect(
      sendPlan('id', strings, { 'New copy': 'Salinan baru' }, held),
    ).toEqual({ send: [], handWritten: ['Start', 'Stop'] });
  });

  it('sends again a cached draft that changed a slot, in every locale', () => {
    const sentence = 'Hello, {name}.';
    const lost = { [sentence]: 'Halo.' };
    for (const locale of ['id', 'zh'] as const)
      expect(sendPlan(locale, new Set([sentence]), lost, new Set())).toEqual({
        send: [sentence],
        handWritten: [],
      });
  });

  it('keeps a machine-seeded locale sending every uncached sentence', () => {
    expect(sendPlan('zh', strings, { Start: '开始' }, held)).toEqual({
      send: ['Stop', 'New copy'],
      handWritten: [],
    });
  });

  it('leaves a hand-written line that matches a DeepL draft with its writer', () => {
    // "Mulai" is what a person wrote and what DeepL would draft. Before #874
    // the send cached that draft, and writerOf then named DeepL as the writer,
    // which voided the line's DeepL second reading.
    const { send } = sendPlan('id', strings, {}, held);
    const deeplWouldDraft: Record<string, string> = {
      Start: 'Mulai',
      Stop: 'Berhenti',
      'New copy': 'Salinan baru',
    };
    const cached = Object.fromEntries(
      send.flatMap((sentence) => {
        const draft = deeplWouldDraft[sentence];
        return draft === undefined ? [] : [[sentence, draft] as const];
      }),
    );
    expect(writerOf('id', 'Start', 'Mulai', { id: cached })).toBe(
      'no DeepL draft',
    );
    expect(writerOf('id', 'New copy', 'Salinan baru', { id: cached })).toBe(
      'DeepL',
    );
  });
});

describe("the dry run's report (#874 AC3)", () => {
  const base = {
    target: 'id' as const,
    language: 'ID',
    catalogue: 10,
    stale: 1,
    protectedTerms: 4,
  };

  it('counts a hand-written line as neither cached nor sent, and lists new and hand-written apart', () => {
    expect(
      sendReport({
        ...base,
        pending: ['Yawelo'],
        handWritten: ['Start', 'Stop'],
      }),
    ).toEqual([
      'target        id → DeepL ID',
      'catalogue     10 translatable strings',
      'cached        7',
      'to send       1 strings, 6 characters',
      'stale         1 drafts no catalogue sends',
      'hand-written  2 strings left: a line holds each',
      '  new           "Yawelo"',
      '  hand-written  "Start"',
      '  hand-written  "Stop"',
      'do-not-send   4 protected terms',
    ]);
  });

  it('prints no hand-written section when nothing is held', () => {
    expect(
      sendReport({
        ...base,
        target: 'zh',
        language: 'ZH',
        pending: ['A', 'BC'],
        handWritten: [],
      }),
    ).toEqual([
      'target        zh → DeepL ZH',
      'catalogue     10 translatable strings',
      'cached        8',
      'to send       2 strings, 3 characters',
      'stale         1 drafts no catalogue sends',
      'do-not-send   4 protected terms',
    ]);
  });
});
