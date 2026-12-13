/** @doc Chat history paging sizes. Only the latest HISTORY_LIMIT messages
 *  are ever shown (full-history reads with transcripts in metadata took
 *  minutes on phones), and opening a chat paints from the newest
 *  HISTORY_FIRST_PAGE while the rest loads in the background — the first
 *  page is ~1/4 of the rows and payload, so "waiting for history" ends
 *  after one small fetch. Kept apart from client.ts so the session hook
 *  (and its tests, which mock the client) share the same numbers. */
export const HISTORY_LIMIT = 150;
export const HISTORY_FIRST_PAGE = 40;
export type HistoryCursor = { at: string; id: string };
export type HistoryOptions = {
  /** Messages in this page (default HISTORY_LIMIT). */
  limit?: number;
  /** Fetch the page strictly older than this message cursor. */
  before?: HistoryCursor;
  /** Bot the caller believes owns the chat: lets the timeline scan start in
   *  parallel with the conversation lookup. Verified against the row before
   *  any message is read; a wrong hint just redoes the scan. */
  botIdHint?: string | null;
};
