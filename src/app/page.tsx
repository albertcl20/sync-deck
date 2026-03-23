"use client";

import { useEffect, useMemo, useState } from "react";

type Lane = "needs-david" | "needs-albert" | "shared";
type Priority = "high" | "medium" | "low";
type SignalKind = "decision" | "blocker" | "action" | "risk" | "open-loop";

type Card = {
  id: string;
  title: string;
  owner: string;
  lane: Lane;
  priority: Priority;
  why: string;
  nextAction: string;
  due: string;
  confidence: number;
};

type Signal = {
  kind: SignalKind;
  text: string;
  priority: Priority;
};

type Digest = {
  summary: string;
  decision: string;
  blocker: string;
  needsDavid: string;
  needsAlbert: string;
  nextStep: string;
  confidence: number;
  signals: Signal[];
  cards: Card[];
};

type BoardState = {
  raw: string;
  title: string;
  digest: Digest;
  cards: Card[];
  lastUpdated: string;
};

const STORAGE_KEY = "sync-deck-v1";

const seedRaw = `David: We need a cleaner way to collaborate without drowning in status noise.
Albert: I can turn rough notes into a compact handoff with decisions, blockers, and next actions.
David: Good. Keep it minimal, light, and genuinely usable.
Albert: The current blocker is that context gets scattered across chat and projects, so the next move is often fuzzy.
David: Then make the app ruthless about three things: what changed, what you need from me, and what happens next.`;

const seedBoard = buildBoard("David ↔ Albert working sync", seedRaw);

