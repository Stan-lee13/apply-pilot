// ATS adapter stubs — encapsulates per-platform application URL patterns + tracking.
// Real auto-submit requires browser automation (out of scope); these adapters
// enable consistent URL detection + future expansion.

export type AtsPlatform = "greenhouse" | "lever" | "workday" | "ashby" | "smartrecruiters" | "icims" | "unknown";

export interface AtsAdapter {
  platform: AtsPlatform;
  detect: (url: string) => boolean;
  // Returns the canonical apply URL (where the user actually submits)
  applyUrl: (jobUrl: string) => string;
  // Whether assisted-apply (auto-fill) is supported via our extension
  assistedApplySupported: boolean;
}

export const adapters: AtsAdapter[] = [
  {
    platform: "greenhouse",
    detect: (u) => /greenhouse\.io|boards\.greenhouse\.io/i.test(u),
    applyUrl: (u) => u.replace(/#.*$/, "") + (u.includes("?") ? "" : "?"),
    assistedApplySupported: true,
  },
  {
    platform: "lever",
    detect: (u) => /lever\.co|jobs\.lever\.co/i.test(u),
    applyUrl: (u) => u.replace(/\/$/, "") + "/apply",
    assistedApplySupported: true,
  },
  {
    platform: "workday",
    detect: (u) => /workday(?:jobs)?\.com|myworkdayjobs\.com/i.test(u),
    applyUrl: (u) => u,
    assistedApplySupported: false,
  },
  {
    platform: "ashby",
    detect: (u) => /jobs\.ashbyhq\.com|ashbyhq\.com/i.test(u),
    applyUrl: (u) => u + (u.endsWith("/application") ? "" : "/application"),
    assistedApplySupported: true,
  },
  {
    platform: "smartrecruiters",
    detect: (u) => /smartrecruiters\.com/i.test(u),
    applyUrl: (u) => u,
    assistedApplySupported: false,
  },
  {
    platform: "icims",
    detect: (u) => /icims\.com/i.test(u),
    applyUrl: (u) => u,
    assistedApplySupported: false,
  },
];

export function detectAts(url: string | null | undefined): AtsAdapter {
  if (!url) {
    return { platform: "unknown", detect: () => false, applyUrl: (u) => u, assistedApplySupported: false };
  }
  return adapters.find((a) => a.detect(url)) ?? {
    platform: "unknown",
    detect: () => false,
    applyUrl: (u) => u,
    assistedApplySupported: false,
  };
}
