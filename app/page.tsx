"use client";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  ArrowUp,
  CalendarDays,
  ChevronDown,
  Menu,
  X,
  Play,
  MousePointerClick,
  ChartNoAxesCombined,
  Funnel,
  Users,
  Check,
  Copy,
  CodeXml,
  Plus,
} from "lucide-react";
import { Thread, MetricsArt } from "./graphics";
import "./home.css";

const navigation = [
  ["Product", "#features"],
  ["How it works", "#how"],
  ["Developers", "#developers"],
  ["FAQ", "#faq"],
];
const features = [
  [
    MousePointerClick,
    "Event tracking",
    "Track clicks, uploads and custom actions with their properties.",
  ],
  [
    Funnel,
    "Conversion funnels",
    "Order the steps in a workflow and see who makes it through.",
  ],
  [
    Users,
    "Unique visitors",
    "Distinguish return visits from new visitors across sessions.",
  ],
  [
    ChartNoAxesCombined,
    "Period comparisons",
    "Compare any date range with the previous period of equal length.",
  ],
] as const;
const faq = [
  [
    "What counts as a conversion?",
    "A visitor converts when they complete every funnel step in order within the selected dates. They can take other actions or return in a later session.",
  ],
  [
    "Can I try EventLens without creating an account?",
    "Yes. Open the demo to explore 60 days of synthetic activity. Change the date range, filter by device or inspect individual events. The demo is read-only.",
  ],
  [
    "How are visitors identified?",
    "The SDK stores a random ID for each project in the browser. A new session starts after 30 minutes of inactivity. Clearing browser storage or switching devices starts a new identity.",
  ],
  [
    "Can my team share a project?",
    "Yes. Owners can give verified accounts viewer or editor access. Viewers can read reports. Editors can also update the funnel.",
  ],
  [
    "Where do I find the installation snippet?",
    "Sign in, create a project from the sidebar, then choose SDK setup. Copy the script into your site and use analytics.track() where each action happens.",
  ],
];
const examples = [
  { days: 7, counts: [2940, 2076, 1420, 910] },
  { days: 14, counts: [6200, 4640, 3320, 2050] },
  { days: 30, counts: [12480, 9360, 6864, 4368] },
];
const labels = ["Visited site", "Signed up", "Started trial", "Subscribed"];
const snippet =
  'analytics.track("signed_up");\nanalytics.track("trial_started", {\n  plan: "pro"\n});\nanalytics.track("subscribed");';
function Brand() {
  return (
    <a className="brand" href="/">
      <i className="logo" />
      EventLens
    </a>
  );
}