export default function Home() {
  const initialBoard = useMemo(() => loadBoard() ?? seedBoard, []);
  const [raw, setRaw] = useState(initialBoard.raw);
  const [title, setTitle] = useState(initialBoard.title);
  const [cards, setCards] = useState<Card[]>(initialBoard.cards);
  const [copyState, setCopyState] = useState("");

  const digest = useMemo(() => analyze(raw, title), [raw, title]);

  useEffect(() => {
    const payload: BoardState = {
      raw,
      title,
      digest,
      cards,
      lastUpdated: new Date().toISOString(),
    };

    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  }, [cards, digest, raw, title]);

  useEffect(() => {
    if (!copyState) return;
    const timer = window.setTimeout(() => setCopyState(""), 1500);
    return () => window.clearTimeout(timer);
  }, [copyState]);

  function refreshCardsFromDigest() {
    setCards(digest.cards);
  }

  function updateCard(id: string, patch: Partial<Card>) {
    setCards((current) => current.map((card) => (card.id === id ? { ...card, ...patch } : card)));
  }

  function addCard() {
    setCards((current) => [
      {
        id: crypto.randomUUID(),
        title: "New collaboration item",
        owner: "Shared",
        lane: "shared",
        priority: "medium",
        why: "State why this matters now.",
        nextAction: "Write the exact next move.",
        due: relativeDate(2),
        confidence: 70,
      },
      ...current,
    ]);
  }

  function removeCard(id: string) {
    setCards((current) => current.filter((card) => card.id !== id));
  }

  async function copy(text: string, label: string) {
    await navigator.clipboard.writeText(text);
    setCopyState(label);
  }

  function resetDemo() {
    window.localStorage.removeItem(STORAGE_KEY);
    setRaw(seedRaw);
    setTitle("David ↔ Albert working sync");
    setCards(seedBoard.cards);
  }

  const boardBrief = buildBoardBrief({ title, digest, cards });
  const davidLane = cards.filter((card) => card.lane === "needs-david");
  const albertLane = cards.filter((card) => card.lane === "needs-albert");
  const sharedLane = cards.filter((card) => card.lane === "shared");
  const urgentCount = cards.filter((card) => card.priority === "high").length;

  return (
    <main className="page-shell">
      <div className="page-grid">
        <section className="hero card">
          <div>
            <span className="eyebrow">Sync Deck</span>
            <h1>Clean handoffs for working with David.</h1>
            <p>
              Paste messy notes, assistant output, or a chat thread. Sync Deck distills the collaboration into one short brief, an explicit David queue,
              an explicit Albert queue, and a board of concrete next actions.
            </p>
          </div>

          <div className="metric-grid">
            <Metric label="Summary quality" value={`${digest.confidence}%`} note={digest.confidence >= 80 ? "Sharp enough to use now" : "Needs a cleaner source note"} />
            <Metric label="Urgent items" value={`${urgentCount}`} note={urgentCount ? "Worth clearing first" : "No obvious fire"} />
            <Metric label="Needs David" value={`${davidLane.length}`} note={davidLane[0]?.title ?? "Nothing waiting on David"} />
            <Metric label="Needs Albert" value={`${albertLane.length}`} note={albertLane[0]?.title ?? "Nothing queued for Albert"} />
          </div>
        </section>

        <section className="workspace-grid">
          <div className="column-main">
            <section className="card stack-gap">
              <div className="section-header">
                <div>
                  <span className="eyebrow">Source</span>
                  <h2>Paste the messy reality</h2>
                </div>
                <button className="ghost-button" type="button" onClick={resetDemo}>
                  Reset demo
                </button>
              </div>

              <label className="field">
                <span>Working title</span>
                <input value={title} onChange={(event) => setTitle(event.target.value)} className="input" />
              </label>

              <label className="field">
                <span>Notes, transcript, or assistant update</span>
                <textarea
                  value={raw}
                  onChange={(event) => setRaw(event.target.value)}
                  className="input textarea-lg"
                  placeholder="Paste a conversation, rough notes, or a handoff draft."
                />
              </label>

              <div className="toolbar">
                <button className="primary-button" type="button" onClick={refreshCardsFromDigest}>
                  Refresh action board from notes
                </button>
                <button className="ghost-button" type="button" onClick={() => copy(boardBrief, "board brief")}>
                  Copy brief
                </button>
                {copyState ? <span className="copied-state">Copied {copyState}.</span> : null}
              </div>
            </section>

            <section className="card stack-gap">
              <div className="section-header">
                <div>
                  <span className="eyebrow">Distilled brief</span>
                  <h2>What actually matters now</h2>
                </div>
                <button className="ghost-button" type="button" onClick={() => copy(boardBrief, "brief")}>Copy</button>
              </div>

              <div className="brief-grid">
                <BriefBlock label="Short summary" value={digest.summary} />
                <BriefBlock label="Decision or call" value={digest.decision} />
                <BriefBlock label="Blocker" value={digest.blocker} />
                <BriefBlock label="What David needs to do" value={digest.needsDavid} />
                <BriefBlock label="What Albert should do" value={digest.needsAlbert} />
                <BriefBlock label="Exact next step" value={digest.nextStep} />
              </div>
            </section>

            <section className="card stack-gap">
              <div className="section-header">
                <div>
                  <span className="eyebrow">Action board</span>
                  <h2>One board. Three lanes. No theater.</h2>
                </div>
                <button className="ghost-button" type="button" onClick={addCard}>Add item</button>
              </div>

              <div className="lane-grid">
                <LaneColumn title="Needs David" subtitle="Calls, approvals, decisions" items={davidLane} onUpdate={updateCard} onRemove={removeCard} />
                <LaneColumn title="Needs Albert" subtitle="Execution that can run now" items={albertLane} onUpdate={updateCard} onRemove={removeCard} />
                <LaneColumn title="Shared" subtitle="Worth a short sync" items={sharedLane} onUpdate={updateCard} onRemove={removeCard} />
              </div>
            </section>
          </div>

          <aside className="column-side stack-gap">
            <section className="card stack-gap">
              <div className="section-header compact">
                <div>
                  <span className="eyebrow">Signal scan</span>
                  <h2>What the note is signaling</h2>
                </div>
              </div>

              <div className="signal-list">
                {digest.signals.map((signal) => (
                  <div key={`${signal.kind}-${signal.text}`} className={`signal signal-${signal.priority}`}>
                    <div className="signal-top">
                      <span className="pill">{signal.kind}</span>
                      <span className="pill subtle">{signal.priority}</span>
                    </div>
                    <p>{signal.text}</p>
                  </div>
                ))}
              </div>
            </section>

            <section className="card stack-gap">
              <div className="section-header compact">
                <div>
                  <span className="eyebrow">Ready-to-send</span>
                  <h2>Clean update for David</h2>
                </div>
              </div>

              <textarea readOnly className="input textarea-md monospace" value={boardBrief} />
              <button className="primary-button" type="button" onClick={() => copy(boardBrief, "ready update")}>Copy ready update</button>
            </section>

            <section className="card stack-gap">
              <div className="section-header compact">
                <div>
                  <span className="eyebrow">Why this is useful</span>
                  <h2>Designed for real collaboration, not dashboard cosplay</h2>
                </div>
              </div>
              <ul className="plain-list">
                <li>Turns messy notes into a brutally short handoff.</li>
                <li>Separates what David needs to decide from what Albert can just do.</li>
                <li>Keeps a live action board in local storage, so the app is usable right after deploy.</li>
                <li>Minimal light-theme UI. No neon AI nightclub nonsense.</li>
              </ul>
            </section>
          </aside>
        </section>
      </div>
    </main>
  );
}

