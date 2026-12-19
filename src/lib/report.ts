/**
 * Translation reports (#97). Which strings a page offers a visitor to
 * report, how a quote is matched against them, and the `/api/report`
 * endpoint.
 *
 * ONE HOME (spec 4.2). The footer imports this at build time for its
 * `<datalist>`, and the Worker imports it at run time to validate a
 * report, so what is offered and what is accepted cannot drift apart. It is
 * site-safe: it must never import a CLI-only module (`cli-only.test.ts`),
 * and it runs on workerd, so no Node API either.
 */
import { itemAt } from './item-at.ts';
import { present } from './present.ts';
import { catalogueLeaves } from './catalogue-leaves';
import { PRIVACY, legalTexts, type LegalDocument } from './legal/privacy';
import {
  DEFAULT_LOCALE,
  getSiteStrings,
  isBetaLocale,
  isLocale,
  LOCALES,
  localisePath,
  rawCatalogue,
  type Locale,
  type SiteStrings,
} from './i18n';
import {
  isMessageTemplate,
  parseMessage,
  type MessagePart,
} from './i18n/message';
import {
  COUNT_COLUMNS,
  REPORT_COLUMNS,
  storeReport,
  type ReportsDatabase,
  type Stored,
} from './report-store';
import {
  SECRET_MIN_LENGTH,
  connectionOf,
  counterKey,
  limitsSetting,
  utcDay,
  type LimitsEnv,
  type LimitsSetting,
  type ReportLimits,
} from './report-limits';

/** The pages whose footer carries the form: one form, the locale in the path. */
export const FOOTER_PAGE_IDS = [
  'home',
  'yeetalk-calculators',
  'classroom-groups',
  'support',
  'privacy',
] as const;
export type FooterPageId = (typeof FOOTER_PAGE_IDS)[number];

/**
 * Every value the endpoint's `page` field accepts. `not-found` is the 404
 * (#350, spec 14): one path for every locale, one form per translated block.
 */
export const PAGE_IDS = [...FOOTER_PAGE_IDS, 'not-found'] as const;
export type PageId = (typeof PAGE_IDS)[number];

export interface ReportForm {
  /** What the `<datalist>` offers: the literal text with each slot as an ellipsis. */
  readonly display: string;
  /** The literal text between slots: one more run than there are slots. */
  readonly runs: readonly string[];
}

export interface ReportableString {
  /** `site.<path>` for site copy, the bare catalogue path for tool copy. */
  readonly key: string;
  readonly forms: readonly ReportForm[];
}

const ELLIPSIS = String.fromCodePoint(0x2026);
/** A private-use character: marks a slot inside a form, and never occurs in copy. */
const SLOT = String.fromCodePoint(0xe000);

interface PageEntry {
  /** The path in the default locale. */
  readonly route: string;
  /**
   * Whether the path names its locale. The 404's does not, so it answers on
   * one path in every locale and carries one form per locale (spec 14.3).
   */
  readonly localised: boolean;
  /** The site-catalogue section only this page reads. */
  readonly siteSection?: keyof SiteStrings;
  /** Whether the page reads the raw tool catalogue (`getStrings`). */
  readonly toolCatalogue: boolean;
  /** Whether the page's chrome speaks the report's locale. The 404's is English. */
  readonly chrome: boolean;
  /** Keys of `siteSection` the page never shows in a report's locale. */
  readonly unshown?: ReadonlySet<string>;
  /**
   * A legal page's text, by the locales it is written in (#1082). Such a page
   * is served in those locales alone, and its lines are reportable there.
   */
  readonly legal?: Partial<Record<Locale, LegalDocument>>;
}

