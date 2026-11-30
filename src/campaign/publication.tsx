import { BookOpen, History, Wallet } from "lucide-react";
import { money } from "./model";
import type { Environment } from "./public-snapshot.mts";
import { Alert, Badge, PanelTitle, SectionTitle } from "./ui";
import type { usePublication } from "./use-publication";

const formatAmount = (cents: number | null) => cents === null ? "Undisclosed" : money(cents);

export function Publication({ environment, entry, status }: { environment: Environment } & ReturnType<typeof usePublication>) {

  const snapshot = entry?.snapshot;
  const namedGroups = snapshot ? [
    { title: "Characters", items: snapshot.characters },
    { title: "Properties", items: snapshot.properties },
    { title: "Contacts", items: snapshot.contacts },
    { title: "Player knowledge", items: snapshot.knowledge },
  ] : [];

  return <>
    <SectionTitle title="Published campaign" description={environment === "sandbox" ? "Sandbox test results" : "Approved canonical state"}
      actions={<Badge tone={status === "current" ? "green" : "amber"}>{entry ? `Revision ${entry.manifest.revision}` : "Awaiting publication"}</Badge>} />
    {status === "checking" && <p role="status">Checking for a published snapshot…</p>}
    {status === "retained" && <Alert>Live refresh is unavailable. Showing the last verified snapshot.</Alert>}
    {status === "unavailable" && <Alert>No verified snapshot is available for this environment.</Alert>}
    {snapshot && <>
      <section className="panel stack">
        <PanelTitle title={`Day ${snapshot.campaign.day} · Chapter ${snapshot.campaign.chapter}`} icon={BookOpen}
          action={<Badge>{snapshot.campaign.status}</Badge>} />
        {snapshot.campaign.world_time && <p>{snapshot.campaign.world_time}</p>}
        {snapshot.relationship && <p><strong>Relationship</strong> · {snapshot.relationship.status}{snapshot.relationship.summary && ` · ${snapshot.relationship.summary}`}</p>}
        {snapshot.vehicles.map(vehicle => <p key={vehicle.id}><strong>{vehicle.name}</strong> · {vehicle.tenure} · {vehicle.mechanical} · {vehicle.cosmetic}</p>)}
      </section>
      <section className="panel stack">
        <PanelTitle title="Published finances" icon={Wallet} />
        <p>Cash {formatAmount(snapshot.finances.cash_cents)} · Bank {formatAmount(snapshot.finances.bank_cents)}</p>
        {snapshot.finances.ledger.map(entry => <p key={entry.id}>{entry.day} · {entry.summary} · {formatAmount(entry.amount_cents)}</p>)}
        {snapshot.obligations.map(item => <p key={item.id}>{item.title} · {item.status} · {formatAmount(item.amount_cents)}{item.due_at && ` · ${item.due_at}`}</p>)}
      </section>
      <section className="panel stack">
        <PanelTitle title="Approved history" icon={History} />
        {snapshot.events.length === 0 && <p>No approved events have been published.</p>}
        {snapshot.events.map(event => <article key={event.id}>
          <small>Day {event.day} · Chapter {event.chapter} · {event.type}</small>
          <h3>{event.title}</h3>
          <p>{event.public_summary}</p>
        </article>)}
      </section>
      {namedGroups.filter(group => group.items.length > 0).map(group => <section className="panel stack" key={group.title}>
        <PanelTitle title={group.title} />
        {group.items.map(item => <p key={item.id}>{"name" in item && typeof item.name === "string" && <strong>{item.name} · </strong>}{item.summary}</p>)}
      </section>)}
      {([["Jobs", snapshot.jobs], ["Threads", snapshot.threads]] as const).filter(([, items]) => items.length > 0).map(([title, items]) =>
        <section className="panel stack" key={title}>
          <PanelTitle title={title} />
          {items.map(item => <p key={item.id}><strong>{item.title}</strong> · {item.status} · {item.summary}</p>)}
        </section>)}
      {snapshot.assets.length > 0 && <section className="panel stack">
        <PanelTitle title="Images" />
        <div className="published-images">
          {snapshot.assets.map(asset => <figure key={asset.id}>
            <img src={`./${asset.path}`} alt={asset.description} loading="lazy" />
            <figcaption>{asset.description}</figcaption>
          </figure>)}
        </div>
      </section>}
    </>}
  </>;
}
