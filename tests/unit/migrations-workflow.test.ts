import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

function jobBlock(source: string, job: string): string {
  const lines = source.split(/\r?\n/);
  const start = lines.findIndex((line) => line === `  ${job}:`);

  if (start === -1) return "";

  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => /^ {2}[a-z-]+:$/.test(line));

  return (end === -1 ? rest : rest.slice(0, end)).join("\n");
}

const workflow = readFileSync(".github/workflows/migrations.yml", "utf8");
const ci = readFileSync(".github/workflows/ci.yml", "utf8");
const plan = jobBlock(workflow, "plan");
const apply = jobBlock(workflow, "apply");

describe("migrations workflow", () => {
  it("runs on pull requests and on main, only for migrations", () => {
    expect(workflow).toContain("pull_request:");
    expect(workflow).toContain("branches: [main]");
    expect(workflow).toContain('"supabase/migrations/**"');
    expect(workflow).toContain("workflow_dispatch:");
  });

  it("only plans on a pull request, never applies", () => {
    expect(plan).toContain("--dry-run");
    expect(plan).not.toContain("--yes");
    expect(plan).toContain("github.event_name == 'pull_request'");
  });

  it("skips the hosted plan for pull requests from forks", () => {
    expect(plan).toContain(
      "github.event.pull_request.head.repo.full_name == github.repository",
    );
  });

  it("applies on main and answers the prompt", () => {
    expect(apply).toContain("npx supabase db push");
    expect(apply).toContain("--yes");
    expect(apply).not.toContain("--dry-run");
    expect(apply).toContain("github.ref == 'refs/heads/main'");
  });

  it("serialises pushes so two merges cannot race", () => {
    expect(workflow).toContain("concurrency:");
    expect(workflow).toContain("cancel-in-progress: false");
  });

  it("takes the credentials from secrets, never from the file", () => {
    expect(workflow).toContain("secrets.SUPABASE_ACCESS_TOKEN");
    expect(workflow).toContain("secrets.SUPABASE_DB_PASSWORD");
    expect(workflow).not.toMatch(/postgres(ql)?:\/\//);
    expect(workflow).not.toMatch(/password:\s*\S/);
  });

  it("leaves the hosted database alone in the checks job", () => {
    expect(ci).not.toContain("db push");
    expect(ci).not.toContain("SUPABASE_ACCESS_TOKEN");
  });
});
