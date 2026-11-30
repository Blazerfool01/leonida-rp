"use client";

import { useState, type FormEvent } from "react";
import { BookOpen, Check, Database, FileText, Receipt } from "lucide-react";
import { adjust, amountInCents, applyCommand, auditSchema, commandSchema, current, jobStatuses, money, relationshipStages, threadStatuses,
  type AuditReport, type Command, type Contact, type Job, type OutcomeInput, type Thread, type Workspace } from "./model";
import { movementKinds } from "./ledger";
import { CheckpointFacts } from "./reference";
import { type SceneDraft } from "./scenes";
import { Badge, dateTimeDisplay, Dialog, FormActions, IconBox } from "./ui";

type MovementType = keyof typeof movementKinds;
export type ModalState =
  | { type: "scene"; draft?: SceneDraft }
  | { type: "rehearsal"; draft: SceneDraft }
  | { type: "movement" }
  | { type: "vehicle" }
  | { type: "thread"; thread?: Thread }
  | { type: "job"; job?: Job }
  | { type: "contact"; contact?: Contact }
  | { type: "audit" }
  | { type: "adopt" }
  | { type: "copy"; text: string; title: string };

type Props = {
  modal: ModalState;
  workspace: Workspace;
  busy: boolean;
  error: string;
  onSave: (command: Command, confirmation: string) => Promise<boolean>;
  onClose: () => void;
};

const val = (data: FormData, name: string) => String(data.get(name) ?? "").trim();

function errorText(error: unknown) {
  return error instanceof Error ? error.message : "Check the form fields.";
}

function ErrorLine({ value }: { value: string }) {
  return value ? <p className="form-error" role="alert">{value}</p> : null;
}

