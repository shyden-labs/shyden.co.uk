/** Stub so #1419's red tests compile; written in Step 3. */
export default {
  fetch(_request: Request, _env: unknown, _ctx: unknown): Promise<Response> {
    throw new Error('worker: not written yet (#1419 Step 3)');
  },
};