/** Spec section 4's table and section 14. The facts: HomePage reads `.home`, YeetalkCalculatorsPage `.calculators`, ClassroomGroupsPage `getStrings`, SupportPage `.support`, 404.astro `.notFound`. */
const PAGES: Record<PageId, PageEntry> = {
  home: {
    route: '/',
    localised: true,
    siteSection: 'home',
    toolCatalogue: false,
    chrome: true,
  },
  'yeetalk-calculators': {
    route: '/yeetalk-calculators',
    localised: true,
    siteSection: 'calculators',
    toolCatalogue: false,
    chrome: true,
  },
  'classroom-groups': {
    route: '/classroom-groups',
    localised: true,
    toolCatalogue: true,
    chrome: true,
  },
  // The support page (#1032): its heading and line are translated copy; the
  // form below them is ShyDesk's, drawn from ShyDesk's host, not this site's.
  support: {
    route: '/support',
    localised: true,
    siteSection: 'support',
    toolCatalogue: false,
    chrome: true,
  },
  // The privacy page (#1080, #1082): English and Indonesian alone, its text
  // from src/lib/legal, never a catalogue.
  privacy: {
    route: '/privacy/',
    localised: true,
    toolCatalogue: false,
    chrome: true,
    legal: PRIVACY,
  },
  'not-found': {
    route: '/404',
    localised: false,
    siteSection: 'notFound',
    toolCatalogue: false,
    chrome: false,
    // A document has one <title> and one description: the default locale's.
    unshown: new Set(['site.notFound.title', 'site.notFound.description']),
  },
};

/** The locales a page is served in: a legal page's own, every other page's all. */
export const pageLocales = (page: PageId): readonly Locale[] => {
  const { legal } = PAGES[page];
  return legal ? LOCALES.filter((locale) => legal[locale]) : LOCALES;
};

/** A path as the page table writes it: no trailing slash, the root as `/`. */
const bare = (path: string): string => path.replace(/(?<!\/)\/+$/, '') || '/';

export const isPageId = (value: unknown): value is PageId =>
  typeof value === 'string' && (PAGE_IDS as readonly string[]).includes(value);

/** A footer page only: the 404's footer is English and carries no form. */
export function pageIdFromPath(pathname: string): FooterPageId | null {
  const route = bare(localisePath(pathname, DEFAULT_LOCALE));
  return (
    FOOTER_PAGE_IDS.find((page) => bare(PAGES[page].route) === route) ?? null
  );
}

export const pagePath = (page: PageId, locale: Locale): string =>
  PAGES[page].localised
    ? localisePath(PAGES[page].route, locale)
    : PAGES[page].route;

/**
 * The stem of every id a form draws (`<stem>-quote`, `<stem>-sent`). A page
 * whose path names its locale has one form, and keeps `report`. The 404
 * carries one per locale on one path, so each carries its locale (spec 14.3).
 */
export const reportIdStem = (page: PageId, locale: Locale): string =>
  PAGES[page].localised ? 'report' : `report-${locale}`;

/** Chrome: every top-level site entry no single page owns, derived so a new one is offered the day it is added. */
function chromeSections(): string[] {
  const owned = new Set<string>();
  for (const page of PAGE_IDS) {
    const section = PAGES[page].siteSection;
    if (section) owned.add(section);
  }
  return Object.keys(getSiteStrings(DEFAULT_LOCALE)).filter(
    (section) => !owned.has(section),
  );
}

/** Every form a template can render, slots as SLOT, one per plural or select branch. */
function slotted(parts: readonly MessagePart[]): string[] {
  let forms = [''];
  for (const part of parts) {
    if (part.kind === 'text') forms = forms.map((form) => form + part.text);
    else if (part.kind === 'count' || part.kind === 'value')
      forms = forms.map((form) => form + SLOT);
    else {
      const branches = [...part.branches.values()].flatMap(slotted);
      forms = forms.flatMap((form) => branches.map((branch) => form + branch));
    }
  }
  return forms;
}

function formsOf(text: string, isMessage: boolean): ReportForm[] {
  const raw = isMessage ? slotted(parseMessage(text)) : [text];
  return [...new Set(raw)].map((form) => {
    const runs = form.split(SLOT);
    return { display: runs.join(ELLIPSIS), runs };
  });
}

const stringsOnly = (
  leaves: Array<[string, unknown]>,
): Array<[string, string]> =>
  leaves.filter(
    (leaf): leaf is [string, string] => typeof leaf[1] === 'string',
  );

function siteStrings(
  locale: Locale,
  sections: readonly string[],
): ReportableString[] {
  const table = getSiteStrings(locale) as Record<string, unknown>;
  return sections.flatMap((section) =>
    stringsOnly(catalogueLeaves(table[section], `site.${section}`)).map(
      ([key, text]) => ({
        key,
        forms: formsOf(text, false),
      }),
    ),
  );
}

