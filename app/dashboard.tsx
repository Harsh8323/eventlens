"use client";
import { useEffect, useState } from "react";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  ChartNoAxesCombined,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronsUpDown,
  CodeXml,
  Copy,
  Download,
  Eye,
  Filter,
  Funnel,
  Layers,
  LayoutDashboard,
  Menu,
  MousePointer2,
  PanelLeft,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Trash2,
  Upload,
  Users,
  X,
  Zap,
} from "lucide-react";
import {
  AreaChart,
  Area,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

import { Account, Profile, Access, api, type Project } from "./account";
type Summary = {
  events: number;
  visitors: number;
  sessions: number;
  conversion: number;
  series: { date: string; events: number; visitors: number }[];
  top: { _id: string; count: number }[];
  funnel: number[];
};
type Report = {
  current: Summary;
  previous: Summary;
  steps: string[];
  names: string[];
  recent: {
    _id: string;
    name: string;
    visitor: string;
    session: string;
    properties: Record<string, unknown>;
    at: string;
  }[];
};
const nav = [
  ["Overview", LayoutDashboard],
  ["Events", Activity],
  ["Funnels", Funnel],
  ["SDK setup", CodeXml],
] as const;
const metrics = [
  ["Unique visitors", "visitors", Users],
  ["Total events", "events", Zap],
  ["Sessions", "sessions", Layers],
  ["Conversion rate", "conversion", ChartNoAxesCombined],
] as const;
const pretty = (value: number) => value.toLocaleString("en-US");
const pct = (n: number) => n.toFixed(1) + "%";
const date = (s: string) =>
  new Date(s).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
const ago = (n: number) =>
  new Date(Date.now() - 86400000 * n).toISOString().slice(0, 10);
function Trend({ values }: { values: number[] }) {
  const max = Math.max(...values),
    min = Math.min(...values);
  return (
    <svg
      className="trend"
      viewBox="0 0 100 36"
      aria-hidden="true"
      preserveAspectRatio="none"
    >
      <polyline
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={values
          .map((v, i) =>
            [
              (i * 100) / (values.length - 1),
              33 - ((v - min) * 30) / (max - min || 1),
            ].join(","),
          )
          .join(" ")}
      />
    </svg>
  );
}

const demoOnly = process.env.NEXT_PUBLIC_DEMO_ONLY === "1";
export default function Workspace({
  preview = false,
  signup = false,
}: {
  preview?: boolean;
  signup?: boolean;
}) {
  const [client] = useState(() => new QueryClient());
  return (
    <QueryClientProvider client={client}>
      {preview ? (
        <Dashboard user="" preview />
      ) : (
        <Account signup={signup}>{(user) => <Dashboard user={user} />}</Account>
      )}
    </QueryClientProvider>
  );
}
function Dashboard({
  user,
  preview = false,
}: {
  user: string;
  preview?: boolean;
}) {
  const preference = "project:" + user;
  const [section, go] = useState("Overview"),
    [project, select] = useState("demo"),
    [modal, show] = useState(""),
    [collapsed, toggle] = useState(false);
  const [range, setRange] = useState({
    start: ago(29),
    end: ago(0),
    label: "Last 30 days",
  });
  const [filter, apply] = useState({ key: "", value: "" }),
    [metric, setMetric] = useState<"visitors" | "events">("visitors");
  const [steps, edit] = useState<string[]>([]),
    [error, warn] = useState(""),
    [origin, setOrigin] = useState(""),
    [copied, copy] = useState(false);
  useEffect(() => {
    setOrigin(location.origin);
    if (!preview) select(localStorage.getItem(preference) || "demo");
  }, []);
  const projects = useQuery<Project[]>({
    queryKey: ["projects"],
    queryFn: async () =>
      preview
        ? [{ _id: "demo", name: "Portfolio Studio", steps: [], role: "viewer" }]
        : api("projects"),
    refetchInterval: (query) => (query.state.error ? 5000 : 30000),
  });
  const active = projects.data?.find((p) => p._id === project);
  useEffect(() => {
    if (projects.data && !active && project !== "demo") change("demo");
  }, [projects.data, project, active]);
  const query = new URLSearchParams({
    project,
    start: range.start,
    end: range.end,
    ...(filter.key ? filter : {}),
  });
  const report = useQuery<Report>({
    queryKey: ["report", query.toString()],
    enabled: !!active,
    retry: false,
    queryFn: async () =>
      project === "demo"
        ? (await import("./sample-report")).sampleReport(query)
        : api("report?" + query),
    refetchInterval: 30000,
  });
  const data = active && !report.isError ? report.data : undefined,
    c = data?.current,
    p = data?.previous;
  const series = c?.series.map((r, i) => ({
    ...r,
    current: r[metric],
    previous: p?.series[i][metric],
  }));
  function change(id: string) {
    select(id);
    localStorage.setItem(preference, id);
    apply({ key: "", value: "" });
    show("");
    go("Overview");
  }
  function open(m: string) {
    warn("");
    show(m);
  }
  const snippet =
    '<script src="' +
    origin +
    '/analytics.js" data-project="' +
    project +
    '"></script>\n<script>\n  analytics.track("page_view");\n</script>';
  const builder =
    active?.role === "viewer" ? (
      <small>View only</small>
    ) : (
      <button
        className="primary"
        onClick={() => {
          edit(data?.steps || active?.steps || []);
          open("Edit funnel");
        }}
      >
        <SlidersHorizontal /> Edit funnel
      </button>
    );
  return (
    <div className={collapsed ? "shell collapsed" : "shell"}>
      <aside>
        <a className="brand" href="/">
          <i className="logo" />
          EventLens
        </a>
        <button
          className="project"
          disabled={preview}
          onClick={() => open("Projects")}
        >
          <b>
            <Layers />
          </b>
          <strong>{active?.name || "Projects"}</strong>
          {!preview && <ChevronsUpDown />}
        </button>
        {nav.map(([label, Icon], i) => (
          <div key={label}>
            {(i === 0 || i === 3) && (
              <small className="group">{i ? "Developer" : "Analytics"}</small>
            )}
            <button
              className={section === label ? "nav selected" : "nav"}
              onClick={() => {
                go(label);
                toggle(false);
              }}
            >
              <Icon />
              {label}
            </button>
          </div>
        ))}
        {active?.role === "owner" && (
          <button className="nav" onClick={() => open("Project access")}>
            <Users />
            Project access
          </button>
        )}
        {preview ? (
          <a className="foot" href="/">
            ← Back to EventLens
          </a>
        ) : (
          <Profile
            user={user}
            role={project === "demo" ? "Demo viewer" : (active?.role ?? "")}
          />
        )}
      </aside>
      <main>
        <header>
          <button
            aria-label="Toggle sidebar"
            className="plain"
            onClick={() => toggle(!collapsed)}
          >
            <PanelLeft className="desktop" />
            <Menu className="mobile" />
          </button>
          <em /> {section === "SDK setup" ? "Developer" : "Analytics"}{" "}
          <ChevronRight />
          <strong>{section}</strong>
          <span className="spacer" />
          {preview ? (
            <a className="demo-cta" href={demoOnly?"/":"/signup"}>
              {demoOnly?"Home":"Get started"}
            </a>
          ) : (
            <small className="live">
              <i
                style={{ background: report.isError ? "#dc4355" : undefined }}
              />
              {report.isError || projects.isError
                ? "Offline"
                : data
                  ? project === "demo"
                    ? "Sample data"
                    : "Live"
                  : "Connecting"}
            </small>
          )}
          <button
            className="plain"
            aria-label="Refresh report"
            onClick={() => {
              projects.refetch();
              report.refetch();
            }}
          >
            <RefreshCw className={report.isFetching ? "spin" : ""} />
          </button>
        </header>
        <article>
          <div className="heading">
            <h1>
              {section}
              <span className="heading-dot">.</span>
            </h1>
            <span className="spacer" />
            {section !== "SDK setup" && (
              <>
                <button onClick={() => open("Date range")}>
                  <CalendarDays />
                  {range.label}
                  <ChevronDown />
                </button>
                <button
                  className={filter.key ? "tinted" : ""}
                  onClick={() => open("Filter events")}
                >
                  <Filter />
                  {filter.key ? filter.key + " = " + filter.value : "Filters"}
                </button>
              </>
            )}
          </div>
          {projects.isError && (
            <div className="box" role="alert">
              Could not load your projects.{" "}
              <button onClick={() => projects.refetch()}>Retry</button>
            </div>
          )}
          {report.isError && (
            <div className="box">
              Could not load analytics.{" "}
              <button onClick={() => change("demo")}>Open demo</button>
            </div>
          )}
          {section === "SDK setup" && project === "demo" ? (
            <div className="box">
              <h2>Start collecting events</h2>
              <p>
                The sample project is read-only. Create a project to get your
                tracking snippet.
              </p>
              {preview ? (
                <a className="demo-cta" href={demoOnly?"https://github.com/Harsh8323/eventlens#collect-events":"/signup"}>
                  {demoOnly?"View setup guide":"Create account"}
                </a>
              ) : (
                <button className="primary" onClick={() => open("Projects")}>
                  Choose or create project
                </button>
              )}
            </div>
          ) : section === "SDK setup" ? (
            <div className="box setup">
              <h2>Install the JavaScript SDK</h2>
              <p>
                Add this snippet to your website before the closing head tag.
                Events will appear in {active?.name}.
              </p>
              <pre>{snippet}</pre>
              <button
                onClick={async () => {
                  await navigator.clipboard.writeText(snippet);
                  copy(true);
                  setTimeout(() => copy(false), 2000);
                }}
              >
                {copied ? <Check /> : <Copy />}
                {copied ? "Copied" : "Copy snippet"}
              </button>
              <h2>Track custom events</h2>
              <pre>
                {
                  'analytics.track("resume_uploaded");\nanalytics.track("template_selected", { template: "minimal" });\nanalytics.track("portfolio_exported");'
                }
              </pre>
              <p>
                Use string, number or boolean properties. A new session starts
                after 30 minutes of inactivity.
              </p>
            </div>
          ) : !data || !c || !p ? (
            <>
              {!report.isError && !projects.isError && (
                <div className="box">Loading analytics…</div>
              )}
            </>
          ) : (
            <>
              {section === "Overview" && (
                <>
                  <div className="stats">
                    {metrics.map(([title, key, Icon], i) => {
                      const delta = p[key]
                        ? (100 * (c[key] - p[key])) / p[key]
                        : null;
                      return (
                        <div className={"box stat color" + i} key={key}>
                          <div className="row">
                            <span className="tile">
                              <Icon />
                            </span>
                            {title}
                          </div>
                          <div className="stat-value">
                            <b>
                              {key === "conversion"
                                ? pct(c[key])
                                : pretty(c[key])}
                            </b>
                            {(key === "visitors" || key === "events") &&
                              c.series.length > 1 && (
                                <Trend values={c.series.map((d) => d[key])} />
                              )}
                            {key === "conversion" && (
                              <div className="tiny-funnel" aria-hidden="true">
                                {c.funnel.map((count, j) => (
                                  <i
                                    key={j}
                                    style={{
                                      height:
                                        (c.funnel[0]
                                          ? (100 * count) / c.funnel[0]
                                          : 0) + "%",
                                    }}
                                  />
                                ))}
                              </div>
                            )}
                          </div>
                          <div className="sub">
                            <span
                              className={
                                delta !== null && delta < 0 ? "bad" : "good"
                              }
                            >
                              {delta === null ? (
                                "—"
                              ) : (
                                <>
                                  {delta < 0 ? (
                                    <ArrowDownRight />
                                  ) : (
                                    <ArrowUpRight />
                                  )}
                                  {pct(Math.abs(delta))}
                                </>
                              )}
                            </span>{" "}
                            vs previous period
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="charts">
                    <div className="box chart">
                      <div className="row">
                        <h2>Activity overview</h2>
                        <span className="spacer" />
                        <select
                          aria-label="Activity metric"
                          value={metric}
                          onChange={(e) =>
                            setMetric(e.target.value as typeof metric)
                          }
                        >
                          <option value="visitors">Unique visitors</option>
                          <option value="events">Total events</option>
                        </select>
                      </div>
                      <div className="legend">
                        <i />
                        Current period
                        <i />
                        Previous period
                      </div>
                      <ResponsiveContainer width="100%" height={235}>
                        <AreaChart
                          data={series}
                          margin={{ top: 10, right: 15, left: -12, bottom: 0 }}
                        >
                          <defs>
                            <linearGradient
                              id="fill"
                              x1="0"
                              y1="0"
                              x2="0"
                              y2="1"
                            >
                              <stop
                                offset="0%"
                                stopColor="#acfb8c"
                                stopOpacity=".24"
                              />
                              <stop
                                offset="100%"
                                stopColor="#acfb8c"
                                stopOpacity=".015"
                              />
                            </linearGradient>
                          </defs>
                          <CartesianGrid
                            vertical={false}
                            strokeDasharray="4 4"
                            stroke="#3b3b3b"
                          />
                          <XAxis
                            dataKey="date"
                            tickFormatter={date}
                            tickMargin={10}
                            minTickGap={26}
                          />
                          <YAxis allowDecimals={false} width={54} />
                          <Tooltip
                            contentStyle={{
                              background: "#171717",
                              border: "1px solid #454545",
                              borderRadius: 12,
                            }}
                            labelFormatter={(v) => date(String(v))}
                          />
                          <Area
                            name="Previous period"
                            dataKey="previous"
                            type="monotone"
                            stroke="#849afa"
                            strokeWidth={2}
                            strokeDasharray="5 5"
                            fill="none"
                            dot={series?.length === 1}
                          />
                          <Area
                            name="Current period"
                            dataKey="current"
                            type="monotone"
                            stroke="#acfb8c"
                            strokeWidth={2.6}
                            fill="url(#fill)"
                            dot={series?.length === 1}
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="box top">
                      <div className="row">
                        <h2>Top events</h2>
                        <span className="spacer" />
                        <button className="link" onClick={() => go("Events")}>
                          View all <ChevronRight />
                        </button>
                      </div>
                      {!c.top.length && <p>No matching events</p>}
                      {c.top.slice(0, 5).map(({ _id, count }, i) => {
                        const Icon = [
                          Eye,
                          Upload,
                          Layers,
                          Download,
                          MousePointer2,
                        ][i];
                        return (
                          <div className={"event color" + i} key={_id}>
                            <span className="tile">
                              <Icon />
                            </span>
                            <div>
                              <div className="row">
                                <strong>{_id}</strong>
                                <span className="spacer" />
                                {pretty(count)}
                              </div>
                              <div className="track">
                                <div
                                  style={{
                                    width: (100 * count) / c.top[0].count + "%",
                                  }}
                                />
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
              {(section === "Overview" || section === "Funnels") && (
                <div className="box funnel">
                  <div className="row">
                    <h2>Conversion funnel</h2>
                    <span className="spacer" />
                    {section === "Overview" ? (
                      <button className="link" onClick={() => go("Funnels")}>
                        View funnel <ChevronRight />
                      </button>
                    ) : (
                      builder
                    )}
                  </div>
                  {data.steps.map((name, i) => {
                    const n = c.funnel[i],
                      prev = c.funnel[i - 1],
                      rate = c.funnel[0] ? (100 * n) / c.funnel[0] : 0;
                    return (
                      <div className="stage" key={i}>
                        <strong>
                          <small>{i + 1}</small>
                          {name}
                        </strong>
                        <div className="track">
                          <div
                            style={{
                              width: rate + "%",
                              opacity: 1 - i * 0.085,
                            }}
                          />
                        </div>
                        <b>{pretty(n)}</b>
                        <span>{pct(rate)}</span>
                        {section === "Funnels" && (
                          <small>
                            {prev ? pct(100 - (100 * n) / prev) + " lost" : "—"}
                          </small>
                        )}
                      </div>
                    );
                  })}
                  {section === "Funnels" && (
                    <p>
                      Visitors must complete each step in order within the
                      selected dates. Loss is relative to the preceding step.
                    </p>
                  )}
                </div>
              )}
              {section === "Events" && (
                <>
                  <div className="box totals">
                    <h2>Event totals</h2>
                    {c.top.map((t) => (
                      <p className="row" key={t._id}>
                        {t._id}
                        <span className="spacer" />
                        {pretty(t.count)}
                      </p>
                    ))}
                    {!c.top.length && <p>No matching events</p>}
                  </div>
                  <div className="box table">
                    <h2>Latest events</h2>
                    <table>
                      <thead>
                        <tr>
                          {[
                            "Event",
                            "Time (UTC)",
                            "Visitor",
                            "Session",
                            "Properties",
                          ].map((k) => (
                            <th key={k}>{k}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {data.recent.map((r) => (
                          <tr key={r._id}>
                            <td>{r.name}</td>
                            <td>{r.at.slice(0, 19).replace("T", " ")}</td>
                            <td>{r.visitor}</td>
                            <td>{r.session}</td>
                            <td>{JSON.stringify(r.properties)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </>
          )}
        </article>
      </main>
      {modal === "Project access"
        ? active?.role === "owner" && (
            <Access
              project={active}
              close={() => show("")}
              refresh={projects.refetch}
            />
          )
        : modal && (
            <div
              className="back"
              onMouseDown={(e) => {
                if (e.target === e.currentTarget) show("");
              }}
            >
              <form
                className="box modal"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  const val = (key: string) => String(f.get(key)).trim();
                  try {
                    if (modal === "Projects") {
                      const created = await api("projects", {
                        name: val("name"),
                      });
                      await projects.refetch();
                      change(created._id);
                    }
                    if (modal === "Date range") {
                      const start = val("start"),
                        end = val("end");
                      if (
                        start > end ||
                        Date.parse(end) - Date.parse(start) > 365 * 86400000
                      )
                        return warn("Choose 1 to 366 days.");
                      setRange({
                        start,
                        end,
                        label: date(start) + " – " + date(end),
                      });
                    }
                    if (modal === "Filter events")
                      apply({ key: val("key"), value: val("value") });
                    if (modal === "Edit funnel") {
                      await api("projects/" + project, { steps }, "PUT");
                      await Promise.all([report.refetch(), projects.refetch()]);
                    }
                    show("");
                  } catch {
                    warn("Could not save. Check your inputs and try again.");
                  }
                }}
              >
                <div className="row">
                  <h2>{modal}</h2>
                  <span className="spacer" />
                  <button
                    className="plain"
                    type="button"
                    onClick={() => show("")}
                  >
                    <X />
                  </button>
                </div>
                {modal === "Projects" && (
                  <>
                    {projects.data?.map((pr) => (
                      <button
                        type="button"
                        key={pr._id}
                        onClick={() => change(pr._id)}
                      >
                        {pr.name} <small>{pr.role}</small>
                        {pr._id === project && <Check />}
                      </button>
                    ))}
                    <input
                      name="name"
                      required
                      maxLength={80}
                      placeholder="New project name"
                    />
                  </>
                )}
                {modal === "Date range" && (
                  <>
                    {[7, 14, 30, 90].map((n) => (
                      <button
                        type="button"
                        key={n}
                        onClick={() => {
                          setRange({
                            start: ago(n - 1),
                            end: ago(0),
                            label: "Last " + n + " days",
                          });
                          show("");
                        }}
                      >
                        Last {n} days
                      </button>
                    ))}
                    <label>
                      From (UTC)
                      <input
                        type="date"
                        name="start"
                        required
                        defaultValue={range.start}
                      />
                    </label>
                    <label>
                      Through (UTC)
                      <input
                        type="date"
                        name="end"
                        required
                        defaultValue={range.end}
                      />
                    </label>
                  </>
                )}
                {modal === "Filter events" && (
                  <>
                    <input
                      name="key"
                      required
                      pattern="[A-Za-z0-9_\-]{1,60}"
                      placeholder="Property, e.g. device"
                      defaultValue={filter.key}
                    />
                    <input
                      name="value"
                      placeholder="Exact value, e.g. Mobile"
                      defaultValue={filter.value}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        apply({ key: "", value: "" });
                        show("");
                      }}
                    >
                      Clear filter
                    </button>
                  </>
                )}
                {modal === "Edit funnel" && (
                  <>
                    <datalist id="names">
                      {data?.names.map((n) => (
                        <option key={n}>{n}</option>
                      ))}
                    </datalist>
                    {steps.map((s, i) => (
                      <div key={i} className="row">
                        {i + 1}
                        <input
                          list="names"
                          required
                          maxLength={80}
                          value={s}
                          onChange={(e) =>
                            edit(
                              steps.map((v, j) =>
                                i === j ? e.target.value : v,
                              ),
                            )
                          }
                        />
                        {steps.length > 2 && (
                          <button
                            type="button"
                            onClick={() =>
                              edit(steps.filter((_, j) => i !== j))
                            }
                          >
                            <Trash2 />
                          </button>
                        )}
                      </div>
                    ))}
                    {steps.length < 8 && (
                      <button
                        type="button"
                        onClick={() => edit([...steps, ""])}
                      >
                        <Plus />
                        Add step
                      </button>
                    )}
                  </>
                )}
                {error && <small>{error}</small>}
                <button className="primary">
                  {modal === "Projects"
                    ? "Create project"
                    : modal === "Edit funnel"
                      ? "Save funnel"
                      : "Apply"}
                </button>
              </form>
            </div>
          )}
    </div>
  );
}
