"use client";

import { useState } from "react";
import { Clapperboard, Copy, FileText, FlaskConical, History, MapPin, Pencil, Play, Plus, RefreshCw } from "lucide-react";
import { current, rehearsalScenarios, type Outcome, type Workspace } from "./model";
import { campaignScenarios, generateScene, scenarioLabels, type Scenario, type SceneDraft } from "./scenes";
import { Badge, dateDisplay, Empty, IconBox, PanelTitle, SectionTitle, Tabs } from "./ui";

const modes = [{ id: "campaign", label: "Campaign" }, { id: "rehearsal", label: "Rehearsal lab" }] as const;
type Mode = typeof modes[number]["id"];

export function OutcomeItem({ scene }: { scene: Outcome }) {
  return <details className="log-item">
    <summary><span><strong>{scene.title}</strong><small>Day {scene.day} · Chapter {scene.chapter}{scene.worldTime ? ` · ${scene.worldTime}` : ""}</small></span><Badge>Played</Badge></summary>
    <div className="log-content">
      <p>{scene.summary}</p>
      {scene.consequence && <p><strong>Consequence</strong> · {scene.consequence}</p>}
      {scene.knowledge && <p><strong>What Andre learned</strong> · {scene.knowledge}</p>}
      {scene.andreStatus && <p><strong>Andre</strong> · {scene.andreStatus}</p>}
      {scene.luciaStatus && <p><strong>Lucia</strong> · {scene.luciaStatus}</p>}
      {scene.relationship && <p><strong>Relationship</strong> · {scene.relationship}. {scene.relationshipNote}</p>}
      {scene.vehicle && <p><strong>Vehicle</strong> · {scene.vehicle.note}</p>}
      {scene.thread && <p><strong>Follow-up</strong> · {scene.thread}</p>}
    </div>
  </details>;
}