/** English decides what is a message, and arrays are never compiled (`compileCatalogue`). */
function toolStrings(locale: Locale): ReportableString[] {
  const english = new Map(catalogueLeaves(rawCatalogue(DEFAULT_LOCALE)));
  return stringsOnly(catalogueLeaves(rawCatalogue(locale))).map(
    ([key, text]) => {
      const reference = english.get(key);
      const isMessage =
        !key.includes('[') &&
        typeof reference === 'string' &&
        isMessageTemplate(reference);
      return { key, forms: formsOf(text, isMessage) };
    },
  );
}

/** Every line a legal page shows, headings, date and link words included, as plain forms. */
function legalStrings(page: PageId, doc: LegalDocument): ReportableString[] {
  const lines = [
    doc.title,
    doc.heading,
    doc.updated,
    ...doc.sections.map(({ heading }) => heading),
    ...legalTexts(doc),
    // A link's words stand alone on the page too, so they can be quoted alone.
    ...[...doc.lead, ...doc.sections.flatMap(({ blocks }) => blocks)]
      .flatMap((block) => (block.kind === 'p' ? [block.parts] : block.items))
      .flat()
      .flatMap((part) => (typeof part === 'string' ? [] : [part.text])),
  ];
  return lines.map((text, at) => ({
    key: `legal.${page}[${at}]`,
    forms: formsOf(text, false),
  }));
}

const tables = new Map<string, readonly ReportableString[]>();

export function reportableStrings(
  page: PageId,
  locale: Locale,
): readonly ReportableString[] {
  const cacheKey = `${page}:${locale}`;
  let table = tables.get(cacheKey);
  if (!table) {
    const { siteSection, toolCatalogue, chrome, unshown, legal } = PAGES[page];
    const sections = [
      ...(siteSection ? [siteSection] : []),
      ...(chrome ? chromeSections() : []),
    ];
    const doc = legal?.[locale];
    table = [
      ...(doc ? legalStrings(page, doc) : []),
      ...(toolCatalogue ? toolStrings(locale) : []),
      ...siteStrings(locale, sections).filter(({ key }) => !unshown?.has(key)),
    ];
    tables.set(cacheKey, table);
  }
  return table;
}

export const reportOptions = (
  page: PageId,
  locale: Locale,
): readonly string[] => [
  ...new Set(
    reportableStrings(page, locale).flatMap(({ forms }) =>
      forms.map(({ display }) => display),
    ),
  ),
];

const ZERO_WIDTH: ReadonlySet<number> = new Set([
  0x200b, 0x200c, 0x200d, 0x2060, 0xfeff,
]);
const SINGLE_QUOTES: ReadonlySet<number> = new Set([
  0x2018, 0x2019, 0x201a, 0x201b, 0x2032, 0x02bc, 0xff07,
]);
const DOUBLE_QUOTES: ReadonlySet<number> = new Set([
  0x201c, 0x201d, 0x201e, 0x201f, 0x2033, 0xff02,
]);

/** The code point a character from a spread string starts with. */
const pointOf = (ch: string): number =>
  present(ch.codePointAt(0), 'a character');

/** Spec 5's normalisation, applied to the quote and to every form alike. */
export function normalise(text: string, locale: Locale): string {
  const folded = Array.from(text.normalize('NFC'))
    .filter((ch) => !ZERO_WIDTH.has(pointOf(ch)))
    .map((ch) => {
      const point = pointOf(ch);
      if (SINGLE_QUOTES.has(point)) return "'";
      if (DOUBLE_QUOTES.has(point)) return '"';
      return ch;
    })
    .join('');
  return folded.replace(/\s+/gu, ' ').trim().toLocaleLowerCase(locale);
}

const segmenters = new Map<Locale, Intl.Segmenter>();

/**
 * Whether `text` holds at least two characters: graphemes where the runtime
 * segments them, code points otherwise (spec 11, assumption 3). It stops at
 * the second, because the endpoint asks this once per form (about 200 on
 * classroom-groups) of a quote of up to 1000 units, on workerd's CPU budget.
 */
