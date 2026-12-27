/** Single-code build identity (Hamza Dec 27: "two codes are displayed").
 *  Every surface that can be checked live carries this exact id:
 *  /api/health JSON + x-ceyo-build header, the parent document
 *  (html[data-ceyo-build]), and the approved-design frame
 *  (window.__CEYO_BUILD__). If app.ceyo.si does not report this id,
 *  it is serving a different/older deployment than the one published —
 *  do not debug the UI until the deployment is unified. */
export const CEYO_BUILD_ID = "ceyo-2026-12-27-superset4-single-code";