function MovementFields({ kind, setKind, optional = false }: {
  kind: MovementType | ""; setKind: (kind: MovementType | "") => void; optional?: boolean;
}) {
  return <div className="stack form-fields">
    <div className="fields-grid">
      <label>Movement<select name="kind" value={kind} onChange={event => setKind(event.target.value as MovementType | "")}>
        {optional && <option value="">No cash or bank change</option>}
        {Object.entries(movementKinds).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select></label>
      {kind && <label>Amount in USD<input name="amount" required inputMode="decimal" placeholder="25.00" maxLength={10} /></label>}
    </div>
    {(kind === "income" || kind === "expense") && <label>Account<select name="account"><option value="cash">Cash</option><option value="bank">Bank</option></select></label>}
    {kind && <label>Reason<input name="reason" required maxLength={120} placeholder="e.g. Agreed garage pay" /></label>}
  </div>;
}

function readMovement(data: FormData) {
  const kind = val(data, "kind") as MovementType;
  if (!kind) return null;
  return {
    kind,
    account: (val(data, "account") || "cash") as "cash" | "bank",
    amountCents: amountInCents(val(data, "amount")),
    reason: val(data, "reason"),
  };
}

function VehicleFields({ workspace }: { workspace: Workspace }) {
  const vehicle = current(workspace.working).vehicle;
  return <div className="stack form-fields">
    <div className="fields-grid">
      <label>Mechanical condition<input name="mechanical" defaultValue={vehicle?.mechanical} required maxLength={120} /></label>
      <label>Exterior condition<input name="cosmetic" defaultValue={vehicle?.cosmetic} required maxLength={120} /></label>
    </div>
    <label>Change or repair<input name="condition-note" required maxLength={120} placeholder="What happened to the vehicle?" /></label>
  </div>;
}

function readVehicle(data: FormData) {
  return {
    mechanical: val(data, "mechanical"),
    cosmetic: val(data, "cosmetic"),
    note: val(data, "condition-note"),
  };
}

function OutcomeForm({ modal, workspace, busy, error, onSave, onClose }: Props & { modal: Extract<ModalState, { type: "scene" }> }) {
  const state = current(workspace.working);
  const [movementKind, setMovementKind] = useState<MovementType | "">("");
  const [updateVehicle, setUpdateVehicle] = useState(false);
  const [jobId, setJobId] = useState("");
  const [review, setReview] = useState<OutcomeInput | null>(null);
  const [problem, setProblem] = useState("");

  function validate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProblem("");
    try {
      const data = new FormData(event.currentTarget);
      const command = commandSchema.parse({
        type: "scene",
        outcome: {
          title: val(data, "title"), summary: val(data, "summary"),
          consequence: val(data, "consequence"), day: Number(val(data, "day")), chapter: Number(val(data, "chapter")),
          worldTime: val(data, "worldTime"), relationship: val(data, "relationship") || null,
          relationshipNote: val(data, "relationshipNote"),
          andreStatus: val(data, "andreStatus"), luciaStatus: val(data, "luciaStatus"),
          knowledge: val(data, "knowledge"),
          vehicle: updateVehicle ? readVehicle(data) : null,
          movement: readMovement(data),
          thread: val(data, "thread") || null,
          job: jobId ? { id: jobId, status: val(data, "jobStatus") } : null,
          launch: data.get("launch") === "on",
        },
      });
      if (command.type !== "scene") return;
      applyCommand(workspace, command, "local-review", new Date().toISOString());
      setReview(command.outcome);
    } catch (cause) {
      setProblem(errorText(cause));
    }
  }

  const projected = review?.movement ? adjust({ cash: state.cash, bank: state.bank }, review.movement) : null;
  return <Dialog title={review ? "Review scene outcome" : "Record a played scene"}
    description="The outcome and its effects go into the working journal in this browser." onClose={onClose} busy={busy} wide>
    <form hidden={!!review} className="stack form" onSubmit={validate}>
      <label>Scene title<input name="title" required maxLength={120} defaultValue={modal.draft?.title} /></label>
      <label>What happened<textarea name="summary" required maxLength={2000} rows={4} placeholder="Record the played events and what Andre learned." /></label>
      <label>Consequence <small>Optional</small><textarea name="consequence" maxLength={2000} rows={2} placeholder="What carries forward into later scenes?" /></label>
      <div className="fields-grid timeline-fields">
        <label>Day<input name="day" required type="number" min={state.day} max={10000} step={1} defaultValue={state.day} /></label>
        <label>Chapter<input name="chapter" required type="number" min={state.chapter} max={10000} step={1} defaultValue={state.chapter} /></label>
        <label>In-world time <small>Optional</small><input name="worldTime" maxLength={80} defaultValue={state.worldTime ?? ""} placeholder="e.g. Late evening" /></label>
      </div>
      <label>New follow-up thread <small>Optional</small><input name="thread" maxLength={120} placeholder="e.g. Find out when the part arrives" /></label>
      <details className="form-details"><summary>Character status and knowledge</summary>
        <div className="stack form-fields">
          <div className="fields-grid">
            <label>Andre’s status <small>Optional</small><input name="andreStatus" maxLength={120} placeholder="What changed for Andre?" /></label>
            <label>Lucia’s known status <small>Optional</small><input name="luciaStatus" maxLength={120} placeholder="What does Andre know about her?" /></label>
          </div>
          <label>What Andre learned <small>Optional</small><textarea name="knowledge" maxLength={2000} rows={2} placeholder="Include how he learned it." /></label>
        </div>
      </details>
      <details className="form-details"><summary>Relationship, vehicle, job and money</summary>
        <div className="stack form-fields">
          <label>Relationship stage<select name="relationship"><option value="">Keep {state.relationship}</option>
            {relationshipStages.filter(stage => stage !== state.relationship).map(stage => <option key={stage}>{stage}</option>)}</select></label>
          <label>Relationship moment<textarea name="relationshipNote" maxLength={2000} rows={2} placeholder="A promise, disagreement, change in trust or discovery." /></label>
          {state.vehicle && <label className="checkbox-label"><input type="checkbox" checked={updateVehicle} onChange={event => setUpdateVehicle(event.target.checked)} />Record a change to {state.vehicle.name}</label>}
          {updateVehicle && <VehicleFields workspace={workspace} />}
          <div className="fields-grid"><label>Job to update<select value={jobId} onChange={event => setJobId(event.target.value)}>
            <option value="">Leave jobs as they are</option>{workspace.working.jobs.map(job => <option key={job.id} value={job.id}>{job.title}</option>)}
          </select></label>
          {jobId && <label>Job status<select key={jobId} name="jobStatus" defaultValue={workspace.working.jobs.find(job => job.id === jobId)?.status}>
            {jobStatuses.map(status => <option key={status}>{status}</option>)}</select></label>}</div>
          <MovementFields kind={movementKind} setKind={setMovementKind} optional />
        </div>
      </details>
      {state.prelaunch && <label className="checkbox-label callout"><input type="checkbox" required name="launch" />
        <span>This is the first played scene. Start the working campaign when I save it.</span></label>}
      <ErrorLine value={problem || error} />
      <FormActions label="Review outcome" onClose={onClose} />
    </form>
    {review && <div className="stack form">
      <div className="review-box">
        <Badge tone="coral">Day {review.day} · Chapter {review.chapter}</Badge>
        <h3>{review.title}</h3><p>{review.summary}</p>
        {review.consequence && <p><strong>Consequence</strong> · {review.consequence}</p>}
        {review.andreStatus && <p><strong>Andre</strong> · {review.andreStatus}</p>}
        {review.luciaStatus && <p><strong>Lucia</strong> · {review.luciaStatus}</p>}
        {review.knowledge && <p><strong>What Andre learned</strong> · {review.knowledge}</p>}
        {review.relationship && <p><strong>Relationship</strong> · {review.relationship}</p>}
        {review.vehicle && <p><strong>Vehicle</strong> · {review.vehicle.note}</p>}
        {review.thread && <p><strong>Open thread</strong> · {review.thread}</p>}
        {review.job && <p><strong>Job</strong> · {workspace.working.jobs.find(job => job.id === review.job?.id)?.title} · {review.job.status}</p>}
        {projected && <p><strong>Balance after transaction</strong> · {money(projected.cash)} cash · {money(projected.bank)} bank</p>}
      </div>
      <ErrorLine value={error} />
      <div className="form-actions">
        <button className="button button-secondary" onClick={() => setReview(null)} disabled={busy}>Back to edit</button>
        <button className="button button-primary" disabled={busy} onClick={() => void onSave({ type: "scene", outcome: review }, "Played scene saved")}>
          <Check size={17} />{busy ? "Saving…" : "Save played outcome"}</button>
      </div>
    </div>}
  </Dialog>;
}

