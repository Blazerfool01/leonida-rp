"use client";

import { BookOpen, Check, Clipboard, Code2, Database, FileText, GitBranch, History, LockKeyhole, ShieldCheck, Upload, Zap } from "lucide-react";
import { auditPrompt, auditSources, checkpointSQL } from "./audit";
import { current, money, type Checkpoint, type Workspace } from "./model";
import { checkedAt } from "./seed";
import { OutcomeItem } from "./scene-desk";
import { Badge, capitalise, dateDisplay, dateTimeDisplay, IconBox, PanelTitle, SectionTitle, SourceLink, Tabs } from "./ui";

const referenceTabs = [
  { id: "confirmed", label: "Confirmed canon" }, { id: "checkpoint", label: "Checkpoint data" },
  { id: "planned", label: "Planned ideas" }, { id: "sealed", label: "Narrator boundary" },
] as const;
export type ReferenceTab = typeof referenceTabs[number]["id"];

export function CheckpointFacts({ checkpoint }: { checkpoint: Checkpoint }) {
  return <dl className="definition-list">
    <div><dt>Timeline</dt><dd>Day {checkpoint.day} · Chapter {checkpoint.chapter}</dd></div>
    <div><dt>In-world time</dt><dd>{checkpoint.worldTime || "Unset"}</dd></div>
    <div><dt>Andre’s cash & bank</dt><dd>{money(checkpoint.cashCents)} · {money(checkpoint.bankCents)}</dd></div>
    <div><dt>Vehicle</dt><dd>{checkpoint.vehicle ? `${checkpoint.vehicle.name} · ${checkpoint.vehicle.mechanical}, ${checkpoint.vehicle.cosmetic} exterior` : "No visible record"}</dd></div>
    <div><dt>Andre & Lucia</dt><dd>{checkpoint.relationship}</dd></div>
  </dl>;
}