function hasTwoCharacters(text: string, locale: Locale): boolean {
  let units: Iterator<unknown>;
  if (typeof Intl.Segmenter === 'function') {
    let segmenter = segmenters.get(locale);
    if (!segmenter) {
      segmenter = new Intl.Segmenter(locale, { granularity: 'grapheme' });
      segmenters.set(locale, segmenter);
    }
    units = segmenter.segment(text)[Symbol.iterator]();
  } else units = text[Symbol.iterator]();
  const first = units.next();
  return !first.done && !units.next().done;
}

/** Rule 3 as an anchored literal scan: each slot a non-empty wildcard, no backtracking. */
function wholeMessage(quote: string, runs: readonly string[]): boolean {
  const first = itemAt(runs, 0);
  const last = runs.at(-1) ?? first;
  if (!quote.startsWith(first) || !quote.endsWith(last)) return false;
  let at = first.length;
  for (const run of runs.slice(1, -1)) {
    const found = quote.indexOf(run, at + 1);
    if (found < 0) return false;
    at = found + run.length;
  }
  return quote.length - last.length >= at + 1;
}

/**
 * Spec 5's three rules for one form. Both sides arrive normalised: `needle`
 * by `normalise`, the form's runs by normalising them joined on SLOT, so a
 * space either side of a slot survives.
 */
export function matchesForm(
  needle: string,
  form: ReportForm,
  locale: Locale,
): boolean {
  if (needle === '') return false;
  if (needle === form.display) return true;
  if (
    hasTwoCharacters(needle, locale) &&
    form.runs.some((run) => run.includes(needle))
  )
    return true;
  // Clarification 6: a form with under 2 characters of fixed wording would match anything.
  const wholeMessageAllowed =
    form.runs.length > 1 && hasTwoCharacters(form.runs.join(''), locale);
  return wholeMessageAllowed && wholeMessage(needle, form.runs);
}

const normalisedTables = new Map<string, readonly ReportableString[]>();

/** A page's strings with every form normalised once, cached per page and locale. */
function normalisedStrings(
  page: PageId,
  locale: Locale,
): readonly ReportableString[] {
  const cacheKey = `${page}:${locale}`;
  let table = normalisedTables.get(cacheKey);
  if (!table) {
    table = reportableStrings(page, locale).map(({ key, forms }) => ({
      key,
      forms: forms.map(({ runs }) => {
        const normalRuns = normalise(runs.join(SLOT), locale).split(SLOT);
        return { display: normalRuns.join(ELLIPSIS), runs: normalRuns };
      }),
    }));
    normalisedTables.set(cacheKey, table);
  }
  return table;
}

/** Every key whose forms the quote matches (spec 5); empty when it is `not-found`. */
export function matchingKeys(
  quote: string,
  page: PageId,
  locale: Locale,
): string[] {
  const needle = normalise(quote, locale);
  return normalisedStrings(page, locale)
    .filter(({ forms }) =>
      forms.some((form) => matchesForm(needle, form, locale)),
    )
    .map(({ key }) => key);
}

export const MAX_FIELD_UNITS = 1000;
export const MAX_BODY_BYTES = 65536;
export { COUNT_COLUMNS, REPORT_COLUMNS } from './report-store';
export type { ReportsDatabase, ReportsStatement } from './report-store';

export type Outcome =
  | 'sent'
  | 'not-found'
  | 'rejected'
  | 'failed'
  | 'form-full'
  | 'connection-full';

/** The Worker's `env`: absent `REPORTS` is a real failure, reported as such. */
export interface ReportEnv extends LimitsEnv {
  readonly REPORTS?: ReportsDatabase;
  readonly REPORT_COUNTER_SECRET?: string;
}

const JSON_STATUS: Record<Outcome, number> = {
  sent: 200,
  'not-found': 422,
  rejected: 400,
  failed: 503,
  'form-full': 429,
  'connection-full': 429,
};
/** `_headers` does not apply to Function responses, so every answer sets its own (spec 6.1). */
const ALWAYS = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
} as const;
const FORM_TYPE = 'application/x-www-form-urlencoded';
const HEALTH_QUERY =
  "SELECT 'reports' AS tbl, name FROM pragma_table_info('reports') UNION ALL SELECT 'report_counts' AS tbl, name FROM pragma_table_info('report_counts')";