function AuditImport({ busy, error, onSave, onClose }: Props) {
  const [input, setInput] = useState("");
  const [report, setReport] = useState<AuditReport | null>(null);
  const [problem, setProblem] = useState("");
  function parse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProblem("");
    try {
      const raw = input.trim().replace(/^\x60\x60\x60(?:json)?\s*|\s*\x60\x60\x60$/gi, "");
      const parsed = auditSchema.safeParse(JSON.parse(raw));
      if (!parsed.success) {
        const issue = parsed.error.issues[0];
        throw new Error(`Check ${issue.path.join(".") || "the report format"}. ${issue.message}`);
      }
      setReport(parsed.data);
    } catch (cause) {
      setProblem(cause instanceof SyntaxError ? "Paste the complete JSON audit object." : errorText(cause));
    }
  }
  return <Dialog title={report ? "Review audit report" : "Import a read-only audit"} description="Use the player-visible JSON from a fresh audit." onClose={onClose} busy={busy} wide>
    {!report ? <form className="stack form" onSubmit={parse}>
      <label>Audit report JSON<textarea rows={9} required maxLength={24000} className="code-input"
        value={input} onChange={event => setInput(event.target.value)} placeholder='{"kind":"leonida-audit-v1", …}' /></label>
      <ErrorLine value={problem || error} />
      <FormActions label="Preview report" onClose={onClose} />
    </form> : <div className="stack form">
      <p>Checked {dateTimeDisplay(report.checkedAt)} UK time.</p>
      <div className="review-box">
        {Object.entries(report.sources).map(([source, result]) => <div key={source}><Badge tone={result.status === "verified" ? "green" : "amber"}>{source} · {result.status}</Badge><p>{result.evidence}</p></div>)}
        {report.checkpoint ? <><h3>{report.checkpoint.id}</h3><CheckpointFacts checkpoint={report.checkpoint} /></> : <p>The report contains source findings only.</p>}
      </div>
      <ErrorLine value={error} />
      <div className="form-actions"><button className="button button-secondary" disabled={busy} onClick={() => setReport(null)}>Back to edit</button>
        <button className="button button-primary" disabled={busy} onClick={() => void onSave({ type: "audit", report }, "Audit report saved")}>{busy ? "Saving…" : "Save audit report"}</button></div>
    </div>}
  </Dialog>;
}