function LaneColumn({
  title,
  subtitle,
  items,
  onUpdate,
  onRemove,
}: {
  title: string;
  subtitle: string;
  items: Card[];
  onUpdate: (id: string, patch: Partial<Card>) => void;
  onRemove: (id: string) => void;
}) {
  return (
    <div className="lane">
      <div className="lane-header">
        <div>
          <h3>{title}</h3>
          <p>{subtitle}</p>
        </div>
        <span className="pill">{items.length}</span>
      </div>

      <div className="lane-stack">
        {items.length ? (
          items.map((item) => (
            <article key={item.id} className="task-card">
              <div className="task-top">
                <input className="card-title-input" value={item.title} onChange={(event) => onUpdate(item.id, { title: event.target.value })} />
                <button className="mini-danger" type="button" onClick={() => onRemove(item.id)}>
                  Remove
                </button>
              </div>

              <div className="card-pill-row">
                <span className={`pill priority-${item.priority}`}>{item.priority}</span>
                <span className="pill subtle">{item.owner}</span>
                <span className="pill subtle">{item.confidence}% confidence</span>
              </div>

              <label className="field compact-field">
                <span>Why it matters</span>
                <textarea className="input textarea-sm" value={item.why} onChange={(event) => onUpdate(item.id, { why: event.target.value })} />
              </label>

              <label className="field compact-field">
                <span>Next action</span>
                <textarea className="input textarea-sm" value={item.nextAction} onChange={(event) => onUpdate(item.id, { nextAction: event.target.value })} />
              </label>

              <div className="task-meta-grid">
                <label className="field compact-field">
                  <span>Owner</span>
                  <input className="input" value={item.owner} onChange={(event) => onUpdate(item.id, { owner: event.target.value })} />
                </label>
                <label className="field compact-field">
                  <span>Due</span>
                  <input className="input" type="date" value={item.due} onChange={(event) => onUpdate(item.id, { due: event.target.value })} />
                </label>
              </div>
            </article>
          ))
        ) : (
          <div className="empty-state">Nothing here right now.</div>
        )}
      </div>
    </div>
  );
}

function Metric({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="metric">
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{note}</small>
    </div>
  );
}

function BriefBlock({ label, value }: { label: string; value: string }) {
  return (
    <div className="brief-block">
      <span>{label}</span>
      <p>{value}</p>
    </div>
  );
}

