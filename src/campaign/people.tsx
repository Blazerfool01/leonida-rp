"use client";

import { BriefcaseBusiness, GitBranch, HeartHandshake, Pencil, Plus, Users } from "lucide-react";
import { current, type Contact, type Job, type Journal, type Thread } from "./model";
import { Badge, Empty, IconBox, PanelTitle, SectionTitle, Tabs } from "./ui";

export const peopleTabs = [
  { id: "relationship", label: "Relationship" },
  { id: "jobs", label: "Jobs" },
  { id: "contacts", label: "NPCs" },
  { id: "threads", label: "Threads" },
] as const;
export type PeopleTab = typeof peopleTabs[number]["id"];

export function People({ journal, tab, setTab, onThread, onJob, onContact }: {
  journal: Journal; tab: PeopleTab; setTab: (value: PeopleTab) => void;
  onThread: (thread?: Thread) => void; onJob: (job?: Job) => void; onContact: (contact?: Contact) => void;
}) {
  const state = current(journal);
  const moments = journal.scenes.filter(scene => scene.relationship || scene.relationshipNote).reverse();
  const action = tab === "jobs" ? { label: "Add job", open: () => onJob() }
    : tab === "contacts" ? { label: "Add NPC", open: () => onContact() }
    : tab === "threads" ? { label: "Add thread", open: () => onThread() }
    : null;
  return <>
    <SectionTitle title="People & threads" description="Track the people Andre knows, offers he can follow up, and loose ends from play."
      actions={action && <button className="button button-primary" onClick={action.open}><Plus size={17} />{action.label}</button>} />
    <Tabs value={tab} options={peopleTabs} onChange={setTab} label="People and continuity" />

    {tab === "relationship" && <>
      <section className="panel">
        <PanelTitle title="Andre & Lucia" icon={HeartHandshake} action={<Badge tone="violet">{state.relationship}</Badge>} />
        <div className="panel-body two-grid profiles">
          <article><span className="initials initials-andre" aria-hidden="true">AM</span><h3>Andre Matthews</h3>
            <p>21 · Raised in Vice City · {state.andreStatus}</p><Badge tone="coral">Player controlled</Badge>
          </article>
          <article><span className="initials initials-lucia" aria-hidden="true">LC</span><h3>Lucia Caminos</h3>
            <p>21 · {state.luciaStatus}</p><Badge tone="violet">Autonomous</Badge>
          </article>
        </div>
      </section>
      <section className="panel">
        <PanelTitle title="Relationship moments" icon={HeartHandshake} />
        {moments.length ? <div className="item-list">{moments.map(moment => <article className="list-card" key={moment.id}>
            <IconBox icon={HeartHandshake} tone="violet" /><div><h3>{moment.title}</h3>
              <p>{moment.relationshipNote}</p><small>Day {moment.day} · Chapter {moment.chapter}</small></div>
              {moment.relationship && <Badge tone="violet">{moment.relationship}</Badge>}
          </article>)}</div>
          : <Empty icon={HeartHandshake} title="No relationship moments yet">Record trust, tension or a meaningful encounter in a played scene’s outcome.</Empty>}
      </section>
    </>}

    {tab === "jobs" && <section className="panel">
      <PanelTitle title="Job board" icon={BriefcaseBusiness} />
      {journal.jobs.length ? <div className="item-list">{journal.jobs.map(job => <article className="list-card" key={job.id}>
        <IconBox icon={BriefcaseBusiness} tone="amber" /><div><h3>{job.title}</h3><p>{job.note}</p><small>{job.contact} · {job.pay || "Compensation open"}</small></div>
        <div className="inline-wrap list-actions"><Badge tone={job.status === "Available" ? "green" : job.status === "Lead" ? "amber" : "neutral"}>{job.status}</Badge>
          <button className="icon-button" aria-label={`Edit ${job.title}`} onClick={() => onJob(job)}><Pencil size={16} /></button></div>
      </article>)}</div> : <Empty icon={BriefcaseBusiness} title="No jobs recorded" />}
    </section>}

    {tab === "contacts" && <section className="panel">
      <PanelTitle title="Known NPCs" icon={Users} />
      {journal.contacts.length ? <div className="item-list">{journal.contacts.map(contact => <article className="list-card" key={contact.id}>
        <IconBox icon={Users} tone="coral" /><div><h3>{contact.name}</h3><p>{contact.note}</p><small>{contact.role}</small></div>
        <button className="icon-button" aria-label={`Edit ${contact.name}`} onClick={() => onContact(contact)}><Pencil size={16} /></button>
      </article>)}</div> : <Empty icon={Users} title="No contacts recorded" />}
    </section>}

    {tab === "threads" && <section className="panel">
      <PanelTitle title="Continuity threads" icon={GitBranch} />
      {journal.threads.length ? <div className="item-list">{journal.threads.map(thread => <article className="list-card" key={thread.id}>
        <IconBox icon={GitBranch} tone={thread.planned ? "muted" : "violet"} /><div><h3>{thread.title}</h3><p>{thread.note}</p>
          <small>{thread.planned ? "Planning decision" : thread.fromScene ? `From ${journal.scenes.find(scene => scene.id === thread.fromScene)?.title || "a scene outcome"}` : "Working thread"}</small></div>
        <div className="inline-wrap list-actions"><Badge tone={thread.status === "Resolved" ? "green" : thread.status === "In play" ? "coral" : "amber"}>{thread.status}</Badge>
          <button className="icon-button" aria-label={`Edit ${thread.title}`} onClick={() => onThread(thread)}><Pencil size={16} /></button></div>
      </article>)}</div> : <Empty icon={GitBranch} title="No continuity threads" />}
    </section>}
  </>;
}
