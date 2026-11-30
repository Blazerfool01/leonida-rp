import { current, type Journal } from "./model";

export const campaignScenarios = ["everyday", "job", "continuity", "relationship", "roadside", "house-party"] as const;
export type CampaignScenario = typeof campaignScenarios[number];
export type Scenario = CampaignScenario | "roadside" | "house-party" | "job-gone-wrong";
export type SceneDraft = {
  scenario: Scenario;
  title: string;
  setting: string;
  prose: string;
  speaker: string;
  line: string;
  prompt: string;
  choices: string[];
  continuity: string[];
  rehearsal: boolean;
};

export const scenarioLabels: Record<Scenario, string> = {
  everyday: "A day in the Keys",
  job: "Follow up a job",
  continuity: "Pick up a thread",
  relationship: "Relationship beat",
  roadside: "Roadside first meeting",
  "house-party": "House-party first meeting",
  "job-gone-wrong": "A job goes wrong",
};

const everydayOpeners = [
  {
    title: "One bay still open",
    setting: "Rafa’s garage · Late evening",
    prose: "The rain has eased to a drip off the garage awning. A radio inside catches every third word of a traffic report. Rafa stands beside a rack of tyres, trying to flatten a damp receipt against his forearm.",
    line: "You got a minute? I could use a second pair of hands. If you’re busy, say so.",
  },
  {
    title: "The part that didn’t come",
    setting: "Rafa’s garage · Late afternoon",
    prose: "Heat shimmers over the road. The delivery van idles past the garage without slowing. Rafa watches it go, then turns the empty cardboard box on the counter so its return label faces down.",
    line: "They sent the wrong one again. You got a minute? I want to figure out what can actually wait.",
  },
  {
    title: "Before the shutters come down",
    setting: "Rafa’s garage · Early evening",
    prose: "Only one bay light is still lit. A chain rattles against a suspended shutter and somewhere out back a hose taps steadily on the concrete. Rafa sets his keys down beside an unfinished cup of coffee.",
    line: "Had somebody cancel. If you want a bit of work this week, we can talk about it now.",
  },
];

