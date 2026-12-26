"use server";

import { AGENT_SWITCH_PATH, HQ_REPO } from "@/lib/hq/agents";
import { businessNumbers, type BusinessNumbers } from "@/lib/hq/numbers";
import { PRO_PLAN } from "@/lib/pricing";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type MergeResult = { ok: true } | { ok: false; error: string; signIn?: boolean };
export type DecisionResult = MergeResult;

const GITHUB = `https://api.github.com/repos/${HQ_REPO}`;

/**
 * Whether the person calling is the owner: signed in to HackLynx with the email set in
 * HQ_OWNER_EMAIL (server only). Anyone can reach a server action by a direct POST, so this is checked
 * on every call.
 */
async function caller(): Promise<"owner" | "someone else" | "signed out"> {
  const owner = process.env.HQ_OWNER_EMAIL?.trim().toLowerCase();
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    const email = typeof data?.claims?.email === "string" ? data.claims.email.toLowerCase() : null;
    if (!data?.claims?.sub || !email) return "signed out";
    return owner && email === owner ? "owner" : "someone else";
  } catch {
    return "signed out";
  }
}

function github(path: string, token: string, init?: RequestInit) {
  return fetch(`${GITHUB}${path}`, {
    ...init,
    cache: "no-store",
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "cyberdrill-agent-hq",
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
    },
  });
}

/**
 * Squash-merges an agent's pull request into main, from the owner's command center. `sha` is the
 * commit the reviews passed: GitHub refuses the merge if anything was pushed since.
 */
export async function mergePullRequest(number: number, sha: string): Promise<MergeResult> {
  if (!Number.isInteger(number) || number <= 0 || !/^[0-9a-f]{40}$/.test(sha)) {
    return { ok: false, error: "That is not a pull request this page knows." };
  }
  const who = await caller();
  if (who === "signed out") return { ok: false, error: "Sign in to HackLynx to merge from here.", signIn: true };
  if (who !== "owner") return { ok: false, error: "Only the owner can merge pull requests." };

  const token = process.env.HQ_GITHUB_TOKEN;
  if (!token) return { ok: false, error: "Merging from Agent HQ is not set up yet: add HQ_GITHUB_TOKEN in Vercel." };

  const pullResponse = await github(`/pulls/${number}`, token);
  if (!pullResponse.ok) return { ok: false, error: `GitHub could not find #${number} (${pullResponse.status}).` };
  const pull = (await pullResponse.json()) as { state: string; merged: boolean; title: string; base: { ref: string }; head: { sha: string } };
  if (pull.merged) return { ok: true };
  if (pull.state !== "open") return { ok: false, error: `#${number} is closed.` };
  if (pull.base.ref !== "main") return { ok: false, error: `#${number} does not target main.` };
  if (pull.head.sha !== sha) return { ok: false, error: `#${number} has new commits since it was reviewed. Wait for the reviewers to look again.` };

  const merge = await github(`/pulls/${number}/merge`, token, {
    method: "PUT",
    body: JSON.stringify({ merge_method: "squash", sha, commit_title: `${pull.title} (#${number})` }),
  });
  if (merge.ok) return { ok: true };
  const reason = ((await merge.json().catch(() => null)) as { message?: string } | null)?.message;
  if (merge.status === 405) return { ok: false, error: `GitHub will not merge #${number} yet${reason ? `: ${reason}` : ""}. It may have conflicts or failing checks.` };
  if (merge.status === 409) return { ok: false, error: `#${number} changed since it was reviewed.` };
  if (merge.status === 401 || merge.status === 403) return { ok: false, error: "The GitHub token in Vercel cannot merge: check it has Pull requests and Contents write access to this repository." };
  return { ok: false, error: `GitHub refused the merge (${merge.status})${reason ? `: ${reason}` : ""}.` };
}

const IDEA_PATH = /^agent-reports\/ideas\/\d{4}-\d{2}-\d{2}-[a-z0-9-]+\.md$/;

/**
 * Approves or declines an idea an agent proposed, from the owner's command center: sets the idea
 * file's status on the agent-reports branch. Grace turns approved ideas into work.
 */
export async function decideIdea(path: string, decision: "approved" | "declined"): Promise<DecisionResult> {
  if (!IDEA_PATH.test(path) || (decision !== "approved" && decision !== "declined")) {
    return { ok: false, error: "That is not an idea this page knows." };
  }
  const who = await caller();
  if (who === "signed out") return { ok: false, error: "Sign in to HackLynx to decide from here.", signIn: true };
  if (who !== "owner") return { ok: false, error: "Only the owner can approve or decline ideas." };

  const token = process.env.HQ_GITHUB_TOKEN;
  if (!token) return { ok: false, error: "Deciding from Agent HQ is not set up yet: add HQ_GITHUB_TOKEN in Vercel." };

  const file = await github(`/contents/${path}?ref=agent-reports`, token);
  if (!file.ok) return { ok: false, error: `GitHub could not find the idea (${file.status}).` };
  const { content, sha } = (await file.json()) as { content: string; sha: string };
  const text = Buffer.from(content, "base64").toString("utf8");
  const current = /^status:\s*(\w+)/im.exec(text)?.[1].toLowerCase();
  if (current !== "proposed") {
    if ((current === "declined") === (decision === "declined")) return { ok: true };
    return { ok: false, error: current === "declined" ? "This idea was already declined." : "This idea already went ahead. Tell Claude to undo it." };
  }
  const updated = text.replace(/^status:\s*proposed\s*$/im, `status: ${decision}\ndecided: ${new Date().toISOString().slice(0, 19)}Z`);

  const put = await github(`/contents/${path}`, token, {
    method: "PUT",
    body: JSON.stringify({ message: `[owner] ${decision === "approved" ? "Approve" : "Decline"} idea ${path.split("/").pop()}`, content: Buffer.from(updated, "utf8").toString("base64"), sha, branch: "agent-reports" }),
  });
  if (put.ok) return { ok: true };
  if (put.status === 409) return { ok: false, error: "The idea changed while you were deciding. Reload and try again." };
  if (put.status === 401 || put.status === 403) return { ok: false, error: "The GitHub token in Vercel cannot write: check it has Contents write access to this repository." };
  return { ok: false, error: `GitHub refused the change (${put.status}).` };
}

