import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs";

function supabaseHostname(): string | null {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  if (!raw) return null;
  try {
    return new URL(raw).hostname;
  } catch {
    return null;
  }
}

const supabaseHost = supabaseHostname();

const requiredEnvironmentVariables = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "NEXT_PUBLIC_APP_URL",
] as const;

const missingEnvironmentVariables = requiredEnvironmentVariables.filter(
  (name) => !process.env[name],
);

if (missingEnvironmentVariables.length > 0) {
  throw new Error(
    `Lipsesc variabile obligatorii: ${missingEnvironmentVariables.join(", ")}`,
  );
}

const nextConfig: NextConfig = {
  turbopack: {
    root: __dirname,
  },
  // Keep archive media, docs, and tests out of serverless traces.
  outputFileTracingExcludes: {
    "/**": [
      "./archive/**/*",
      "./docs/**/*",
      "./tests/**/*",
      "./scripts/**/*",
    ],
  },
  experimental: {
    optimizePackageImports: ["lucide-react", "date-fns"],
  },
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      ...(supabaseHost
        ? [
            {
              protocol: "https" as const,
              hostname: supabaseHost,
              pathname: "/storage/v1/object/public/**",
            },
          ]
        : [
            {
              protocol: "https" as const,
              hostname: "*.supabase.co",
              pathname: "/storage/v1/object/public/**",
            },
          ]),
    ],
  },
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "frizeo.ro" }],
        destination: "https://www.frizeo.ro/:path*",
        permanent: true,
      },
      {
        source: "/barbers",
        destination: "/frizerii",
        permanent: true,
      },
      {
        source: "/icon",
        destination: "/icon.png",
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            // Same-origin microphone is required for assistant dictation.
            value: "camera=(), microphone=(self), geolocation=(self)",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
        ],
      },
    ];
  },
};

const sentryAuthToken = process.env.SENTRY_AUTH_TOKEN?.trim();
const sentryOrg = process.env.SENTRY_ORG?.trim();
const sentryProject = process.env.SENTRY_PROJECT?.trim();
// Source-map upload stays off until the owner replaces the invalid token.
// Production and staging builds currently receive Sentry HTTP 401.
const sentrySourceMapsEnabled =
  process.env.SENTRY_UPLOAD?.trim() === "true" &&
  Boolean(sentryAuthToken && sentryOrg && sentryProject);

// The Sentry plugin falls back to SENTRY_AUTH_TOKEN when authToken is omitted.
// Clear the rejected build token so release, deploy, and sourcemap calls stay off.
if (!sentrySourceMapsEnabled) {
  delete process.env.SENTRY_AUTH_TOKEN;
}

export default withSentryConfig(nextConfig, {
  org: sentryOrg,
  project: sentryProject,
  // Empty string blocks the plugin fallback to SENTRY_AUTH_TOKEN.
  authToken: sentrySourceMapsEnabled ? sentryAuthToken : "",
  silent: !process.env.CI,
  // Do not send Sentry build-plugin telemetry.
  telemetry: false,
  // Better client stack traces when source maps upload is enabled.
  widenClientFileUpload: true,
  // Avoid failing CI/local builds when source-map credentials are absent.
  sourcemaps: {
    disable: !sentrySourceMapsEnabled,
    deleteSourcemapsAfterUpload: true,
  },
  release: {
    create: sentrySourceMapsEnabled,
    finalize: sentrySourceMapsEnabled,
  },
  errorHandler: (err) => {
    console.warn("[sentry] build plugin warning:", err.message);
  },
  // Tunnel helps client events past ad blockers; keep a fixed path.
  tunnelRoute: "/monitoring",
  // No Vercel Cron monitor auto-create (unused / Free plan).
  webpack: {
    automaticVercelMonitors: false,
    treeshake: {
      removeDebugLogging: true,
    },
  },
});
