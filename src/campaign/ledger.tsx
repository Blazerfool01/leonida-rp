"use client";

import { Banknote, Building2, CarFront, ClipboardList, CircleDollarSign, Home, Pencil, Plus, Wallet } from "lucide-react";
import { current, money, type Journal, type Transaction } from "./model";
import { Badge, capitalise, Empty, IconBox, PanelTitle, SectionTitle, Stat } from "./ui";

export const movementKinds = {
  income: "Income", expense: "Expense", "cash-to-bank": "Cash deposit", "bank-to-cash": "Cash withdrawal",
} as const;

function accountLabel(entry: Transaction) {
  if (entry.kind === "cash-to-bank" || entry.kind === "bank-to-cash") return "Cash & bank";
  return capitalise(entry.account);
}

export function Ledger({ journal, onMovement, onVehicle }: { journal: Journal; onMovement: () => void; onVehicle: () => void }) {
  const state = current(journal);
  const rent = journal.baseline.rent;
  return <>
    <SectionTitle title="Campaign ledger" description="Andre’s working balances, vehicle and obligations."
      actions={<button className="button button-primary" onClick={onMovement}><Plus size={18} />Add transaction</button>} />
    <div className="stats-grid three">
      <Stat icon={Banknote} tone="green" label="Cash" value={money(state.cash)} detail="Andre’s cash on hand" />
      <Stat icon={Building2} tone="violet" label="Bank" value={money(state.bank)} detail="Andre’s bank balance" />
      <Stat icon={Wallet} tone="coral" label="Available funds" value={money(state.cash + state.bank)} detail={`Working baseline ${journal.baseline.id}`} />
    </div>
    <div className="two-grid">
      <section className="panel">
        <PanelTitle title="Vehicle" icon={CarFront} action={state.vehicle && <button className="text-button" onClick={onVehicle}><Pencil size={15} />Edit condition</button>} />
        {state.vehicle ? <div className="panel-body stack">
          <div className="inline-wrap"><h3 className="asset-name">{state.vehicle.name}</h3><Badge>{capitalise(state.vehicle.tenure)}</Badge></div>
          <dl className="definition-list"><div><dt>Mechanical</dt><dd>{capitalise(state.vehicle.mechanical)}</dd></div><div><dt>Exterior</dt><dd>{capitalise(state.vehicle.cosmetic)}</dd></div></dl>
          {journal.vehicleChanges.length > 0 && <details className="scene-grounding"><summary>Condition history</summary>
            <ul>{journal.vehicleChanges.slice().reverse().map(item => <li key={item.id}>{item.note} · {capitalise(item.mechanical)}, {item.cosmetic}{item.scene ? ` · ${item.scene}` : ""}</li>)}</ul>
          </details>}
        </div> : <Empty icon={CarFront} title="No player-visible vehicle" />}
      </section>
      <section className="panel">
        <PanelTitle title="Obligations" icon={Home} />
        {rent ? <div className="panel-body stack">
          <div className="inline-wrap"><h3 className="asset-name">Monthly rent</h3><Badge tone="green">{capitalise(rent.status)}</Badge></div>
          <dl className="definition-list"><div><dt>Amount</dt><dd>{money(rent.amountCents)}</dd></div><div><dt>Next due</dt><dd>{rent.due || "Date unset"}</dd></div></dl>
        </div> : <Empty icon={Home} title="No player-visible rent entry" />}
      </section>
    </div>
    <section className="panel">
      <PanelTitle title="Working transactions" icon={ClipboardList} action={<Badge>Browser journal</Badge>} />
      {journal.ledger.length ? <div className="table-scroll"><table>
        <thead><tr><th>Reason</th><th>Day</th><th>Account</th><th>Movement</th><th className="align-right">Amount</th></tr></thead>
        <tbody>{journal.ledger.slice().reverse().map(entry => <tr key={entry.id}>
          <td><strong>{entry.reason}</strong>{entry.scene && <small>{entry.scene}</small>}</td>
          <td>{entry.day}</td><td>{accountLabel(entry)}</td><td>{movementKinds[entry.kind]}</td>
          <td className={`align-right number ${entry.kind === "income" ? "money-positive" : ""}`}>{entry.kind === "income" ? "+" : entry.kind === "expense" ? "−" : ""}{money(entry.amountCents)}</td>
        </tr>)}</tbody>
      </table></div> : <Empty icon={CircleDollarSign} title="No working transactions">Cash and bank are at the checkpoint balances.</Empty>}
    </section>
  </>;
}