export function Reference({ workspace, tab, setTab, onAudit, onAdopt, onScene, onHandoff }: {
  workspace: Workspace; tab: ReferenceTab; setTab: (tab: ReferenceTab) => void; onAudit: () => void;
  onAdopt: () => void; onScene: () => void; onHandoff: () => void;
}) {
  const { canonical, working, archive } = workspace;
  const timeline = current(working);
  const pending = canonical.id !== working.baseline.id;
  const planning = working.threads.filter(thread => thread.planned && thread.status !== "Resolved");
  return <>
    <SectionTitle title="Canon & checkpoint" description="Review the campaign rules, latest source checkpoint and working journal."
      actions={tab === "checkpoint" && <button className="button button-secondary" onClick={onAudit}><ShieldCheck size={17} />Refresh via audit</button>} />
    <Tabs value={tab} options={referenceTabs} onChange={setTab} label="Campaign references" />
    <SourceLink href="./campaign-context.txt">Player-facing AI context</SourceLink>

    {tab === "confirmed" && <>
      <div className="two-grid">
        <section className="panel">
          <PanelTitle title="Character agency" icon={BookOpen} />
          <div className="panel-body rules-list">
            <article><h3>Andre belongs to the player</h3><p>The player supplies Andre’s actions, dialogue, choices, thoughts and feelings.</p></article>
            <article><h3>Lucia and the NPCs have their own lives</h3><p>They can disagree, leave, make plans and act on information they credibly learned. Romance develops through play.</p></article>
            <article><h3>Knowledge stays with its source</h3><p>An occasional Lucia elsewhere scene is audience knowledge. Andre learns through credible encounters and conversations.</p></article>
          </div>
        </section>
        <section className="panel">
          <PanelTitle title="Canon precedence" icon={GitBranch} />
          <div className="panel-body stack">
            <ol className="precedence"><li>Agreed roleplay canon</li><li>Established campaign history</li><li>Compatible verified game details through Chapter 3</li><li>Original worldbuilding</li></ol>
            <p className="muted">The campaign follows an alternate timeline in the Leonida Keys. Andre has no inherited Jason assets, work or relationships. Brian has never met him.</p>
          </div>
        </section>
      </div>
      <section className="panel">
        <PanelTitle title="Narration and persistence" icon={FileText} />
        <div className="panel-body rules-list">
          <article><h3>Life in the Keys</h3><p>Start with modest housing and a close local community. Vice City is a distant aspiration. Work, reputation and relationships develop through encounters.</p></article>
          <article><h3>Balanced realism</h3><p>Use natural dialogue, meaningful downtime, and complications with an ordinary cause. Keep money gradual and consequences tied to played events.</p></article>
          <article><h3>Explicit progression</h3><p>Record important events, money, known facts and obligations at meaningful transitions. Canonical saves follow the GitHub protocol and guarded database functions. Restoring a checkpoint requires explicit approval and distinct source, backup, and result IDs.</p></article>
        </div>
      </section>
    </>}

    {tab === "checkpoint" && <>
      {pending && <div className="callout callout-coral"><Database size={19} /><div><strong>A newer checkpoint is ready to review</strong>
        <p>Compare the source checkpoint with your working journal before adopting it. The existing journal goes into the archive.</p></div>
        <button className="button button-primary" onClick={onAdopt}>Review adoption</button></div>}
      <div className="two-grid">
        <section className="panel">
          <PanelTitle title="Canonical reference" icon={Database} action={<Badge tone="coral">Supabase</Badge>} />
          <div className="panel-body stack">
            <div className="asset-heading"><h3>{canonical.id}</h3><p>Checkpoint captured {dateTimeDisplay(canonical.createdAt)} UK time</p></div>
            <CheckpointFacts checkpoint={canonical} />
          </div>
        </section>
        <section className="panel">
          <PanelTitle title="Working journal" icon={BookOpen} action={<Badge tone="violet">Browser journal</Badge>} />
          <div className="panel-body stack">
            <div className="asset-heading"><h3>{working.baseline.id}</h3><p>Baseline for played outcomes and tracked changes</p></div>
            <dl className="definition-list">
              <div><dt>Timeline</dt><dd>Day {timeline.day} · Chapter {timeline.chapter}</dd></div>
              <div><dt>In-world time</dt><dd>{timeline.worldTime || "Unset"}</dd></div>
              <div><dt>Andre’s cash & bank</dt><dd>{money(timeline.cash)} · {money(timeline.bank)}</dd></div>
              <div><dt>Vehicle</dt><dd>{timeline.vehicle ? `${timeline.vehicle.name} · ${timeline.vehicle.mechanical}, ${timeline.vehicle.cosmetic} exterior` : "No visible record"}</dd></div>
              <div><dt>Andre & Lucia</dt><dd>{timeline.relationship}</dd></div>
            </dl>
            <button className="button button-secondary" onClick={onHandoff}><Clipboard size={16} />Copy session handoff</button>
          </div>
        </section>
      </div>
      {archive.length > 0 && <section className="panel">
        <PanelTitle title="Archived working journals" icon={History} />
        <div className="log-list">
          {archive.slice().reverse().map(entry => <details className="log-item" key={`${entry.journal.baseline.id}-${entry.at}`}>
            <summary><span><strong>{entry.journal.baseline.id}</strong><small>Archived {dateDisplay(entry.at)}</small></span><Badge>{entry.journal.scenes.length} played</Badge></summary>
            <div className="log-content">
              <CheckpointFacts checkpoint={entry.journal.baseline} />
              {entry.journal.scenes.map(scene => <OutcomeItem key={scene.id} scene={scene} />)}
              {entry.journal.ledger.length > 0 && <div><strong>Transactions</strong><ul>{entry.journal.ledger.map(item => <li key={item.id}>{item.reason} · {money(item.amountCents)} · {item.kind}</li>)}</ul></div>}
              {entry.journal.vehicleChanges.length > 0 && <div><strong>Vehicle condition</strong><ul>{entry.journal.vehicleChanges.map(item => <li key={item.id}>{capitalise(item.mechanical)}, {item.cosmetic} exterior · {item.note}</li>)}</ul></div>}
              {entry.journal.threads.length > 0 && <div><strong>Continuity threads</strong><ul>{entry.journal.threads.map(item => <li key={item.id}>{item.title} · {item.status} · {item.note}</li>)}</ul></div>}
              {entry.journal.jobs.length > 0 && <div><strong>Jobs</strong><ul>{entry.journal.jobs.map(item => <li key={item.id}>{item.title} · {item.status} · {item.note}</li>)}</ul></div>}
              {entry.journal.contacts.length > 0 && <div><strong>NPCs</strong><ul>{entry.journal.contacts.map(item => <li key={item.id}>{item.name} · {item.role} · {item.note}</li>)}</ul></div>}
            </div>
          </details>)}
        </div>
      </section>}
    </>}

    {tab === "planned" && <section className="panel">
      <PanelTitle title="Planning decisions and rehearsal ideas" icon={GitBranch} action={<Badge tone="amber">Provisional</Badge>} />
      <div className="panel-body rules-list">
        {planning.map(thread => <article key={thread.id}><h3>{thread.title}</h3><p>{thread.note}</p></article>)}
        <article><h3>Alternate encounters</h3><p>Rehearse a roadside shop or house-party meeting for two strangers.</p></article>
        <article><h3>A job gone wrong</h3><p>Test money pressure and disagreement against a hypothetical established relationship.</p></article>
        <button className="button button-secondary" onClick={onScene}>Open scene desk</button>
      </div>
    </section>}

    {tab === "sealed" && <section className="panel sealed-panel">
      <IconBox icon={LockKeyhole} tone="violet" /><h2>Narrator records are sealed</h2>
      <p>Lucia’s private finances and motivations, hidden NPC developments, and future spoilers live in the separate narrator records. The workspace uses player-facing data for drafts, audits and handoffs.</p>
    </section>}
  </>;
}