export function SceneDesk({ workspace, onRecord, onRehearsal, onCopy }: {
  workspace: Workspace;
  onRecord: (draft?: SceneDraft) => void;
  onRehearsal: (draft: SceneDraft) => void;
  onCopy: (text: string, label: string) => void;
}) {
  const [mode, setMode] = useState<Mode>("campaign");
  const [scenario, setScenario] = useState<Scenario>("everyday");
  const [subject, setSubject] = useState("");
  const [take, setTake] = useState(0);
  const [draft, setDraft] = useState<SceneDraft | null>(null);
  const [draftBasis, setDraftBasis] = useState("");
  const [move, setMove] = useState("");
  const [problem, setProblem] = useState("");
  const { working } = workspace;
  const state = current(working);
  const jobs = working.jobs.filter(job => ["Lead", "Available", "Accepted"].includes(job.status));
  const threads = working.threads.filter(thread => thread.status !== "Resolved");
  const selectedItems = scenario === "job" ? jobs : scenario === "continuity" ? threads : [];
  const canGenerate = scenario !== "job" && scenario !== "continuity" || selectedItems.length > 0;
  const stale = draft && !draft.rehearsal && draftBasis !== JSON.stringify(working);

  function changeScenario(value: Scenario) {
    setScenario(value);
    setSubject("");
    setTake(0);
    setDraft(null);
    setMove("");
    setProblem("");
  }

  function generate() {
    try {
      setProblem("");
      setDraft(generateScene(working, scenario, take, subject || selectedItems[0]?.id, mode));
      setDraftBasis(JSON.stringify(working));
      setTake(take + 1);
      setMove("");
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "Could not draft this scene.");
    }
  }

  function copyForPlay(draft: SceneDraft) {
    const text = [
      draft.rehearsal ? "Leonida: Two Lives · Rehearsal only" : "Leonida: Two Lives · Campaign scene draft",
      "Continue from this opening. Andre is exclusively player-controlled. Wait for my actions and speech. Lucia and NPCs act autonomously and only know what they credibly learned. Maintain Chapter 3 game spoiler boundary, natural dialogue, balanced realism, and grounded consequences. Preserve the working state until I explicitly record an outcome.",
      ...draft.continuity,
      `${draft.title}\n${draft.setting}\n${draft.prose}\n${draft.speaker}: “${draft.line}”\n${draft.prompt}`,
      move.trim() ? `Andre’s move (provided by player): ${move.trim()}` : "",
    ].filter(Boolean).join("\n\n");
    onCopy(text, "Scene copied for play");
  }

  return <>
    <SectionTitle title="Scene desk" description="Draft a playable opening and record the events that carry forward."
      actions={mode === "campaign" && <button className="button button-secondary" onClick={() => onRecord()}><Plus size={17} />Record outcome</button>} />
    <Tabs value={mode} options={modes} onChange={next => { setMode(next); changeScenario(next === "campaign" ? "everyday" : "roadside"); }} label="Scene mode" />

    <div className="scene-layout">
      <section className="panel">
        <PanelTitle title={mode === "campaign" ? "Draft a scene" : "Set a rehearsal"} icon={mode === "campaign" ? Clapperboard : FlaskConical} />
        <div className="panel-body stack">
          <Badge tone={mode === "campaign" ? "coral" : "violet"}>{mode === "campaign" ? `Day ${state.day} · Chapter ${state.chapter}` : "What-if scenario"}</Badge>
          <label>{mode === "campaign" ? "Scene focus" : "Scenario"}<select value={scenario} onChange={event => changeScenario(event.target.value as Scenario)}>
            {(mode === "campaign" ? campaignScenarios : rehearsalScenarios).map(option => <option key={option}
              disabled={mode === "campaign" && (
                option === "relationship" && ["strangers", "undisclosed"].includes(state.relationship.toLowerCase()) ||
                (option === "roadside" || option === "house-party") && state.relationship.toLowerCase() !== "strangers"
              )} value={option}>
              {scenarioLabels[option]}
            </option>)}
          </select></label>
          {(scenario === "job" || scenario === "continuity") && <label>{scenario === "job" ? "Job" : "Open thread"}
            <select disabled={!selectedItems.length} value={subject || selectedItems[0]?.id || ""} onChange={event => { setSubject(event.target.value); setDraft(null); }}>
              {!selectedItems.length && <option value="">No entries available</option>}
              {selectedItems.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
            </select></label>}
          <p className="muted">{mode === "campaign"
            ? "The draft uses your working checkpoint and recorded context. Andre’s turn stays open."
            : "Play either first encounter or jump ahead to a job complication in an established relationship."}</p>
          {problem && <div className="form-error" role="alert">{problem}</div>}
          <button className="button button-primary" onClick={generate} disabled={!canGenerate}>
            {draft ? <RefreshCw size={16} /> : <Play size={16} />}{draft ? "Generate another take" : "Generate scene"}
          </button>
        </div>
      </section>

      <section className="panel scene-preview" aria-live="polite">
        {draft ? <div className="scene-content">
          <div className="inline-wrap"><Badge tone={draft.rehearsal ? "violet" : "coral"}>{draft.rehearsal ? "Rehearsal" : "Scene draft"}</Badge>
            {stale && <Badge tone="amber">Working state changed</Badge>}</div>
          <h2>{draft.title}</h2>
          <p className="scene-setting"><MapPin size={15} />{draft.setting}</p>
          <p className="scene-prose">{draft.prose}</p>
          <blockquote><span>{draft.speaker}</span><p>“{draft.line}”</p></blockquote>
          <p className="scene-prompt">{draft.prompt}</p>
          <label>Andre’s move <small className="muted">Optional player input</small>
            <textarea value={move} onChange={event => setMove(event.target.value)} rows={2} maxLength={1000} placeholder="Write his response or action…" />
          </label>
          <div className="choice-row" aria-label="Possible approaches">
            {draft.choices.map(choice => <button key={choice} className="choice" aria-pressed={move === choice}
              onClick={() => setMove(choice)}>{choice}</button>)}
          </div>
          <details className="scene-grounding"><summary>Continuity used</summary><ul>{draft.continuity.map(item => <li key={item}>{item}</li>)}</ul></details>
          <div className="actions">
            <button className="button button-secondary" onClick={() => copyForPlay(draft)} disabled={!!stale}><Copy size={17} />Copy for play</button>
            <button className="button button-primary" disabled={!!stale} onClick={() => draft.rehearsal ? onRehearsal(draft) : onRecord(draft)}>
              <Pencil size={16} />{draft.rehearsal ? "Save rehearsal notes" : "Record played outcome"}
            </button>
          </div>
        </div> : <Empty icon={mode === "rehearsal" ? FlaskConical : Clapperboard} title="The next scene starts here">
          {mode === "rehearsal" ? "Choose a test scenario to generate its opening." : "Choose a focus and generate an opening for Andre’s next turn."}
        </Empty>}
      </section>
    </div>

    <section className="panel history-panel">
      <PanelTitle title={mode === "campaign" ? "Scene history" : "Rehearsal notes"} icon={History} />
      {mode === "campaign" ? working.scenes.length
        ? <div className="log-list">{working.scenes.slice().reverse().map(scene => <OutcomeItem key={scene.id} scene={scene} />)}</div>
        : <Empty icon={FileText} title="No played scenes recorded">Scene outcomes appear here after you save them.</Empty>
        : workspace.rehearsals.length
          ? <div className="log-list">{workspace.rehearsals.slice().reverse().map(note => <details key={note.id} className="log-item">
            <summary><span><strong>{note.title}</strong><small>{scenarioLabels[note.scenario]} · {dateDisplay(note.at)}</small></span><Badge tone="violet">Rehearsal</Badge></summary>
            <div className="log-content"><p>{note.notes}</p></div>
          </details>)}</div>
          : <Empty icon={FlaskConical} title="No rehearsal notes saved">Save a useful take or an observation after trying a scene.</Empty>}
    </section>
  </>;
}