export function generateScene(
  journal: Journal,
  scenario: Scenario,
  take: number,
  subjectId = "",
  mode?: "campaign" | "rehearsal",
): SceneDraft {
  const state = current(journal);
  const branch = take % 3;
  const firstMeeting = scenario === "roadside" || scenario === "house-party";
  const rehearsal = mode ? mode === "rehearsal" : firstMeeting || scenario === "job-gone-wrong";
  if (!rehearsal && firstMeeting && state.relationship.toLowerCase() !== "strangers") {
    throw new Error("A first encounter requires Andre and Lucia to be strangers in the working journal.");
  }
  if (!rehearsal && scenario === "job-gone-wrong") throw new Error("Choose this hypothetical scenario in the rehearsal lab.");
  const meetingContext = rehearsal
    ? "Rehearsal assumption · Andre and Lucia have never met."
    : `Proposed first encounter · ${journal.baseline.id} · Day ${state.day}, Chapter ${state.chapter}`;
  const scene = (details: Omit<SceneDraft, "scenario" | "rehearsal">): SceneDraft => ({ ...details, rehearsal, scenario });
  if (scenario === "roadside") return scene({
    title: "The canopy light",
    setting: "Roadside shop, Leonida Keys · Late evening",
    prose: [
      "A ceiling fan turns behind the shop window. The rain has filled the old wheel ruts with pink reflections. A woman under the canopy shifts her grocery bag away from a leak in the roof, leaving room on the dry side.",
      "The pump display has gone dark. Inside the shop, a clerk leans over the counter to heat something in the microwave. Out by the door, a woman holds it open for a kid who's counting change with both hands.",
      "A loose ice sign bumps against the brick in the wind. One car sits under the canopy and a woman beside it pulls a damp paper bag upright before it splits.",
    ][branch],
    speaker: "Woman under the canopy",
    line: [
      "If you’re waiting for the rain to stop, I’ve been trying that for ten minutes.",
      "You here for petrol too? Looks like he’s got one working pump and a microwave taking priority.",
      "Hey. Can you tell if the bottom of this is about to go, or am I imagining it?",
    ][branch],
    prompt: "How does Andre respond?",
    choices: ["Answer her", "Ask what happened", "Give her space"],
    continuity: [meetingContext, "Andre can learn her name through conversation."],
  });
  if (scenario === "house-party") return scene({
    title: "Outside sounds better",
    setting: "A crowded Keys rental · Late evening",
    prose: [
      "Bass carries through the siding into the back steps. A woman with a plastic cup tilts her head towards the kitchen window as somebody inside tries the same joke for the third time. She moves her cup off the only dry patch on the railing.",
      "The back door sticks on swollen wood. When someone finally shoulders it open, warm air and laughter spill out. A woman near the rail lifts her cup out of the way and the door swings shut between one line of a song and the next.",
      "The speaker inside cuts out. Someone cheers, someone swears, and then the patio has a few quiet seconds in it. A woman at the steps glances at the empty cooler by her feet.",
    ][branch],
    speaker: "Woman on the steps",
    line: [
      "You know whose place this is? I’ve heard three different names.",
      "The person who brought the good ice has left. I think that’s the party over.",
      "That’s the quietest it’s been all night. You reckon anyone’ll let it last?",
    ][branch],
    prompt: "What does Andre say or do?",
    choices: ["Stay and talk", "Ask about the host", "Leave the conversation open"],
    continuity: [meetingContext, "A first encounter leaves room for indifference, curiosity or friction."],
  });
  if (scenario === "job-gone-wrong") return scene({
    title: "Half a day for nothing",
    setting: "Parking lot by the marina · Dusk",
    prose: [
      "The last marina light flickers on. The contact has gone home and the money for the afternoon’s work hasn’t come through. Lucia sets the unsigned receipt on the bonnet, smoothing it with her palm as the sea breeze picks up.",
      "A tow truck takes the turn out of the lot. The breakdown has cost the afternoon, and the job’s contact is no longer answering. Lucia reads the voicemail timestamp twice, then puts the phone face-down between them.",
      "Rain starts in big, spaced-out drops. The person who promised to cover materials has left two words in the group chat, ‘sort it.’ Lucia lets the screen go black before she speaks.",
    ][branch],
    speaker: "Lucia",
    line: [
      "I can be angry about the money and still want us to go home together. Can we work out which thing we’re talking about first?",
      "Next time someone tells us it’ll be quick, I’m setting a timer. What do you want to do now?",
      "I’ll tell him exactly what we’re owed. If you want to handle that part, tell me before I ring.",
    ][branch],
    prompt: "What does Andre say to Lucia before either of them makes a call?",
    choices: ["Talk through what each of them is owed", "Ask what Lucia wants to do", "Suggest calling it a night"],
    continuity: ["Rehearsal assumption · Andre and Lucia are already in an established relationship.", "Payment, repair costs and trust changes depend on what happens in play."],
  });

  const grounding = [
    `Working baseline ${journal.baseline.id} · Day ${state.day}, Chapter ${state.chapter}`,
    state.recent ? `Last recorded scene · ${state.recent.title}` : "Opening location and time are proposals until played.",
    ...(state.recent?.consequence ? [`Last consequence · ${state.recent.consequence}`] : []),
    ...(state.recent?.knowledge ? [`What Andre learned · ${state.recent.knowledge}`] : []),
  ];
  if (scenario === "job") {
    const job = journal.jobs.find(item => item.id === subjectId && ["Lead", "Available", "Accepted"].includes(item.status));
    if (!job) throw new Error("Choose a job lead, available job or accepted job.");
    return scene({
      title: `A word with ${job.contact}`,
      setting: "Leonida Keys · Proposed follow-up",
      prose: [
        "A fan ticks softly in a doorway. The street behind it is slowing down for the evening. The contact slides a spare chair into the shade and waits a beat before speaking.",
        "The contact checks the time, then puts the phone away. It takes a passing truck and a moment of quiet before the conversation can start.",
        "A thin stripe of sunlight cuts across the floor. The contact checks a note on a scrap of paper, then turns it over to keep it from blowing away.",
      ][branch],
      speaker: job.contact,
      line: job.status === "Accepted"
        ? ["I wanted to check the timing with you before we get going. What have you got space for?", "We’ve got one change to talk about before we start. You got a second?", "Still good for what we agreed? I want to hear it from you first."][branch]
        : ["I’ve got a bit of work coming up. We can talk hours and pay if you’re interested.", "You’re welcome to hear me out. There’s a small job, if the timing suits.", "Tell me what sort of hours you could actually do. Then we can see if this works."][branch],
      prompt: "What does Andre want to establish before agreeing to anything?",
      choices: ["Ask about the work", "Confirm hours and compensation", "Decline or leave it open"],
      continuity: [...grounding, `Job · ${job.title} (${job.status})`, job.note],
    });
  }
  if (scenario === "relationship") {
    if (["strangers", "undisclosed"].includes(state.relationship.toLowerCase())) throw new Error("Play a meeting before drafting a relationship beat.");
    return scene({
      title: "Five minutes",
      setting: "A quiet stretch of the Keys · Proposed conversation",
      prose: [
        "The heat is finally coming out of the concrete. Lucia finds a spot where the traffic is quiet enough to talk, checks the time and tucks her phone back into her pocket.",
        "A light from across the water pulls a wavering line across the canal. Lucia stops at the railing and watches it break up when a boat passes.",
        "A shopkeeper brings in the last of the pavement signs. Lucia stays a moment after he closes the door and turns the key.",
      ][branch],
      speaker: "Lucia",
      line: [
        "I’ve got five minutes before I have to be somewhere. What did you want to tell me?",
        "You free to talk for a minute? I’d rather say it here where I can actually hear you.",
        "Before I go, is there anything from last time you want to clear up?",
      ][branch],
      prompt: "Andre can decide what, if anything, he wants to share.",
      choices: ["Talk honestly", "Ask what’s on her mind", "Leave it for another time"],
      continuity: [...grounding, `Working relationship · ${state.relationship}`],
    });
  }
  if (scenario === "continuity") {
    const thread = journal.threads.find(item => item.id === subjectId && item.status !== "Resolved");
    if (!thread) throw new Error("Choose an open thread first.");
    const rafa = journal.contacts.find(contact => contact.id === "rafa");
    return scene({
      title: "A quiet moment to follow up",
      setting: "Leonida Keys · Proposed downtime",
      prose: [
        "A shower pushes everyone under the nearest awning. The road is quiet enough to hear the gutters clearing, and for a little while there’s room to decide what needs doing next.",
        "The morning is still cool. A delivery crew unfolds the ramp at the shop next door while the rest of the road takes its time waking up.",
        "Streetlights come on one at a time. A pair of neighbours exchange a brief word and head home, leaving the space outside the shop empty.",
      ][branch],
      speaker: rafa?.name ?? "Local shopkeeper",
      line: ["You looking for somebody, or just waiting it out?", "You need something while I’m still here?", "You got anywhere you’ve got to be right now?"][branch],
      prompt: "Andre can bring up the unresolved matter, look for somebody with firsthand knowledge, or leave it for later.",
      choices: ["Ask a grounded question", "Check who would know", "Let the thread wait"],
      continuity: [...grounding, `${thread.planned ? "Planning note" : "Open thread"} · ${thread.title}`, thread.note],
    });
  }
  const beat = everydayOpeners[branch];
  return scene({
    title: beat.title, setting: beat.setting, prose: beat.prose, speaker: "Rafa", line: beat.line,
    prompt: "Rafa waits for Andre’s answer. What does Andre do?",
    choices: ["Hear Rafa out", "Ask about pay or repairs", "Head out"],
    continuity: [...grounding, "Rafa is a known contact. Work and pay must be confirmed in the scene."],
  });
}