function loadBoard(): BoardState | null {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as BoardState;
    if (!parsed?.raw || !parsed?.title || !Array.isArray(parsed.cards)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function buildBoard(title: string, raw: string): BoardState {
  const digest = analyze(raw, title);
  return {
    raw,
    title,
    digest,
    cards: digest.cards,
    lastUpdated: new Date().toISOString(),
  };
}

function analyze(raw: string, title: string): Digest {
  const lines = raw
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);

  const sentences = raw
    .replace(/\n/g, " ")
    .split(/(?<=[.!?])\s+/)
    .map((part) => part.trim())
    .filter(Boolean);

  const decisionLine = findFirst(lines, ["decide", "decision", "approve", "confirm", "choose", "yes/no"]) || "No explicit decision call surfaced.";
  const blockerLine = findFirst(lines, ["blocker", "blocked", "stuck", "risk", "waiting", "fuzzy", "scattered"]) || "No hard blocker surfaced.";
  const davidLine = findFirst(lines, ["need david", "david:", "david to", "confirm", "approve", "choose"]) || "No explicit ask for David yet.";
  const albertLine = findFirst(lines, ["albert:", "i can", "i will", "next i", "next i'll", "ship", "build", "turn this into"]) || "No explicit execution path for Albert yet.";
  const nextLine = findFirst(lines, ["next", "then", "after that", "exact next", "i will", "ship", "make"]) || "Write one exact next move.";

  const summary = summarize(title, sentences);
  const signals = buildSignals(lines);
  const cards = buildCards({ title, decisionLine, blockerLine, davidLine, albertLine, nextLine, signals });
  const confidence = clamp(58 + Math.min(30, lines.length * 4) + (decisionLine.includes("No explicit") ? -10 : 6) + (blockerLine.includes("No hard") ? -6 : 6), 42, 96);

  return {
    summary,
    decision: cleanLine(decisionLine),
    blocker: cleanLine(blockerLine),
    needsDavid: toAsk(cleanLine(davidLine), "David"),
    needsAlbert: toAsk(cleanLine(albertLine), "Albert"),
    nextStep: toNextStep(cleanLine(nextLine)),
    confidence,
    signals,
    cards,
  };
}

function summarize(title: string, sentences: string[]) {
  if (!sentences.length) return `No real note yet for ${title}.`;
  const top = sentences.slice(0, 2).join(" ");
  return `${title}: ${top}`;
}

function buildSignals(lines: string[]): Signal[] {
  const rules: Array<{ kind: SignalKind; words: string[]; priority: Priority }> = [
    { kind: "decision", words: ["decide", "decision", "approve", "choose", "confirm"], priority: "high" },
    { kind: "blocker", words: ["blocker", "blocked", "stuck", "waiting", "scattered", "fuzzy"], priority: "high" },
    { kind: "action", words: ["next", "ship", "build", "write", "turn", "make"], priority: "medium" },
    { kind: "risk", words: ["risk", "drift", "noise", "miss", "slow"], priority: "medium" },
    { kind: "open-loop", words: ["need", "should", "have to", "must"], priority: "low" },
  ];

  const results: Signal[] = [];

  for (const line of lines) {
    const lower = line.toLowerCase();
    for (const rule of rules) {
      if (rule.words.some((word) => lower.includes(word))) {
        results.push({ kind: rule.kind, text: cleanLine(line), priority: rule.priority });
        break;
      }
    }
  }

  return results.slice(0, 8);
}

function buildCards({
  title,
  decisionLine,
  blockerLine,
  albertLine,
  nextLine,
  signals,
}: {
  title: string;
  decisionLine: string;
  blockerLine: string;
  davidLine: string;
  albertLine: string;
  nextLine: string;
  signals: Signal[];
}): Card[] {
  const cards: Card[] = [];

  if (!decisionLine.includes("No explicit")) {
    cards.push({
      id: crypto.randomUUID(),
      title: `Decision for ${title}`,
      owner: "David",
      lane: "needs-david",
      priority: "high",
      why: cleanLine(decisionLine),
      nextAction: `Make the call, then confirm the direction in one sentence.`,
      due: relativeDate(1),
      confidence: 76,
    });
  }

  if (!albertLine.includes("No explicit")) {
    cards.push({
      id: crypto.randomUUID(),
      title: `Execution pass on ${title}`,
      owner: "Albert",
      lane: "needs-albert",
      priority: blockerLine.includes("No hard") ? "medium" : "high",
      why: cleanLine(albertLine),
      nextAction: toNextStep(cleanLine(nextLine)),
      due: relativeDate(1),
      confidence: 82,
    });
  }

  cards.push({
    id: crypto.randomUUID(),
    title: `Clean handoff for ${title}`,
    owner: "Shared",
    lane: "shared",
    priority: signals.some((signal) => signal.kind === "blocker") ? "high" : "medium",
    why: cleanLine(blockerLine),
    nextAction: `Rewrite the handoff so it answers what changed, what is blocked, and what happens next.`,
    due: relativeDate(2),
    confidence: 72,
  });

  return cards.slice(0, 4);
}

function buildBoardBrief({ title, digest, cards }: { title: string; digest: Digest; cards: Card[] }) {
  return [
    `${title}`,
    "",
    `Summary: ${digest.summary}`,
    `Decision / call: ${digest.decision}`,
    `Blocker: ${digest.blocker}`,
    `Need from David: ${digest.needsDavid}`,
    `Albert should do: ${digest.needsAlbert}`,
    `Exact next step: ${digest.nextStep}`,
    "",
    "Board:",
    ...cards.map((card, index) => `${index + 1}. [${card.lane}] ${card.title} — ${card.nextAction} (owner: ${card.owner}, due: ${card.due})`),
  ].join("\n");
}

function findFirst(lines: string[], words: string[]) {
  return lines.find((line) => words.some((word) => line.toLowerCase().includes(word)));
}

function cleanLine(line: string) {
  return line.replace(/^[A-Za-z]+:\s*/, "").trim();
}

function toAsk(text: string, name: string) {
  if (text.startsWith("No explicit")) return text;
  return text.toLowerCase().includes(name.toLowerCase()) ? text : `${name} should: ${text}`;
}

function toNextStep(text: string) {
  if (text.startsWith("No explicit")) return "Write one concrete next move with an owner and timing.";
  if (/^next/i.test(text)) return text;
  return `Next: ${text}`;
}

function relativeDate(daysFromNow: number) {
  const date = new Date();
  date.setDate(date.getDate() + daysFromNow);
  return date.toISOString().slice(0, 10);
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}
