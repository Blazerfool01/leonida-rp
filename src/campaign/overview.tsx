"use client";

import { BookOpen, BriefcaseBusiness, CalendarDays, CarFront, Clapperboard, Database, FileText, GitBranch, HeartHandshake, MapPin, Users, Wallet } from "lucide-react";
import { current, money, type Workspace } from "./model";
import { Badge, capitalise, Empty, IconBox, PanelTitle, Stat } from "./ui";

export function Overview({ workspace, onScene, onCheckpoint, onThreads, onJobs, onRelationship }: {
  workspace: Workspace; onScene: () => void; onCheckpoint: () => void; onThreads: () => void; onJobs: () => void; onRelationship: () => void;
}) {
  const { working, canonical } = workspace;
  const state = current(working);
  const openThreads = working.threads.filter(thread => thread.status !== "Resolved");
  const activeJobs = working.jobs.filter(job => ["Lead", "Available", "Accepted"].includes(job.status));
  return <>
    <section className="hero" aria-labelledby="campaign-title">
      <div className="hero-content">
        <p className="hero-location"><MapPin size={15} aria-hidden="true" /> Leonida Keys</p>
        <h1 id="campaign-title" aria-label="Leonida: Two Lives">LEONIDA<span> TWO LIVES</span></h1>
        <p className="hero-summary">{state.prelaunch ? "Two strangers in the Keys. Their first meeting is open." : "Continue from the working journal and carry the consequences forward."}</p>
        <div className="hero-actions">
          <button className="button button-primary" onClick={onScene}><Clapperboard size={17} />Scene desk</button>
          <button className="button button-hero" onClick={onCheckpoint}><Database size={17} />Review checkpoint</button>
        </div>
      </div>
    </section>

    <div className="stats-grid overview-stats" aria-label="Campaign status">
      <Stat icon={Database} tone="coral" label="Canonical checkpoint" value={canonical.id} detail="Supabase reference" />
      <Stat icon={CalendarDays} tone="violet" label="Working timeline" value={`Day ${state.day} · Ch. ${state.chapter}`} detail={state.worldTime || "In-world time unset"} />
      <Stat icon={Wallet} tone="green" label="Andre’s available funds" value={money(state.cash + state.bank)} detail={`${money(state.cash)} cash · ${money(state.bank)} bank`} />
      <Stat icon={HeartHandshake} tone="amber" label="Andre & Lucia" value={state.relationship} detail={state.relationship.toLowerCase() === "strangers" ? "First encounter pending" : "Working relationship"} />
    </div>

    <div className="overview-grid">
      <section className="panel character-panel">
        <PanelTitle title="Character status" icon={Users} action={<button className="text-button" onClick={onRelationship}>Relationship journal</button>} />
        <div className="character-row">
          <span className="initials initials-andre" aria-hidden="true">AM</span>
          <div className="character-info"><h3>Andre Matthews</h3>{state.andreStatus !== "Living in the Leonida Keys" && <p>{state.andreStatus}</p>}<p>{state.vehicle ? <><CarFront size={15} />{state.vehicle.name} · {capitalise(state.vehicle.mechanical)}, {state.vehicle.cosmetic} exterior</> : "Leonida Keys · No vehicle recorded"}</p></div>
          <Badge tone="coral">Player controlled</Badge>
        </div>
        <div className="character-row">
          <span className="initials initials-lucia" aria-hidden="true">LC</span>
          <div className="character-info"><h3>Lucia Caminos</h3><p>{state.luciaStatus}</p></div>
          <Badge tone="violet">Autonomous</Badge>
        </div>
      </section>

      <section className="panel">
        <PanelTitle title="Open threads" icon={GitBranch} action={<button className="text-button" onClick={onThreads}>View threads</button>} />
        {openThreads.length ? <div className="compact-list">
          {openThreads.slice(0, 3).map(thread => <div className="compact-item" key={thread.id}>
            <IconBox icon={thread.planned ? BookOpen : GitBranch} tone={thread.planned ? "muted" : "violet"} />
            <div><h3>{thread.title}</h3><p>{thread.planned ? "Planning decision" : thread.status}</p></div>
          </div>)}
        </div> : <Empty icon={GitBranch} title="No open threads">Follow-ups from played scenes appear here.</Empty>}
      </section>

      <section className="panel">
        <PanelTitle title="Last played scene" icon={Clapperboard} action={<button className="text-button" onClick={onScene}>Scene desk</button>} />
        {state.recent ? <div className="latest-scene"><Badge tone="coral">Day {state.recent.day} · Ch. {state.recent.chapter}</Badge>
          <h3>{state.recent.title}</h3><p>{state.recent.summary}</p>
          {state.recent.consequence && <p className="muted"><strong>Consequence</strong> · {state.recent.consequence}</p>}
        </div> : <Empty icon={FileText} title="The opening is unwritten">Draft a scene or rehearse an alternate meeting at the scene desk.</Empty>}
      </section>

      <section className="panel">
        <PanelTitle title="Jobs & leads" icon={BriefcaseBusiness} action={<button className="text-button" onClick={onJobs}>Job board</button>} />
        {activeJobs.length ? <div className="compact-list">{activeJobs.slice(0, 3).map(job => <div className="compact-item compact-between" key={job.id}>
          <div><h3>{job.title}</h3><p>{job.pay || "Compensation open"}</p></div><Badge tone={job.status === "Lead" ? "amber" : "green"}>{job.status}</Badge>
        </div>)}</div> : <Empty icon={BriefcaseBusiness} title="No current leads">Record a job lead when it comes up in play.</Empty>}
      </section>
    </div>
  </>;
}
