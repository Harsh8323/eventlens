import { sample, steps } from "../server/demo";
import { day, iso, reached, type Hit } from "../server/analytics";

// Only generated events enter this read-only preview. No project API calls.
let cache: { date: string; events: Hit[] } | undefined;
export function sampleReport(query: URLSearchParams) {
  const today = iso(Date.now());
  if (cache?.date !== today)
    cache = { date: today, events: sample().sort((a, b) => +a.at - +b.at) };
  const key = query.get("key"),
    value = query.get("value");
  const hits = key
    ? cache.events.filter(
        (hit) =>
          Object.hasOwn(hit.properties, key) &&
          String(hit.properties[key]) === value,
      )
    : cache.events;
  const start = Date.parse(query.get("start")!),
    end = Date.parse(query.get("end")!) + day;
  const select = (a: number, b: number) =>
    hits.filter((hit) => +hit.at >= a && +hit.at < b);
  function summary(rows: Hit[], from: number) {
    const paths = new Map<string, string[]>(),
      sessions = new Set<string>(),
      totals = new Map<string, number>();
    const days = Array.from({ length: (end - start) / day }, (_, i) => ({
      date: iso(from + i * day),
      events: 0,
      people: new Set<string>(),
    }));
    for (const hit of rows) {
      const bucket = days[Math.floor((+hit.at - from) / day)];
      bucket.events++;
      bucket.people.add(hit.visitor);
      sessions.add(hit.session);
      totals.set(hit.name, (totals.get(hit.name) ?? 0) + 1);
      if (!paths.has(hit.visitor)) paths.set(hit.visitor, []);
      paths.get(hit.visitor)!.push(hit.name);
    }
    const funnel = steps.map(() => 0);
    for (const names of paths.values()) {
      const n = reached(names, steps);
      for (let i = 0; i < n; i++) funnel[i]++;
    }
    return {
      events: rows.length,
      visitors: paths.size,
      sessions: sessions.size,
      funnel,
      conversion: funnel[0] ? (100 * funnel[funnel.length - 1]) / funnel[0] : 0,
      series: days.map(({ date, events, people }) => ({
        date,
        events,
        visitors: people.size,
      })),
      top: Array.from(totals, ([_id, count]) => ({ _id, count })).sort(
        (a, b) => b.count - a.count || a._id.localeCompare(b._id),
      ),
    };
  }
  const current = select(start, end),
    prevStart = start - (end - start);
  return {
    steps,
    current: summary(current, start),
    previous: summary(select(prevStart, start), prevStart),
    names: Array.from(new Set(cache.events.map((e) => e.name))),
    recent: current
      .slice(-100)
      .reverse()
      .map((e, i) => ({ ...e, _id: String(i), at: e.at.toISOString() })),
  };
}
