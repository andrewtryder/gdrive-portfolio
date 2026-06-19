/**
 * Vite builds with base `/admin/`, so index.html references `/admin/assets/*`.
 * The ASSETS binding root is `admin/dist/` where files live at `/assets/*`.
 */
export function adminAssetPathname(pathname: string): string {
  if (pathname.startsWith("/admin/assets/")) {
    return pathname.replace(/^\/admin\/assets\//, "/assets/");
  }
  if (pathname === "/admin" || pathname === "/admin/") {
    return "/index.html";
  }
  if (pathname.startsWith("/admin/")) {
    const rest = pathname.slice("/admin/".length);
    if (rest && !rest.includes(".")) {
      return "/index.html";
    }
    return `/${rest}`;
  }
  return pathname;
}

export function rewriteAdminAssetRequest(request: Request): Request {
  const url = new URL(request.url);
  url.pathname = adminAssetPathname(url.pathname);
  return new Request(url.toString(), request);
}