function FunnelPreview() {
  const [period, setPeriod] = useState(2),
    [focus, setFocus] = useState<number | null>(null);
  const { counts } = examples[period];
  const rates = counts.map((n) => n / counts[0]);
  const index = focus ?? 3;
  const loss = index ? 100 * (1 - counts[index] / counts[index - 1]) : 0;
  return (
    <div className="plot-wrap">
      <div className="plot">
        <div className="plot-head">
          <span>
            <Funnel />
          </span>
          <strong>Conversion funnel</strong>
          <label>
            <CalendarDays />
            {"Last " + examples[period].days + " days"}
            <ChevronDown />
            <select
              aria-label="Example date range"
              value={period}
              onChange={(e) => setPeriod(Number(e.target.value))}
            >
              {examples.map((p, i) => (
                <option key={p.days} value={i}>
                  Last {p.days} days
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="plot-columns">
          {counts.map((n, i) => (
            <button
              key={i}
              aria-pressed={focus === i}
              onClick={() => setFocus(focus === i ? null : i)}
            >
              <span>{labels[i]}</span>
              <b>{n.toLocaleString("en-US")}</b>
              <small>{+(rates[i] * 100).toFixed(1)}%</small>
            </button>
          ))}
        </div>
        <svg
          className="river"
          viewBox="0 0 520 175"
          preserveAspectRatio="none"
          role="img"
          aria-label="Example visit to subscription funnel"
        >
          <defs>
            {["#a8fa86", "#a8fa86", "#a8fa86", "#a8fa86"].map((c, i) => (
              <linearGradient
                id={"bar" + i}
                key={c}
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop stopColor={c} />
                <stop offset="1" stopColor={c} stopOpacity=".73" />
              </linearGradient>
            ))}
          </defs>
          {[0, 1, 2, 3].map((i) => {
            const x = i * 130,
              top = 175 - 163 * rates[i],
              next = 175 - 163 * (rates[i + 1] ?? rates[i]);
            return (
              <g key={i} opacity={focus === null || focus === i ? 1 : 0.58}>
                {i < 3 && (
                  <path
                    fill="#567c4a"
                    d={`M${x + 93} ${top} C${x + 140} ${top} ${x + 120} ${next} ${x + 167} ${next} V175 H${x + 93}Z`}
                  />
                )}
                <path
                  fill={"url(#bar" + i + ")"}
                  d={`M${x + 6} 175 V${top + 7} q0 -7 7 -7 h104 q7 0 7 7 V175Z`}
                />
              </g>
            );
          })}
        </svg>
        <div className="plot-base" aria-live="polite">
          <span>
            <ArrowUpRight />
            {focus === null
              ? "Overall conversion"
              : index === 0
                ? "Starting visitors"
                : "Drop-off at " + labels[index].toLowerCase()}
          </span>
          <b>
            {focus === null
              ? (rates[3] * 100).toFixed(1) + "%"
              : index === 0
                ? counts[0].toLocaleString("en-US")
                : loss.toFixed(1) + "%"}
          </b>
        </div>
      </div>
      <div className="plot-note">
        Sample data <span>·</span> Select a step to inspect it
      </div>
    </div>
  );
}

export default function Home() {
  const [menu, setMenu] = useState(false),
    [signedIn, setSignedIn] = useState(false),
    [copied, setCopied] = useState(false);
  useEffect(() => {
    fetch("/api/auth/session", { cache: "no-store" })
      .then((r) => r.json())
      .then((s) => setSignedIn(!!s.username))
      .catch(() => {});
  }, []);
  const demoOnly=process.env.NEXT_PUBLIC_DEMO_ONLY==="1";
  const start = demoOnly ? "/demo" : signedIn ? "/dashboard" : "/signup";
  const cta = (
    <a className="action" href={start}>
      <span>
        <ArrowRight />
      </span>
      {demoOnly ? "Explore demo" : signedIn ? "Open dashboard" : "Get started"}
    </a>
  );
  return (
    <div className="home" id="top">
      <main>
        <section className="hero grid-blue">
          <Thread />
          <div className="mast">
            <Brand />
            <nav id="site-nav" className={menu ? "opened" : ""}>
              {navigation.map(([n, to]) => (
                <a key={to} href={to} onClick={() => setMenu(false)}>
                  {n}
                </a>
              ))}
            </nav>
            <a className="signin" href={demoOnly?"https://github.com/Harsh8323/eventlens":"/dashboard"}>
              {demoOnly ? "GitHub" : signedIn ? "Dashboard" : "Sign in"}
              <ArrowUpRight />
            </a>
            <button
              className="menu-trigger"
              aria-label="Toggle navigation"
              aria-expanded={menu}
              aria-controls="site-nav"
              onClick={() => setMenu(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </button>
          </div>
          <MetricsArt />
          <div className="intro">
            <h1>
              <span>
                See where <mark>users</mark>
              </span>
              <span>
                <mark>click, convert</mark>
              </span>
              <span>
                and{" "}
                <b data-ink="drop off." className="ink">
                  drop off.
                </b>
              </span>
            </h1>
            <div className="hero-actions">
              {cta}
              <a className="secondary" href={demoOnly?"#how":"/demo"}>
                <span>
                  <Play />
                </span>
                {demoOnly?"How it works":"Explore demo"}
              </a>
            </div>
          </div>
          <a
            className="scroll-hint"
            href="#features"
            aria-label="Scroll to product"
          >
            <ArrowUp />
          </a>
        </section>
        <section id="features" className="features bound">
          <div>
            <div className="kicker">Product</div>
            <h2>
              Follow the journey, <br />
              <mark>step by step.</mark>
            </h2>
            <div className="feature-list">
              {features.map(([Icon, title, detail], index) => (
                <details key={title} name="feature" open={index === 0}>
                  <summary>
                    <Icon />
                    {title}
                    <Plus />
                  </summary>
                  <p>{detail}</p>
                </details>
              ))}
            </div>
          </div>
          <FunnelPreview />
        </section>
        <section id="how" className="bound how">
          <div>
            <div className="kicker">How it works</div>
            <h2>Start tracking in three steps.</h2>
            <ol>
              {[
                [
                  "Create a project",
                  "Copy your project’s script from SDK setup into your site.",
                ],
                [
                  "Track the actions that matter",
                  "Give every action a name and add properties such as plan or device.",
                ],
                [
                  "Build a funnel",
                  "Choose two to eight events in order. Compare completion rates and inspect drop-offs.",
                ],
              ].map(([title, text]) => (
                <li key={title}>
                  <strong>{title}</strong>
                  <p>{text}</p>
                </li>
              ))}
            </ol>
          </div>
          <div className="code-panel" id="developers">
            <div>
              <CodeXml />
              JavaScript SDK
              <button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(snippet);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  } catch {
                    window
                      .getSelection()
                      ?.selectAllChildren(
                        document.getElementById("example-code")!,
                      );
                  }
                }}
              >
                {copied ? <Check /> : <Copy />}
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
            <pre id="example-code">
              <code>
                {snippet
                  .split(/("[^"]+")/)
                  .map((s, i) => (i % 2 ? <span key={i}>{s}</span> : s))}
              </code>
            </pre>
            <a href={demoOnly?"https://github.com/Harsh8323/eventlens#collect-events":start}>
              Set up tracking <ArrowUpRight />
            </a>
          </div>
        </section>
        <section id="faq" className="questions">
          <div className="bound">
            <div>
              <div className="kicker">FAQ</div>
              <h2>Common questions</h2>
            </div>
            <div>
              {faq.map(([question, answer]) => (
                <details key={question}>
                  <summary>
                    {question}
                    <Plus />
                  </summary>
                  <p>{answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
        <section className="finish grid-blue">
          <Thread />
          <h2>
            Find your first{" "}
            <b className="ink" data-ink="drop-off.">
              drop-off.
            </b>
          </h2>
          {cta}
        </section>
      </main>
      <footer>
        <div className="bound">
          <Brand />
          <a href="/demo">Demo</a>
          <a href="#developers">SDK guide</a>
          <a href={demoOnly?"https://github.com/Harsh8323/eventlens":"/dashboard"}>{demoOnly?"GitHub":"Dashboard"}</a>
          <small>© {new Date().getFullYear()} EventLens</small>
          <a aria-label="Back to top" href="#top">
            <ArrowUp />
          </a>
        </div>
      </footer>
    </div>
  );
}
