"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BookOpen, CircleCheck, Clapperboard, LayoutDashboard, Laptop, Menu, History, ShieldCheck, Users, Wallet, Waves, X } from "lucide-react";
import { CampaignModal, type ModalState } from "./forms";
import { Ledger } from "./ledger";
import { current, type Command, type Snapshot } from "./model";
import { Overview } from "./overview";
import { Publication } from "./publication";
import type { Environment } from "./public-snapshot.mts";
import { People, type PeopleTab } from "./people";
import { Audit, Reference, type ReferenceTab } from "./reference";
import { SceneDesk } from "./scene-desk";
import { seedWorkspace } from "./seed";
import { loadWorkspace, saveWorkspace, WorkspaceConflict } from "./storage";
import { Alert, Badge } from "./ui";
import { usePublication } from "./use-publication";

const nav = [
  { id: "published", label: "Published campaign", icon: History, group: "Reference" },
  { id: "overview", label: "Overview", icon: LayoutDashboard, group: "Workspace" },
  { id: "scenes", label: "Scene desk", icon: Clapperboard, group: "Workspace" },
  { id: "ledger", label: "Ledger", icon: Wallet, group: "Workspace" },
  { id: "people", label: "People & threads", icon: Users, group: "Workspace" },
  { id: "canon", label: "Canon & checkpoint", icon: BookOpen, group: "Reference" },
  { id: "audit", label: "Integration audit", icon: ShieldCheck, group: "Reference" },
] as const;
type Page = typeof nav[number]["id"];

export default function Campaign() {
  const [environment, setEnvironment] = useState<Environment>("canonical");
  return <CampaignWorkspace key={environment} environment={environment} onEnvironment={setEnvironment} />;
}

