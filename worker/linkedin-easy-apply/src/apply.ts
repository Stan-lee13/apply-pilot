// LinkedIn Easy Apply automation flow.
// Best-effort: completes simple multi-step Easy Apply dialogs, aborts cleanly
// on anything it can't safely answer.
import { chromium, type BrowserContext, type Page } from "playwright";

export type ApplyInput = {
  jobUrl: string;
  sessionCookie: string; // li_at value
  resumeUrl?: string;
  coverLetter?: string;
  profile: {
    fullName?: string;
    email?: string;
    phone?: string;
    country?: string;
    requiresSponsorship?: boolean;
    authorizedToWork?: boolean;
    yearsOfExperience?: number;
  };
};

export type ApplyResult =
  | { status: "submitted" }
  | { status: "needs_human"; unansweredQuestions: string[]; reason?: string }
  | { status: "error"; error: string };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const jitter = (min: number, max: number) => sleep(min + Math.random() * (max - min));

export async function runEasyApply(input: ApplyInput): Promise<ApplyResult> {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  let context: BrowserContext | null = null;
  try {
    context = await browser.newContext({
      userAgent:
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
      viewport: { width: 1280, height: 800 },
      locale: "en-US",
    });
    await context.addCookies([
      {
        name: "li_at",
        value: input.sessionCookie,
        domain: ".linkedin.com",
        path: "/",
        httpOnly: true,
        secure: true,
        sameSite: "None",
      },
    ]);

    const page = await context.newPage();
    await page.goto(input.jobUrl, { waitUntil: "domcontentloaded", timeout: 45000 });
    await jitter(2000, 4000);

    // Detect login wall
    if (page.url().includes("/login") || page.url().includes("/checkpoint")) {
      return { status: "error", error: "Session expired — please reconnect LinkedIn cookie." };
    }

    // Click "Easy Apply"
    const easyBtn = page.locator('button:has-text("Easy Apply")').first();
    if ((await easyBtn.count()) === 0) {
      return { status: "needs_human", unansweredQuestions: [], reason: "Easy Apply button not found — likely external apply." };
    }
    await easyBtn.click();
    await jitter(1500, 3000);

    const unanswered: string[] = [];
    let safetyCounter = 0;

    while (safetyCounter++ < 8) {
      // Try common form fields
      await fillCommonFields(page, input, unanswered);
      await jitter(800, 1800);

      // Look for free-text questions we don't know how to answer
      const unknown = await collectUnknownQuestions(page);
      if (unknown.length) {
        unanswered.push(...unknown);
        await dismissDialog(page);
        return { status: "needs_human", unansweredQuestions: unanswered, reason: "Unknown question(s)" };
      }

      // Submit? Review? Next?
      const submit = page.locator('button[aria-label*="Submit application"]').first();
      if ((await submit.count()) > 0) {
        await jitter(1500, 3500);
        await submit.click();
        await jitter(2000, 4000);
        return { status: "submitted" };
      }
      const review = page.locator('button[aria-label*="Review your application"]').first();
      if ((await review.count()) > 0) {
        await review.click();
        await jitter(1500, 3000);
        continue;
      }
      const next = page.locator('button[aria-label*="Continue to next step"]').first();
      if ((await next.count()) > 0) {
        await next.click();
        await jitter(1500, 3000);
        continue;
      }
      // Nothing actionable
      break;
    }

    await dismissDialog(page);
    return { status: "needs_human", unansweredQuestions: unanswered, reason: "Flow stalled" };
  } catch (err: any) {
    return { status: "error", error: err?.message || String(err) };
  } finally {
    await context?.close();
    await browser.close();
  }
}

async function fillCommonFields(page: Page, input: ApplyInput, unanswered: string[]) {
  // Phone
  if (input.profile.phone) {
    const phoneInput = page.locator('input[id*="phoneNumber"]').first();
    if ((await phoneInput.count()) > 0 && !(await phoneInput.inputValue())) {
      await phoneInput.fill(input.profile.phone);
    }
  }
  // Email
  if (input.profile.email) {
    const emailSelect = page.locator('select[id*="email"]').first();
    if ((await emailSelect.count()) > 0) {
      await emailSelect.selectOption({ label: input.profile.email }).catch(() => {});
    }
  }
  // Yes/No radios — work auth & sponsorship heuristics
  const radioGroups = page.locator('fieldset[data-test-form-builder-radio-button-form-component="true"]');
  const count = await radioGroups.count();
  for (let i = 0; i < count; i++) {
    const group = radioGroups.nth(i);
    const labelEl = group.locator("legend, label").first();
    const labelText = ((await labelEl.textContent()) || "").toLowerCase();
    const yesBtn = group.locator('label:has-text("Yes")').first();
    const noBtn = group.locator('label:has-text("No")').first();
    const alreadyChecked = await group.locator('input[type="radio"]:checked').count();
    if (alreadyChecked > 0) continue;

    if (/authorized|legally allowed|work\s*auth/.test(labelText)) {
      if (input.profile.authorizedToWork) await yesBtn.click().catch(() => {});
      else await noBtn.click().catch(() => {});
    } else if (/sponsor|visa/.test(labelText)) {
      if (input.profile.requiresSponsorship) await yesBtn.click().catch(() => {});
      else await noBtn.click().catch(() => {});
    } else {
      unanswered.push(labelText.slice(0, 200));
    }
  }
}

async function collectUnknownQuestions(page: Page): Promise<string[]> {
  // Free-text inputs that are still empty after fill attempt
  const unknown: string[] = [];
  const textInputs = page.locator('input[type="text"]:not([value]), textarea:empty');
  const n = await textInputs.count();
  for (let i = 0; i < n; i++) {
    const el = textInputs.nth(i);
    const id = (await el.getAttribute("id")) || "";
    if (id.includes("phoneNumber")) continue; // handled
    const labelEl = page.locator(`label[for="${id}"]`).first();
    const label = ((await labelEl.textContent()) || "").trim();
    if (label) unknown.push(label.slice(0, 200));
  }
  return unknown;
}

async function dismissDialog(page: Page) {
  const dismiss = page.locator('button[aria-label*="Dismiss"]').first();
  if ((await dismiss.count()) > 0) {
    await dismiss.click().catch(() => {});
    await jitter(500, 1200);
    const discard = page.locator('button:has-text("Discard")').first();
    if ((await discard.count()) > 0) await discard.click().catch(() => {});
  }
}