/**
 * Turns every agent's scheduled runs off or on, from the owner's command center: writes the switch
 * file on the agent-reports branch. The schedules keep firing, but each run reads the switch first
 * and ends within seconds while it is off.
 */
export async function setAgentsOn(on: boolean): Promise<MergeResult> {
  if (typeof on !== "boolean") return { ok: false, error: "That is not a setting this page knows." };
  const who = await caller();
  if (who === "signed out") return { ok: false, error: "Sign in to HackLynx to change this.", signIn: true };
  if (who !== "owner") return { ok: false, error: "Only the owner can turn the agents off or on." };

  const token = process.env.HQ_GITHUB_TOKEN;
  if (!token) return { ok: false, error: "The agent switch is not set up yet: add HQ_GITHUB_TOKEN in Vercel." };

  const file = await github(`/contents/${AGENT_SWITCH_PATH}?ref=agent-reports`, token);
  if (!file.ok && file.status !== 404) return { ok: false, error: `GitHub could not read the switch (${file.status}).` };
  const sha = file.ok ? ((await file.json()) as { sha: string }).sha : undefined;
  const stamp = `${new Date().toISOString().slice(0, 19)}Z`;
  const text = [
    "# Agent schedules",
    "",
    `state: ${on ? "on" : "off"}`,
    `changed: ${stamp}`,
    "",
    "Set by the owner from Agent HQ. While the state is off, every agent ends its run as soon as it reads this file.",
    "",
  ].join("\n");

  const put = await github(`/contents/${AGENT_SWITCH_PATH}`, token, {
    method: "PUT",
    body: JSON.stringify({ message: `[owner] Agents ${on ? "on" : "off"}`, content: Buffer.from(text, "utf8").toString("base64"), branch: "agent-reports", ...(sha ? { sha } : {}) }),
  });
  if (put.ok) return { ok: true };
  if (put.status === 409 || put.status === 422) return { ok: false, error: "The switch changed at the same moment. Try again." };
  if (put.status === 401 || put.status === 403) return { ok: false, error: "The GitHub token in Vercel cannot write: check it has Contents write access to this repository." };
  return { ok: false, error: `GitHub refused the change (${put.status}).` };
}

/**
 * Whether the agents' schedules are on, read straight from GitHub so the switch shows a change at
 * once (the raw file address is cached for a few minutes). A missing file means on; null if unknown.
 */
export async function readAgentsOn(): Promise<boolean | null> {
  const token = process.env.HQ_GITHUB_TOKEN;
  if (!token) return null;
  const file = await github(`/contents/${AGENT_SWITCH_PATH}?ref=agent-reports`, token).catch(() => null);
  if (!file) return null;
  if (file.status === 404) return true;
  if (!file.ok) return null;
  const { content } = (await file.json()) as { content: string };
  return !/^state:\s*off\s*$/im.test(Buffer.from(content, "base64").toString("utf8"));
}

const USERS_PER_PAGE = 1000;

/**
 * The owner's private numbers for Agent HQ: counts only, read on the server and never written to the
 * public repository. Null when they could not be read.
 */
export async function readNumbers(): Promise<BusinessNumbers | null> {
  if ((await caller()) !== "owner") return null;
  try {
    const supabase = createAdminClient();
    const now = Date.now();
    const signups: string[] = [];
    for (let page = 1; ; page++) {
      const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: USERS_PER_PAGE });
      if (error) return null;
      signups.push(...data.users.map((user) => user.created_at));
      if (data.users.length < USERS_PER_PAGE) break;
    }
    const weekAgo = new Date(now - 7 * 86_400_000).toISOString();
    const [learners, subscriptions] = await Promise.all([
      supabase.from("learner_progress").select("user_id", { count: "exact", head: true }).gte("updated_at", weekAgo),
      supabase.from("subscriptions").select("status, price_id"),
    ]);
    if (learners.error || subscriptions.error) return null;
    const dollars = (price: string) => Number(price.replace("$", ""));
    return businessNumbers(
      { signups, learnersWeek: learners.count ?? 0, subscriptions: subscriptions.data },
      { monthly: dollars(PRO_PLAN.monthly), yearly: dollars(PRO_PLAN.yearly), yearlyId: process.env.STRIPE_PRICE_YEARLY?.trim() },
      now,
    );
  } catch {
    return null;
  }
}