const plain = (status: number, extra: Record<string, string> = {}): Response =>
  new Response(null, { status, headers: { ...ALWAYS, ...extra } });

const json = (body: unknown, status: number): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...ALWAYS, 'Content-Type': 'application/json; charset=utf-8' },
  });

const wantsJson = (request: Request): boolean =>
  (request.headers.get('Accept') ?? '').includes('application/json');

/** Redirect mode's target is built from checked values only: nothing the visitor typed reaches a header. */
const outcome = (
  result: Outcome,
  request: Request,
  locale: Locale,
  page: PageId,
): Response =>
  wantsJson(request)
    ? json({ outcome: result }, JSON_STATUS[result])
    : plain(303, {
        Location: `${pagePath(page, locale)}#${reportIdStem(page, locale)}-${result}`,
      });

/** Below U+0020 except TAB and LF, or U+007F–U+009F: nothing a browser form sends. */
const hasControlCharacter = (text: string): boolean =>
  Array.from(text).some((ch) => {
    const point = pointOf(ch);
    return (
      (point < 0x20 && point !== 0x09 && point !== 0x0a) ||
      (point >= 0x7f && point <= 0x9f)
    );
  });

const within = (text: string, min: number): boolean =>
  text.length >= min &&
  text.length <= MAX_FIELD_UNITS &&
  !hasControlCharacter(text);

/** A textarea's maxlength counts a line break as one unit; submission sends CRLF (spec 6.1). */
const field = (fields: URLSearchParams, name: string): string =>
  (fields.get(name) ?? '').replaceAll('\r\n', '\n');

/**
 * Why a call to the database failed, as a kind from a closed list (#829). A
 * D1 error's own text can repeat what was bound, the visitor's words
 * included, so it is never read into a log line: personal data is left out
 * of logs by default (global rule, Shyden 2026-10-16).
 */
type FailureKind =
  | 'binding-missing'
  | 'database'
  | 'limits-invalid'
  | 'secret-missing'
  | 'address-missing';

/** Whether the limits can run here, or the kind of failure that stops them (#872 AC8, AC9). */
function limitsProblem(
  env: ReportEnv,
  setting: LimitsSetting,
): FailureKind | null {
  if (setting.kind === 'invalid') return 'limits-invalid';
  if (
    setting.kind === 'on' &&
    (env.REPORT_COUNTER_SECRET ?? '').length < SECRET_MIN_LENGTH
  )
    return 'secret-missing';
  return null;
}

/**
 * The body, or null once it passes `cap` bytes. A chunked body declares no
 * Content-Length, so `arrayBuffer()` would hold all of it (up to the
 * platform's 100 MB) before check 4 could refuse it.
 */
async function readCapped(
  request: Request,
  cap: number,
): Promise<Uint8Array | null> {
  const reader = request.body?.getReader();
  if (!reader) return new Uint8Array(0);
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (let read = await reader.read(); !read.done; read = await reader.read()) {
    size += read.value.byteLength;
    if (size > cap) {
      await reader.cancel();
      return null;
    }
    chunks.push(read.value);
  }
  const body = new Uint8Array(size);
  let at = 0;
  for (const chunk of chunks) {
    body.set(chunk, at);
    at += chunk.byteLength;
  }
  return body;
}

/** What a report counts against, `null` where the limits are off. */
interface ReportCount {
  readonly counter: string;
  readonly limits: ReportLimits;
}

/**
 * The counter this connection's report of `day` goes to, or why none can be
 * named: Cloudflare sends every visitor's address, so a request without one
 * did not come through it.
 */
async function countFor(
  request: Request,
  env: ReportEnv,
  setting: ReturnType<typeof limitsSetting>,
  day: string,
): Promise<ReportCount | null | 'address-missing'> {
  if (setting.kind !== 'on') return null;
  const connection = connectionOf(request.headers.get('CF-Connecting-IP'));
  if (!connection) return 'address-missing' satisfies FailureKind;
  return {
    counter: await counterKey(
      present(env.REPORT_COUNTER_SECRET, 'REPORT_COUNTER_SECRET'),
      day,
      connection,
    ),
    limits: setting.limits,
  };
}

