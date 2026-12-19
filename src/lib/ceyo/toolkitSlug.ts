/** Single source of truth for mapping Ceyo catalogue app ids to Composio
 *  toolkit slugs. Shared by the server (composio.server) and the browser
 *  (integrationBackend) so connected-account matching can never drift from
 *  the slug used to create the connection. Pure module: safe on both sides. */
const aliases: Record<string, string> = {
  google_sheets: "googlesheets",
  google_docs: "googledocs",
  google_calendar: "googlecalendar",
  google_drive: "googledrive",
  google_forms: "googleforms",
  microsoft_outlook: "outlook",
  outlook: "outlook",
  airtable_oauth: "airtable",
  shopify_developer_app: "shopify",
  youtube_data_api: "youtube",
  facebook_pages: "facebook",
  instagram_business: "instagram",
  vercel_token_auth: "vercel",
  vercel_mcp: "vercel_mcp",
};

export const toolkitSlug = (app: string) => {
  const normalized = app.trim().toLowerCase().replace(/[\s-]+/g, "_").replace(/[^a-z0-9_]/g, "").replace(/_+/g, "_").replace(/^_|_$/g, "");
  return aliases[normalized] || normalized;
};
