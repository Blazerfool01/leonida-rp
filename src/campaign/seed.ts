import { makeJournal, type Checkpoint, type Workspace } from "./model";

export const checkedAt = "2026-11-29T22:42:00Z";
export const originalCheckpoint: Checkpoint = {
  id: "PRELAUNCH-001",
  createdAt: "2026-11-26T01:24:37.826525+00:00",
  title: "Leonida: Two Lives",
  day: 0,
  chapter: 0,
  status: "prelaunch",
  worldTime: null,
  cashCents: 18500,
  bankCents: 50000,
  vehicle: { name: "Karin Sultan", mechanical: "sound", cosmetic: "rough", tenure: "owned" },
  relationship: "Strangers",
  rent: { amountCents: 65000, status: "current month paid", due: null },
};

export function seedWorkspace(environment: "canonical" | "sandbox" = "canonical"): Workspace {
  if (environment === "sandbox") {
    const baseline: Checkpoint = {
      id: "SANDBOX-BASELINE", createdAt: "2026-01-01T00:00:00Z", title: "Leonida: Two Lives",
      day: 0, chapter: 0, status: "prelaunch", worldTime: null, cashCents: 0, bankCents: 0,
      vehicle: null, relationship: "Undisclosed", rent: null,
    };
    return {
      canonical: baseline, working: makeJournal(baseline), archive: [], rehearsals: [],
      audit: {
        kind: "leonida-audit-v1", checkedAt: baseline.createdAt, checkpoint: null,
        sources: {
          notion: { status: "unchecked", evidence: "Sandbox." },
          supabase: { status: "unchecked", evidence: "Sandbox." },
          github: { status: "unchecked", evidence: "Sandbox." },
        },
      },
    };
  }
  return {
    canonical: originalCheckpoint,
    working: makeJournal(originalCheckpoint),
    archive: [],
    rehearsals: [],
    audit: {
      kind: "leonida-audit-v1",
      checkedAt,
      sources: {
        notion: { status: "verified", evidence: "Master Instructions V2.0, Andre’s profile, Lucia’s player profile and the continuity ledger establish the Day 0 setup and the agency and spoiler rules." },
        supabase: { status: "verified", evidence: "PRELAUNCH-001 and the player-visible live state agree on Day 0, Chapter 0, Andre’s $185 cash, $500 bank and his Karin Sultan." },
        github: { status: "verified", evidence: "Integration Protocol V2 agrees on canon precedence, read-only loading and separate player and narrator records." },
      },
      checkpoint: originalCheckpoint,
    },
  };
}
