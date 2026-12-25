import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { accessProblems, environmentProblems, isLoginRedirect, isStagingUrl, requestProblems, WORKER } from "./staging-gate.mjs";

interface Step {
  run?: string;
  uses?: string;
  env?: Record<string, string>;
}
interface Job {
  if?: string;
  needs?: string;
  environment?: { name: string };
  permissions?: Record<string, string>;
  env?: Record<string, string>;
  steps: Step[];
}
interface Workflow {
  on: Record<string, { inputs?: Record<string, { default: string }> }>;
  permissions: Record<string, string>;
  env?: Record<string, string>;
  jobs: Record<string, Job>;
}
const DIR = ".github/workflows";
const text = (file: string) => readFileSync(`${DIR}/${file}`, "utf8");
const staging: Workflow = parse(text("staging.yml"));
const { verify, authorize, deploy } = staging.jobs;
const deploys = (step: Step) => /wrangler/.test(step.run ?? "") && !/--dry-run/.test(step.run ?? "");

describe("the staging workflow", () => {
  it("starts only by hand, and then only verifies unless told otherwise", () => {
    expect(Object.keys(staging.on)).toEqual(["workflow_dispatch"]);
    expect(staging.on.workflow_dispatch.inputs!.mode.default).toBe("verify");
    expect(staging.on.workflow_dispatch.inputs!.confirm.default).toBe("");
  });

  it("deploys in one job only, after the checks, the authorization and a reviewer", () => {
    expect(Object.keys(staging.jobs)).toEqual(["verify", "authorize", "deploy"]);
    expect([verify, authorize].flatMap((j) => j.steps).filter(deploys)).toEqual([]);
    expect(deploy.steps.filter(deploys)).toHaveLength(1);
    expect(authorize.needs).toBe("verify");
    expect(deploy.needs).toBe("authorize");
    expect(deploy.environment!.name).toBe("staging");
    // No always() or failure(): a refusal must skip the jobs after it.
    expect(authorize.if).toBe("${{ inputs.mode == 'deploy' }}");
    expect(deploy.if).toBe("${{ inputs.mode == 'deploy' && github.ref == 'refs/heads/main' }}");
  });

  it("checks the lock before it uploads, and again afterwards", () => {
    const at = deploy.steps.findIndex(deploys);
    const checks = deploy.steps.flatMap((s, i) => (s.run?.includes("staging-gate.mjs locked") ? [i] : []));
    expect(checks.some((i) => i < at)).toBe(true);
    expect(checks.some((i) => i > at)).toBe(true);
  });

  it("gives secrets to the deploy step alone, and no job more rights than it needs", () => {
    expect(text("staging.yml").match(/secrets\.\w+/g)).toEqual(["secrets.CLOUDFLARE_API_TOKEN", "secrets.CLOUDFLARE_ACCOUNT_ID"]);
    expect(Object.keys(deploy.steps.find(deploys)!.env!)).toEqual(expect.arrayContaining(["CLOUDFLARE_API_TOKEN", "CLOUDFLARE_ACCOUNT_ID"]));
    expect(staging.permissions).toEqual({});
    expect([verify.permissions, authorize.permissions, deploy.permissions]).toEqual([{ contents: "read" }, { contents: "read", actions: "read" }, { contents: "read" }]);
  });

  it("puts nothing a person typed straight into a command, and pins every action", () => {
    const steps = Object.values(staging.jobs).flatMap((j) => j.steps);
    expect(steps.filter((s) => s.run?.includes("${{"))).toEqual([]);
    for (const s of steps) if (s.uses) expect(s.uses).toMatch(/@[0-9a-f]{40}$/);
  });

  it("is the only workflow that knows the secrets or can deploy", () => {
    for (const file of readdirSync(DIR).filter((f) => f !== "staging.yml")) expect(text(file)).not.toMatch(/secrets[.[]|wrangler|environment:|staging\.yml/);
  });

  it("deploys to the address the check looks at, and to no second one", () => {
    const config = parse(readFileSync("wrangler.jsonc", "utf8").replace(/^\s*\/\/.*$/gm, ""));
    expect(config).toMatchObject({ name: WORKER, workers_dev: true, preview_urls: false });
    expect(config).not.toHaveProperty("routes");
    expect(config).not.toHaveProperty("main");
  });
});

describe("the gate", () => {
  const request = { ref: "refs/heads/main", confirm: WORKER, enabled: "true" };
  it("wants main, the typed name and the switch", () => {
    expect(requestProblems(request)).toEqual([]);
    expect(requestProblems({ ...request, ref: "refs/heads/other" })).toHaveLength(1);
    expect(requestProblems({ ...request, confirm: "yes" })).toHaveLength(1);
    expect(requestProblems({ ...request, enabled: "" })).toHaveLength(1);
    expect(requestProblems({ ref: undefined, confirm: undefined, enabled: undefined })).toHaveLength(3);
  });

  const main = [{ name: "main", type: "branch" }];
  const environment = {
    can_admins_bypass: false,
    deployment_branch_policy: { custom_branch_policies: true, protected_branches: false },
    protection_rules: [{ type: "branch_policy" }, { type: "required_reviewers", reviewers: [{ type: "User" }] }],
  };
  it("wants an environment with a reviewer, no bypass, and main only", () => {
    expect(environmentProblems(environment, main)).toEqual([]);
    expect(environmentProblems(null, undefined)).toHaveLength(1);
    // What GitHub makes by itself when a job names an environment that does not exist.
    expect(environmentProblems({ can_admins_bypass: true, deployment_branch_policy: null, protection_rules: [] }, undefined)).toHaveLength(3);
    expect(environmentProblems({ ...environment, protection_rules: [] }, main)).toHaveLength(1);
    expect(environmentProblems({ ...environment, can_admins_bypass: undefined }, main)).toHaveLength(1);
    expect(environmentProblems(environment, [...main, { name: "*", type: "branch" }])).toHaveLength(1);
    expect(environmentProblems(environment, [{ name: "main", type: "tag" }])).toHaveLength(1);
    expect(environmentProblems({ ...environment, deployment_branch_policy: { custom_branch_policies: false, protected_branches: true } }, main)).toHaveLength(1);
  });

  const URL_OK = `https://${WORKER}.someone.workers.dev`;
  it("knows the staging address", () => {
    expect(isStagingUrl(URL_OK)).toBe(true);
    for (const url of [undefined, "", `${URL_OK}/`, URL_OK.replace("https", "http"), "https://bible-quest.someone.workers.dev", `https://${WORKER}.someone.workers.dev.evil.com`]) expect(isStagingUrl(url)).toBe(false);
  });

  it("knows the login page of Cloudflare Access", () => {
    expect(isLoginRedirect(302, "https://team.cloudflareaccess.com/cdn-cgi/access/login/x")).toBe(true);
    for (const [status, to] of [[200, null], [404, null], [302, null], [302, "/collection"], [302, "https://cloudflareaccess.com.evil.com/"], [302, "http://team.cloudflareaccess.com/"], [403, "https://team.cloudflareaccess.com/"]] as const) expect(isLoginRedirect(status, to)).toBe(false);
  });

  it("refuses an open site, a half open one, and one that does not answer", async () => {
    const login = () => new Response(null, { status: 302, headers: { location: "https://team.cloudflareaccess.com/login" } });
    const problems = (get: (url: string) => Response) => accessProblems(URL_OK, (async (url: string) => get(url)) as unknown as typeof fetch);
    expect(await problems(login)).toEqual([]);
    expect(await problems(() => new Response("the game"))).toHaveLength(5);
    expect(await problems((url) => (url.endsWith("/collection") ? new Response("the game") : login()))).toHaveLength(1);
    expect(
      await problems(() => {
        throw new TypeError("fetch failed");
      }),
    ).toHaveLength(5);
    expect(await accessProblems(undefined)).toHaveLength(1);
  });
});