export function CampaignModal(props: Props) {
  const { modal, workspace, busy, error, onSave, onClose } = props;
  const [movement, setMovement] = useState<MovementType | "">("income");
  const [problem, setProblem] = useState("");
  if (modal.type === "scene") return <OutcomeForm {...props} modal={modal} />;
  if (modal.type === "audit") return <AuditImport {...props} />;

  if (modal.type === "adopt") return <Dialog title="Use this checkpoint as the working baseline"
    description="The current journal, including its scenes and ledger, will move to the archive." onClose={onClose} busy={busy}>
    <form className="form stack" onSubmit={event => {
      event.preventDefault();
      void onSave({ type: "adopt", checkpoint: workspace.canonical.id }, "Working baseline updated");
    }}>
      <div className="review-box"><div className="inline-wrap"><IconBox icon={Database} /><h3>{workspace.canonical.id}</h3></div>
        <CheckpointFacts checkpoint={workspace.canonical} /></div>
      <label className="checkbox-label"><input type="checkbox" required />I reviewed the checkpoint and the current working journal.</label>
      <ErrorLine value={error} />
      <FormActions label="Use this baseline" busy={busy} onClose={onClose} />
    </form>
  </Dialog>;
  if (modal.type === "copy") return <Dialog title={modal.title} description="Select and copy the text below." onClose={onClose} wide>
    <div className="form"><textarea aria-label="Text to copy" readOnly autoFocus className="code-input" rows={12} value={modal.text} onFocus={event => event.currentTarget.select()} /></div>
  </Dialog>;

  const headings = {
    rehearsal: { title: "Save rehearsal notes", label: "Save rehearsal", confirmation: "Rehearsal notes saved" },
    movement: { title: "Add working transaction", label: "Record transaction", confirmation: "Transaction recorded" },
    vehicle: { title: "Record vehicle condition", label: "Save condition", confirmation: "Vehicle condition saved" },
    thread: { title: modal.type === "thread" && modal.thread ? "Edit continuity thread" : "Add continuity thread", label: "Save thread", confirmation: "Continuity thread saved" },
    job: { title: modal.type === "job" && modal.job ? "Edit job" : "Add a job", label: "Save job", confirmation: "Job saved" },
    contact: { title: modal.type === "contact" && modal.contact ? "Edit NPC" : "Add an NPC", label: "Save NPC", confirmation: "NPC saved" },
  };
  const heading = headings[modal.type];

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProblem("");
    const data = new FormData(event.currentTarget);
    let command: unknown;
    try {
      switch (modal.type) {
        case "rehearsal": command = { type: "rehearsal", scenario: modal.draft.scenario, title: val(data, "title"), notes: val(data, "notes") }; break;
        case "movement": command = { type: "movement", movement: readMovement(data) }; break;
        case "vehicle": command = { type: "vehicle", vehicle: readVehicle(data) }; break;
        case "thread": command = {
          type: "thread", id: modal.thread?.id, thread: { title: val(data, "title"), status: val(data, "status"), note: val(data, "note") },
        }; break;
        case "job": command = {
          type: "job", id: modal.job?.id, job: { title: val(data, "title"), contact: val(data, "contact"), pay: val(data, "pay"), status: val(data, "status"), note: val(data, "note") },
        }; break;
        case "contact": command = {
          type: "contact", id: modal.contact?.id, contact: { name: val(data, "name"), role: val(data, "role"), note: val(data, "note") },
        }; break;
      }
      const parsed = commandSchema.safeParse(command);
      if (!parsed.success) throw new Error(parsed.error.issues[0]?.message || "Check the form fields.");
      await onSave(parsed.data, heading.confirmation);
    } catch (cause) {
      setProblem(errorText(cause));
    }
  }

  return <Dialog title={heading.title} onClose={onClose} busy={busy}>
    <form className="stack form" onSubmit={submit}>
      {modal.type === "rehearsal" && <>
        <div className="inline-wrap"><IconBox icon={FileText} tone="violet" /><p className="muted">These notes belong to the rehearsal lab.</p></div>
        <label>Title<input name="title" maxLength={120} required defaultValue={modal.draft.title} /></label>
        <label>Notes<textarea name="notes" maxLength={2000} rows={5} required placeholder="What happened or worked in this take?" /></label>
      </>}
      {modal.type === "movement" && <>
        <div className="inline-wrap"><IconBox icon={Receipt} tone="green" /><p className="muted">Record confirmed money in or out of Andre’s accounts, or move funds between them.</p></div>
        <MovementFields kind={movement} setKind={setMovement} />
      </>}
      {modal.type === "vehicle" && <VehicleFields workspace={workspace} />}
      {modal.type === "thread" && <>
        <label>Thread title<input name="title" required maxLength={120} defaultValue={modal.thread?.title} /></label>
        <label>Status<select name="status" defaultValue={modal.thread?.status ?? "Open"}>{threadStatuses.map(status => <option key={status}>{status}</option>)}</select></label>
        <label>What is known<textarea name="note" required maxLength={2000} rows={4} defaultValue={modal.thread?.note} /></label>
      </>}
      {modal.type === "job" && <>
        <label>Job title<input name="title" required maxLength={120} defaultValue={modal.job?.title} /></label>
        <div className="fields-grid"><label>Contact<input name="contact" required maxLength={120} defaultValue={modal.job?.contact} /></label>
          <label>Status<select name="status" defaultValue={modal.job?.status ?? "Lead"}>{jobStatuses.map(status => <option key={status}>{status}</option>)}</select></label></div>
        <label>Compensation <small>Optional</small><input name="pay" maxLength={100} defaultValue={modal.job?.pay} placeholder="Leave open until agreed" /></label>
        <label>Terms and context<textarea name="note" required maxLength={2000} rows={4} defaultValue={modal.job?.note} /></label>
      </>}
      {modal.type === "contact" && <>
        <div className="inline-wrap"><IconBox icon={BookOpen} tone="coral" /><p className="muted">Use facts Andre has learned in play.</p></div>
        <label>Name<input name="name" required maxLength={120} defaultValue={modal.contact?.name} /></label>
        <label>Role<input name="role" required maxLength={120} defaultValue={modal.contact?.role} /></label>
        <label>Known details<textarea name="note" required maxLength={2000} rows={4} defaultValue={modal.contact?.note} /></label>
      </>}
      <ErrorLine value={problem || error} />
      <FormActions label={heading.label} busy={busy} onClose={onClose} />
    </form>
  </Dialog>;
}
