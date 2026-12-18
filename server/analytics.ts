import type { Collection, Filter } from "mongodb";

export type Hit = {
  project: string;
  visitor: string;
  session: string;
  name: string;
  at: Date;
  properties: Record<string, string | number | boolean>;
};
export const day = 86400000;
export const iso = (date: number) => new Date(date).toISOString().slice(0, 10);

export function reached(events: string[], steps: string[]) {
  let index = 0;
  for (const name of events) {
    if (name === steps[index]) index++;
    if (index === steps.length) break;
  }
  return index;
}

export async function summarize(
  events: Collection<Hit>,
  filter: Filter<Hit>,
  start: number,
  end: number,
  steps: string[],
) {
  const match = {
    $match: { ...filter, at: { $gte: new Date(start), $lt: new Date(end) } },
  };
  const [daily, top, sessions, paths] = await Promise.all([
    events
      .aggregate([
        match,
        {
          $group: {
            _id: {
              date: { $dateToString: { format: "%Y-%m-%d", date: "$at" } },
              visitor: "$visitor",
            },
            count: { $sum: 1 },
          },
        },
        {
          $group: {
            _id: "$_id.date",
            visitors: { $sum: 1 },
            events: { $sum: "$count" },
          },
        },
      ])
      .toArray(),
    events
      .aggregate([
        match,
        { $group: { _id: "$name", count: { $sum: 1 } } },
        { $sort: { count: -1, _id: 1 } },
      ])
      .toArray(),
    events
      .aggregate([
        match,
        { $group: { _id: { visitor: "$visitor", session: "$session" } } },
        { $count: "count" },
      ])
      .toArray(),
    events
      .aggregate([
        match,
        { $sort: { at: 1, _id: 1 } },
        { $group: { _id: "$visitor", names: { $push: "$name" } } },
      ])
      .toArray(),
  ]);
  const funnel = steps.map(() => 0);
  for (const path of paths) {
    const length = reached(path.names, steps);
    for (let i = 0; i < length; i++) funnel[i]++;
  }
  const series = Array.from({ length: (end - start) / day }, (_, i) => {
    const date = iso(start + i * day);
    const row = daily.find((r) => r._id === date);
    return { date, visitors: row?.visitors ?? 0, events: row?.events ?? 0 };
  });
  return {
    series,
    top,
    funnel,
    visitors: paths.length,
    events: top.reduce((sum, r) => sum + r.count, 0),
    sessions: sessions[0]?.count ?? 0,
    conversion: funnel[0] ? (100 * funnel[funnel.length - 1]) / funnel[0] : 0,
  };
}