const auditIcons = { notion: BookOpen, supabase: Zap, github: GitBranch };
const labels = { verified: "Verified", mismatch: "Mismatch", unavailable: "Unavailable", unchecked: "Unchecked" } as const;

export function Audit({ workspace, onImport, onCopy }: {
  workspace: Workspace; onImport: () => void; onCopy: (text: string, label: string) => void;
}) {
  const report = workspace.audit;
  const results = Object.values(report.sources);
  const passed = results.every(item => item.status === "verified");
  const mismatch = results.some(item => item.status === "mismatch");
  return <>
    <SectionTitle title="Integration audit" description="Review checkpoint and canon consistency across the three campaign sources."
      actions={<button className="button button-secondary" onClick={onImport}><Upload size={17} />Import report</button>} />
    <section className="panel audit-header">
      <IconBox icon={ShieldCheck} tone={passed ? "green" : "amber"} />
      <div><div className="inline-wrap"><h2>{passed ? "Source review passed" : mismatch ? "Source differences to review" : "Source review incomplete"}</h2>
        <Badge tone={passed ? "green" : "amber"}>{passed ? "PASS" : mismatch ? "MISMATCH" : "PARTIAL"}</Badge></div>
        <p>{report.checkedAt === checkedAt ? "Setup review" : "Imported read-only report"} · {dateTimeDisplay(report.checkedAt)} UK time</p>
      </div>
    </section>
    <div className="audit-grid">
      {auditSources.map(source => {
        const result = report.sources[source.key];
        return <section className="panel audit-card" key={source.key}>
          <div className="audit-card-header"><IconBox icon={auditIcons[source.key]} tone={source.key === "supabase" ? "green" : source.key === "github" ? "violet" : "coral"} />
            <Badge tone={result.status === "verified" ? "green" : "amber"} dot>{labels[result.status]}</Badge></div>
          <h2>{source.name}</h2><p className="audit-function">{source.function}</p><p>{result.evidence}</p>
        </section>;
      })}
    </div>
    <section className="panel">
      <PanelTitle title="Run a fresh read-only audit" icon={ShieldCheck} action={<Badge tone="violet">Read only</Badge>} />
      <div className="panel-body stack">
        <ol className="audit-steps">
          <li><strong>Copy the audit request</strong><span>Run it in a ChatGPT conversation with Notion, Supabase and GitHub connected.</span></li>
          <li><strong>Import the returned JSON</strong><span>Review source evidence and the player-visible checkpoint before saving the report in this browser.</span></li>
        </ol>
        <div className="actions">
          <button className="button button-primary" onClick={() => onCopy(auditPrompt, "Audit request copied")}><Clipboard size={17} />Copy audit request</button>
          <button className="button button-secondary" onClick={() => onCopy(checkpointSQL, "Read-only SQL copied")}><Code2 size={18} />Copy checkpoint SQL</button>
          <SourceLink href="https://chatgpt.com/">Open ChatGPT</SourceLink>
        </div>
        <div className="inline-wrap annotated"><Check size={16} />Source checks and imports are read-only against Notion, Supabase and GitHub.</div>
      </div>
    </section>
  </>;
}
