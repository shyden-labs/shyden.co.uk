/**
 * What the e2e runner and the evidence page read: a Playwright json report,
 * as far as they read it, and what a capture records beside it. A report's
 * part may be missing: a run cut short writes what it had.
 */

export interface ReportResult {
  status?: string | undefined;
  workerIndex?: number | undefined;
  startTime?: string | undefined;
  duration?: number | undefined;
  attachments?: readonly { name: string; path?: string }[];
}

export interface ReportTest {
  projectName: string;
  status?: string | undefined;
  expectedStatus?: string | undefined;
  results?: readonly ReportResult[] | undefined;
}

export interface ReportSpec {
  title?: string | undefined;
  file?: string | undefined;
  line?: number | undefined;
  tests?: readonly ReportTest[] | undefined;
}

export interface ReportSuite {
  title?: string | undefined;
  file?: string | undefined;
  specs?: readonly ReportSpec[] | undefined;
  suites?: readonly ReportSuite[] | undefined;
}

export interface Report {
  errors?: readonly { message?: string }[];
  stats?: {
    /** Judged before it is trusted: a page is dated by it. */
    startTime?: unknown;
    duration?: number | undefined;
    expected?: number | undefined;
    unexpected?: number | undefined;
    flaky?: number | undefined;
    skipped?: number | undefined;
  };
  suites?: readonly ReportSuite[] | undefined;
  config?: {
    projects?: readonly { name: string; metadata?: Record<string, unknown> }[];
  };
}

/** One `page.goto`, as the navigation reporter records it. */
export interface Navigation {
  project: string;
  test: string;
  file?: string | undefined;
  durationMs: number;
  errored?: boolean | undefined;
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
  title?: string | undefined;
  eyebrow?: string | undefined;
  headline?: string | undefined;
  lede?: string | undefined;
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
  signoffKey?: string | undefined;
  notCovered?: string | undefined;
}
