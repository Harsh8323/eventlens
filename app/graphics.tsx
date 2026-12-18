import { MousePointer2, Sparkle } from "lucide-react";

export function Thread() {
  return (
    <svg
      className="thread"
      viewBox="0 0 1440 900"
      preserveAspectRatio="none"
      fill="none"
      aria-hidden="true"
    >
      <path d="M-60 670 C-10 575 22 550 43 501 S64 449 92 421 S92 387 149 361 S202 338 246 293 S318 266 354 243 S406 225 441 213 S503 200 547 185 S620 192 674 170 S735 162 789 176 S861 182 897 196 S930 220 975 208 S1027 237 1073 213 S1139 234 1185 227 S1258 263 1295 267 S1349 299 1378 303 S1428 370 1503 352" />
      <path d="M-46 593 C20 646 9 715 82 739 S168 809 244 766 S357 694 344 654 S294 608 259 638 S204 643 192 684 S145 711 137 761 S102 843 122 950" />
    </svg>
  );
}

const dots = [
  "0001010",
  "0100011",
  "1010102",
  "0212011",
  "1021120",
  "1121012",
  "1212101",
].join("");
export function MetricsArt() {
  return (
    <div className="metrics-art" aria-hidden="true">
      <div className="sample-card dots-card">
        <div>
          Activity <strong>89%</strong>
        </div>
        <div className="dots">
          {dots.split("").map((n, i) => (
            <i key={i} data-color={n}>
              {n === "2" ? "+" : ""}
            </i>
          ))}
        </div>
      </div>
      <div className="sample-card spark-card">
        <span className="cursor">
          <MousePointer2 />
        </span>
        <svg viewBox="0 0 160 80" fill="none">
          <path
            d="M2 64C16 32 35 69 50 47S65 0 81 19S89 59 109 52S133 55 156 30"
            stroke="currentColor"
            strokeWidth="1.6"
          />
          {[
            [16, 51],
            [50, 47],
            [73, 14],
            [109, 52],
            [156, 30],
          ].map(([x, y]) => (
            <path
              key={x}
              transform={`translate(${x} ${y})`}
              d="M0 -6Q1 -1 6 0Q1 1 0 6Q-1 1 -6 0Q-1 -1 0 -6"
              fill="currentColor"
            />
          ))}
        </svg>
        <strong>Total events</strong>
        <small>12,480 tracked</small>
      </div>
      <div className="sample-card bars-card">
        <div>
          Conversion <Sparkle />
        </div>
        <div className="mini-bars">
          {[75, 35].map((n, i) => (
            <div key={n}>
              <small>{i ? "Paid" : "Trial"}</small>
              {n}%
              <span>
                <i style={{ height: n + "%" }} />
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AuthArt() {
  return (
    <div className="auth-art grid-blue" aria-hidden="true">
      <Thread />
      <MetricsArt />
      <div>
        Every <span>click</span>
        <br />
        tells a{" "}
        <b data-ink="story." className="ink">
          story.
        </b>
      </div>
    </div>
  );
}