function CampaignWorkspace({ environment, onEnvironment }: {
  environment: Environment; onEnvironment: (value: Environment) => void;
}) {
  const [snapshot, setSnapshot] = useState<Snapshot>(() => ({ revision: 0, workspace: seedWorkspace(environment) }));
  const [page, setPage] = useState<Page>("overview");
  const [peopleTab, setPeopleTab] = useState<PeopleTab>("relationship");
  const [referenceTab, setReferenceTab] = useState<ReferenceTab>("confirmed");
  const [mobileNav, setMobileNav] = useState(false);
  const [modal, setModal] = useState<ModalState | null>(null);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");
  const inflight = useRef(false);
  const pending = useRef<{ key: string; id: string } | null>(null);
  const modalSequence = useRef(0);
  const publication = usePublication(environment);
  const { workspace } = snapshot;
  const timeline = current(workspace.working);

  const load = useCallback(async () => {
    setLoadError("");
    try {
      const data = await loadWorkspace(environment);
      setSnapshot(latest => data.revision >= latest.revision ? data : latest);
      setReady(true);
    } catch {
      setReady(false);
      setLoadError("The journal could not be opened in this browser.");
    }
  }, [environment]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const syncHash = () => {
      const hash = window.location.hash.slice(1);
      const requested = nav.find(item => item.id === hash);
      if (requested && !(environment === "sandbox" && (requested.id === "audit" || requested.id === "canon"))) setPage(requested.id);
      if (!hash) setPage("overview");
    };
    syncHash();
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, [environment]);
  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(""), 4200);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  function navigate(next: Page) {
    setPage(next);
    setMobileNav(false);
    if (window.location.hash !== `#${next}`) window.history.pushState(null, "", `#${next}`);
    window.scrollTo({ top: 0 });
  }

  function open(next: ModalState) {
    setSaveError("");
    modalSequence.current += 1;
    setModal(next);
  }

  async function copy(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      setToast(label);
    } catch {
      open({ type: "copy", title: label.replace(/ copied.*$/, ""), text });
    }
  }

  async function save(command: Command, confirmation: string) {
    if (inflight.current) return false;
    if (!ready) {
      setSaveError("Load the working journal before saving.");
      return false;
    }
    inflight.current = true;
    setBusy(true);
    setSaveError("");
    const key = JSON.stringify(command);
    if (pending.current?.key !== key) pending.current = { key, id: crypto.randomUUID() };
    try {
      const data = await saveWorkspace(environment, pending.current.id, snapshot.revision, command);
      pending.current = null;
      setSnapshot(data);
      setModal(null);
      setToast(confirmation);
      return true;
    } catch (error) {
      if (error instanceof WorkspaceConflict) {
        setSnapshot(error.snapshot);
        pending.current = null;
      }
      setSaveError(error instanceof Error ? error.message : "The browser journal could not be saved.");
      return false;
    } finally {
      setBusy(false);
      inflight.current = false;
    }
  }

  function handoff() {
    const journal = workspace.working;
    const text = [
      "Leonida: Two Lives · Player-facing session handoff",
      `Working baseline ${journal.baseline.id}. Latest imported canonical reference ${workspace.canonical.id}.`,
      "Review the latest canonical source and reconcile this journal before using it. This handoff is for review. Canonical writes require an explicit request and the integration protocol.",
      JSON.stringify({ checkpoint: journal.baseline, working: timeline, sceneOutcomes: journal.scenes,
        transactions: journal.ledger, vehicleChanges: journal.vehicleChanges, jobs: journal.jobs,
        playerKnownNPCs: journal.contacts, threads: journal.threads }, null, 2),
    ].join("\n\n");
    void copy(text, "Session handoff copied");
  }

  function showReference(tab: ReferenceTab) {
    setReferenceTab(tab);
    navigate("canon");
  }
  function showPeople(tab: PeopleTab) {
    setPeopleTab(tab);
    navigate("people");
  }

  return <div className="app-shell">
    <a href="#active-content" className="skip-link">Skip to workspace</a>
    {mobileNav && <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setMobileNav(false)} />}
    <aside className={`sidebar ${mobileNav ? "sidebar-open" : ""}`} id="site-navigation" aria-label="Campaign navigation">
      <a className="brand" href="#overview" onClick={event => { event.preventDefault(); navigate("overview"); }}>
        <span className="brand-icon"><Waves size={23} strokeWidth={2.15} aria-hidden="true" /></span>
        <span><strong>LEONIDA</strong><small>TWO LIVES</small></span>
      </a>
      <label className="environment-picker">
        Campaign environment
        <select value={environment} onChange={event => onEnvironment(event.target.value === "sandbox" ? "sandbox" : "canonical")}>
          <option value="canonical">Canonical</option>
          <option value="sandbox">Sandbox</option>
        </select>
      </label>
      <nav className="sidebar-nav" aria-label="Sections">
        {(["Workspace", "Reference"] as const).map(group => <div className="nav-group" key={group}>
          <p>{group}</p>
          {nav.filter(item => item.group === group && (environment === "canonical" || (item.id !== "audit" && item.id !== "canon"))).map(item => <a href={`#${item.id}`} key={item.id}
            className={page === item.id ? "active" : ""} aria-current={page === item.id ? "page" : undefined}
            onClick={event => { if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return; event.preventDefault(); navigate(item.id); }}>
            <item.icon size={19} strokeWidth={1.8} aria-hidden="true" />{item.label}
            {item.id === "published" && publication.entry && <Badge>r{publication.entry.manifest.revision}</Badge>}
          </a>)}
        </div>)}
      </nav>
      <div className="sidebar-footer"><Laptop size={16} aria-hidden="true" /><span>Saved in this browser</span></div>
    </aside>

    <main className="main" id="active-content">
      <header className="topbar">
        <div className="crumb">
          <button className="icon-button mobile-toggle" onClick={() => setMobileNav(open => !open)}
            aria-label={mobileNav ? "Close navigation" : "Open navigation"} aria-expanded={mobileNav} aria-controls="site-navigation">
            {mobileNav ? <X size={23} /> : <Menu size={23} />}
          </button>
          <span>Campaign</span><span className="crumb-divider">/</span><strong>{nav.find(item => item.id === page)?.label}</strong>
        </div>
        <Badge tone={environment === "sandbox" ? "violet" : timeline.prelaunch ? "amber" : "green"} dot>{environment === "sandbox" ? "Sandbox" : timeline.prelaunch ? "Prelaunch" : "In play"}</Badge>
      </header>
      <div className="page-content" key={page}>
        {loadError && <div className="load-alert"><Alert>{loadError} Showing the starting reference.</Alert><button className="button button-secondary" onClick={() => void load()}>Reload journal</button></div>}
        {page === "overview" && <Overview workspace={workspace} onScene={() => navigate("scenes")} onCheckpoint={() => environment === "sandbox" ? navigate("published") : showReference("checkpoint")}
          onThreads={() => showPeople("threads")} onJobs={() => showPeople("jobs")} onRelationship={() => showPeople("relationship")} />}
        {page === "scenes" && <SceneDesk workspace={workspace} onRecord={draft => open({ type: "scene", draft })}
          onRehearsal={draft => open({ type: "rehearsal", draft })} onCopy={(text, label) => void copy(text, label)} />}
        {page === "ledger" && <Ledger journal={workspace.working} onMovement={() => open({ type: "movement" })} onVehicle={() => open({ type: "vehicle" })} />}
        {page === "people" && <People journal={workspace.working} tab={peopleTab} setTab={setPeopleTab}
          onThread={thread => open({ type: "thread", thread })} onJob={job => open({ type: "job", job })} onContact={contact => open({ type: "contact", contact })} />}
        {page === "published" && <Publication environment={environment} {...publication} />}
        {environment === "canonical" && page === "canon" && <Reference workspace={workspace} tab={referenceTab} setTab={setReferenceTab} onAudit={() => navigate("audit")}
          onAdopt={() => open({ type: "adopt" })} onScene={() => navigate("scenes")} onHandoff={handoff} />}
        {environment === "canonical" && page === "audit" && <Audit workspace={workspace} onImport={() => open({ type: "audit" })} onCopy={(text, label) => void copy(text, label)} />}
      </div>
    </main>
    {modal && <CampaignModal key={modalSequence.current} modal={modal} workspace={workspace} busy={busy} error={saveError}
      onSave={save} onClose={() => setModal(null)} />}
    {toast && <div className="toast" role="status"><CircleCheck size={19} />{toast}</div>}
  </div>;
}
