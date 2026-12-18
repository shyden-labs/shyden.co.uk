/** Stub so #1419's red tests compile; written in Step 3. */
export interface GateContext {
  request: Request;
  env: Record<string, string | undefined>;
  next: (request?: Request) => Promise<Response>;
}

export function runGate(_context: GateContext): Promise<Response> {
  throw new Error('runGate: not written yet (#1419 Step 3)');
}