export async function handleReport(
  request: Request,
  env: ReportEnv,
  log: (line: string) => void = console.error,
  now: () => Date = () => new Date(),
): Promise<Response> {
  if (request.method !== 'POST') return plain(405, { Allow: 'POST' });
  const origin = request.headers.get('Origin');
  if (origin === null || origin !== new URL(request.url).origin)
    return plain(403);
  const type = itemAt((request.headers.get('Content-Type') ?? '').split(';'), 0)
    .trim()
    .toLowerCase();
  if (type !== FORM_TYPE) return plain(415);
  if (Number(request.headers.get('Content-Length') ?? 0) > MAX_BODY_BYTES)
    return plain(413);
  const body = await readCapped(request, MAX_BODY_BYTES);
  if (body === null) return plain(413);

  const fields = new URLSearchParams(new TextDecoder().decode(body));
  const locale = fields.get('locale');
  const page = fields.get('page');
  if (!isLocale(locale) || !isBetaLocale(locale) || !isPageId(page))
    return wantsJson(request) ? json({ outcome: 'rejected' }, 400) : plain(400);

  if (field(fields, 'website') !== '')
    return outcome('sent', request, locale, page);

  const quote = field(fields, 'quote');
  const suggestion = field(fields, 'suggestion');
  const note = field(fields, 'note');
  if (
    !within(quote, 1) ||
    normalise(quote, locale) === '' ||
    !within(suggestion, 0) ||
    !within(note, 0)
  )
    return outcome('rejected', request, locale, page);

  const keys = matchingKeys(quote, page, locale);
  if (keys.length === 0) return outcome('not-found', request, locale, page);

  if (!env.REPORTS) {
    log(`report failed: ${'binding-missing' satisfies FailureKind}`);
    return outcome('failed', request, locale, page);
  }
  const setting = limitsSetting(env, new URL(request.url).hostname);
  const problem = limitsProblem(env, setting);
  if (problem) {
    log(`report failed: ${problem}`);
    return outcome('failed', request, locale, page);
  }
  const at = now();
  const day = utcDay(at);
  const count = await countFor(request, env, setting, day);
  if (count === 'address-missing') {
    log(`report failed: ${count}`);
    return outcome('failed', request, locale, page);
  }
  let stored: Stored;
  try {
    stored = await storeReport(
      env.REPORTS,
      [
        crypto.randomUUID(),
        at.toISOString(),
        locale,
        page,
        quote,
        JSON.stringify(keys),
        suggestion,
        note,
      ],
      day,
      count,
    );
  } catch {
    log(`report failed: ${'database' satisfies FailureKind}`);
    return outcome('failed', request, locale, page);
  }
  return outcome(stored, request, locale, page);
}

export const schemaMatches = (
  columns: readonly string[],
  expected: readonly string[] = REPORT_COLUMNS,
): boolean =>
  columns.length === expected.length &&
  expected.every((column) => columns.includes(column));

/** Proves the binding and the migration without writing a row, and returns no counts or content (spec 6.2). */
export async function reportHealth(
  request: Request,
  env: ReportEnv,
  log: (line: string) => void = console.error,
): Promise<Response> {
  if (request.method !== 'GET') return plain(405, { Allow: 'GET' });
  let ok = false;
  if (!env.REPORTS) {
    log(`report health: ${'binding-missing' satisfies FailureKind}`);
    return json({ ok }, 503);
  }
  const problem = limitsProblem(
    env,
    limitsSetting(env, new URL(request.url).hostname),
  );
  if (problem) {
    log(`report health: ${problem}`);
    return json({ ok }, 503);
  }
  try {
    const answer = await env.REPORTS.prepare(HEALTH_QUERY).all();
    const results = answer.results as { tbl: string; name: string }[];
    const of = (table: string) =>
      results.filter(({ tbl }) => tbl === table).map(({ name }) => name);
    const reports = schemaMatches(of('reports'));
    const counts = schemaMatches(of('report_counts'), COUNT_COLUMNS);
    if (!reports)
      log('report health: the reports table does not match the migration');
    if (!counts)
      log(
        'report health: the report_counts table does not match the migration',
      );
    ok = reports && counts;
  } catch {
    log(`report health: ${'database' satisfies FailureKind}`);
  }
  return json({ ok }, ok ? 200 : 503);
}
