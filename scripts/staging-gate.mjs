// Says whether staging may be deployed, and refuses unless every answer is yes. Used by .github/workflows/staging.yml.
//   node scripts/staging-gate.mjs authorize   everything below, before the deploy job (and its secrets) can start
//   node scripts/staging-gate.mjs locked      only that nobody gets in without signing in: just before and after a deploy
// It reads settings and asks the site for a few pages without signing in. It changes nothing and needs no Cloudflare token.
import { appendFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const WORKER = "bible-quest-staging";
const BRANCH = "main";
/** A page, a card, a file and a page that does not exist: a rule for one path only must not pass. */
const PATHS = ["/", "/collection", "/campaign/eden", "/_next/static/", "/no-such-page"];

/** What is wrong with the request itself. */
export function requestProblems({ ref, confirm, enabled }) {
  const problems = [];
  if (ref !== `refs/heads/${BRANCH}`) problems.push(`Run it from ${BRANCH}, not ${ref || "an unknown ref"}.`);
  if (confirm !== WORKER) problems.push(`Type ${WORKER} in the confirmation box.`);
  if (enabled !== "true") problems.push("The repository variable STAGING_DEPLOY_ENABLED is not true.");
  return problems;
}

/** What is missing from the protection of the GitHub environment (null: there is none). GitHub makes an unprotected
 * environment by itself when a job names one that does not exist, so this runs before any job names it. */
export function environmentProblems(environment, branches) {
  if (!environment) return ["The GitHub environment `staging` does not exist."];
  const problems = [];
  const reviewers = (environment.protection_rules ?? []).find((r) => r.type === "required_reviewers")?.reviewers ?? [];
  if (!reviewers.length) problems.push("The environment `staging` has no required reviewer.");
  if (environment.can_admins_bypass !== false) problems.push("Administrators can bypass the rules of the environment `staging`.");
  const only = environment.deployment_branch_policy?.custom_branch_policies === true && branches?.length === 1 && branches[0].name === BRANCH && branches[0].type === "branch";
  if (!only) problems.push(`The environment \`staging\` is not limited to the branch ${BRANCH}.`);
  return problems;
}

/** The address must be the Worker this workflow deploys to, or the check below would look at another site. */
export const isStagingUrl = (url) => new RegExp(`^https://${WORKER}\\.[a-z0-9-]+\\.workers\\.dev$`).test(url ?? "");

/** Whether an answer to a visitor who has not signed in is Cloudflare Access sending them to its login page. */
export function isLoginRedirect(status, location) {
  if (status !== 302 || !location) return false;
  try {
    const { protocol, hostname } = new URL(location);
    return protocol === "https:" && hostname.endsWith(".cloudflareaccess.com");
  } catch {
    return false;
  }
}

/** Asks for each page without signing in. Anything but the login page is a problem, no answer included. */
export async function accessProblems(url, get = fetch) {
  if (!isStagingUrl(url)) return [`The repository variable STAGING_URL is not https://${WORKER}.<your subdomain>.workers.dev.`];
  const problems = [];
  for (const path of PATHS) {
    try {
      const r = await get(url + path, { redirect: "manual", headers: { "User-Agent": "staging-gate/1.0" }, signal: AbortSignal.timeout(15_000) });
      if (!isLoginRedirect(r.status, r.headers.get("location"))) problems.push(`${path} answered ${r.status} instead of the Cloudflare Access login page.`);
    } catch (e) {
      problems.push(`${path} could not be checked (${e.name}).`);
    }
  }
  return problems;
}

/** One answer of GitHub's API; null for 404. Any other failure throws, which refuses the deploy. */
async function github(path) {
  const { GITHUB_API_URL, GITHUB_REPOSITORY, GITHUB_TOKEN } = process.env;
  const r = await fetch(`${GITHUB_API_URL}/repos/${GITHUB_REPOSITORY}/${path}`, { headers: { Accept: "application/vnd.github+json", Authorization: `Bearer ${GITHUB_TOKEN}` }, signal: AbortSignal.timeout(15_000) });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`GitHub answered ${r.status} for ${path}`);
  return r.json();
}

async function main(mode) {
  const { STAGING_URL, GITHUB_REF, CONFIRM, STAGING_DEPLOY_ENABLED, GITHUB_STEP_SUMMARY } = process.env;
  const problems = [];
  if (mode === "authorize") {
    problems.push(...requestProblems({ ref: GITHUB_REF, confirm: CONFIRM, enabled: STAGING_DEPLOY_ENABLED }));
    const environment = await github("environments/staging");
    const branches = environment && (await github("environments/staging/deployment-branch-policies?per_page=100"))?.branch_policies;
    problems.push(...environmentProblems(environment, branches));
  } else if (mode !== "locked") throw new Error("usage: staging-gate.mjs authorize|locked");
  problems.push(...(await accessProblems(STAGING_URL)));

  const report = problems.length ? `### Staging: refused\n\n${problems.map((p) => `- ${p}`).join("\n")}\n` : `### Staging: ${mode} passed\n`;
  console.log(report);
  if (GITHUB_STEP_SUMMARY) appendFileSync(GITHUB_STEP_SUMMARY, `${report}\n`);
  if (problems.length) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv[2]);
