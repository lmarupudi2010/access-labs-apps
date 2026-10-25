// The single "something went wrong" reply for backend functions.
//
// A catch block used to hand the raw exception text back to the caller
// (`{ error: error.message }`), which can carry SDK, network, entity and
// third-party API detail out to anyone probing a public endpoint. The real
// error is logged here for the app's Logs page; the caller only ever receives
// a stable, generic code it cannot learn anything from.
export function internalError(error: unknown, context?: string): Response {
  const detail = error instanceof Error ? error.message : String(error);
  console.error(`[internal_error]${context ? ` ${context}:` : ""} ${detail}`);
  return Response.json({ error: "internal_error" }, { status: 500 });
}