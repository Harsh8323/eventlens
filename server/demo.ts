import { day, iso, type Hit } from "./analytics";
export const steps = [
  "page_view",
  "resume_uploaded",
  "template_selected",
  "portfolio_exported",
];
export function sample() {
  const hits: Hit[] = [];
  let seed = 42;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const today = Date.parse(iso(Date.now()));
  for (let i = 0; i < 60; i++) {
    const size = Math.floor(
      175 + i * 3 + random() * 130 + 55 * Math.sin(i * 1.35),
    );
    for (let j = 0; j < size; j++) {
      const visitor = "anon_" + (j % 7 === 0 ? j : i + "_" + j);
      const session = "s_" + i + "_" + j;
      const properties = {
        device: random() < 0.65 ? "Desktop" : "Mobile",
        source: ["Google", "Direct", "LinkedIn", "Twitter"][j % 4],
      };
      let time =
        today -
        (59 - i) * day +
        Math.floor(
          random() *
            (i === 59 ? Math.max(0, Date.now() - today - 60000) : 86000000),
        );
      function add(name: string, extra = {}) {
        hits.push({
          project: "demo",
          visitor,
          session,
          name,
          at: new Date(time),
          properties: { ...properties, ...extra },
        });
        time += 5000;
      }
      add(steps[0]);
      if (random() < 0.33) add("cta_clicked");
      if (random() < 0.72) {
        add(steps[1]);
        if (random() < 0.74) {
          add(steps[2], { template: j % 2 ? "Minimal" : "Classic" });
          if (random() < 0.63 + i * 0.001) add(steps[3]);
        }
      }
      if (random() < 0.15) add("signup_completed");
    }
  }
  return hits;
}
