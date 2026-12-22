/**
 * Response headers for the deployed front end. Used by `vite preview` (which the Playwright tests
 * run against, so the CSP is tested) and mirrored in vercel.json (a unit test keeps the two equal).
 *
 * The CSP allows only same-origin scripts, styles, images and API calls: no inline scripts, no eval,
 * no third-party origins. The theme bootstrap is an external file for exactly this reason.
 */
export const securityHeaders: Record<string, string> = {
  "Content-Security-Policy": [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self'",
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; "),
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
  "Cross-Origin-Opener-Policy": "same-origin",
};
