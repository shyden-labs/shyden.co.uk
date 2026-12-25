/**
 * What the e2e runner and the evidence page read: a Playwright json report,
 * as far as they read it, and what a capture records beside it. A report's
 * part may be missing: a run cut short writes what it had.
 */

export interface ReportResult {
  status?: string;
  workerIndex?: number;
  startTime?: string;
  duration?: number;
  attachments?: readonly { name: string; path?: string }[];
}

export interface ReportTest {
  projectName: string;
  status?: string;
  expectedStatus?: string;
  results?: readonly ReportResult[];
}

export interface ReportSpec {
  title?: string;
  file?: string;
  line?: number;
  tests?: readonly ReportTest[];
}

export interface ReportSuite {
  title?: string;
  file?: string;
  specs?: readonly ReportSpec[];
  suites?: readonly ReportSuite[];
}

export interface Report {
  errors?: readonly { message?: string }[];
  stats?: {
    /** Judged before it is trusted: a page is dated by it. */
    startTime?: unknown;
    duration?: number;
    expected?: number;
    unexpected?: number;
    flaky?: number;
    skipped?: number;
  };
  suites?: readonly ReportSuite[];
  config?: {
    projects?: readonly { name: string; metadata?: Record<string, unknown> }[];
  };
}

/** One `page.goto`, as the navigation reporter records it. */
export interface Navigation {
  project: string;
  test: string;
  file?: string;
  durationMs: number;
  errored?: boolean;
}

/** One screenshot, as `tests/e2e/evidence.ts` writes its manifest row. */
export interface Capture {
  title: string;
  project: string;
  order: number;
  label: string;
  file: string;
  at?: unknown;
}

/** The words an evidence page is given, its checks still to be judged. */
export interface PageContent {
  title?: string;
  eyebrow?: string;
  headline?: string;
  lede?: string;
  ids?: readonly { label: string; value: string }[];
  sections?: readonly { heading: string; body?: string; html?: string }[];
  mutations?: readonly {
    id: string;
    what: string;
    predicted: string;
    actual: string;
  }[];
  checks?: unknown;
  signoff?: { lede?: string; approve?: string };
  signoffKey?: string;
  notCovered?: string;
}
