"use client";
import { AuthArt } from "./graphics";
import { useState, useEffect, type ReactNode } from "react";
import { ArrowRight, LogOut, UserPlus, X, Trash2 } from "lucide-react";

type Role = "viewer" | "editor";
export type Project = {
  _id: string;
  name: string;
  steps: string[];
  role: Role | "owner";
  members?: { username: string; role: Role }[];
};

let currentUser = "";
export async function api(path: string, body?: unknown, method = "POST") {
  const headers: Record<string, string> = {};
  if (currentUser) headers["X-Account"] = currentUser;
  if (body) {
    headers["X-EventLens"] = "dashboard";
    headers["Content-Type"] = "application/json";
  }
  const response = await fetch("/api/" + path, {
    headers,
    method: body ? method : "GET",
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  if (response.status === 401 && currentUser) location.reload();
  if (!response.ok) {
    const message = await response.text();
    throw Error(message.length < 160 ? message : "Request failed. Try again.");
  }
  return response.headers.get("content-type")?.includes("json")
    ? response.json()
    : null;
}
function switchAccount() {
  localStorage.setItem("eventlens-account", String(Date.now()));
  location.replace("/dashboard");
}

type Session = {
  username: string | null;
  email?: string | null;
  verified?: boolean;
  localMail?: boolean;
  demoOnly?: boolean;
};

export function Account({
  children,
  signup = false,
}: {
  signup?: boolean;
  children: (user: string) => ReactNode;
}) {
  const [session, setSession] = useState<Session>(),
    [mode, setMode] = useState<"login" | "register" | "forgot" | "reset">(
      signup ? "register" : "login",
    ),
    [email, setEmail] = useState(""),
    [notice, setNotice] = useState(""),
    [error, warn] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    const sync = (e: StorageEvent) => {
      if (e.key === "eventlens-account") location.reload();
    };
    window.addEventListener("storage", sync);
    api("auth/session")
      .then((data: Session) => {
        currentUser = data.username ?? "";
        setSession(data);
        if (data.email) setEmail(data.email);
      })
      .catch(() => warn("Could not reach EventLens."));
    return () => window.removeEventListener("storage", sync);
  }, []);
  if (session?.username && session.verified) return children(session.username);
  const switchMode = (next: typeof mode) => {
    setMode(next);
    warn("");
    setNotice("");
  };
  const titles = {
    login: [
      "Welcome back",
      "Sign in to view your projects and funnels.",
      "Sign in",
    ],
    register: [
      "Create your account",
      "Create private projects and share analytics with your team.",
      "Create account",
    ],
    forgot: [
      "Reset your password",
      "Enter your verified email to receive a 16-character recovery code.",
      "Send reset code",
    ],
    reset: [
      "Enter reset code",
      "Use the 16-character code from your email and choose a new password.",
      "Update password",
    ],
  } as const;
  return (
    <div className="auth">
      <AuthArt />
      <div className="box authcard">
        <div className="row authhead">
          <a className="brand" href="/">
            <i className="logo" />
            EventLens
          </a>
          {session?.username && (
            <button
              className="link"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await api("auth/logout", {});
                  switchAccount();
                } catch {
                  warn("Could not sign out.");
                  setBusy(false);
                }
              }}
            >
              Sign out
            </button>
          )}
        </div>
        {session === undefined ? (
          <>
            {error || "Checking session…"}
            {error && <button onClick={() => location.reload()}>Retry</button>}
          </>
        ) : session.demoOnly ? (
          <>
            <h1>Explore EventLens</h1>
            <p>This deployment is in demo mode. Try the analytics dashboard with sample events, funnels and filters. Private accounts are unavailable here.</p>
            <a className="demo-cta" href="/demo">Explore demo <ArrowRight/></a>
          </>
        ) : session.username ? (
          <>
            <h1>Verify your email</h1>
            <p>
              Signed in as <strong>{session.username}</strong>. Enter the
              16-character verification code to unlock your projects.
            </p>
            {session.localMail && (
              <div className="notice">
                Local mailbox active: run <code>npm run inbox</code> to read
                verification codes.
              </div>
            )}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (busy) return;
                const form = new FormData(e.currentTarget);
                setBusy(true);
                warn("");
                setNotice("");
                try {
                  await api("auth/verify", { code: form.get("code") });
                  switchAccount();
                } catch (err) {
                  warn((err as Error).message);
                  setBusy(false);
                }
              }}
            >
              <label>
                Verification code
                <input
                  name="code"
                  required
                  minLength={16}
                  maxLength={16}
                  pattern="[A-Za-z0-9]{16}"
                  placeholder="16-character code"
                />
              </label>
              {error && <div role="alert">{error}</div>}
              {notice && <div className="notice">{notice}</div>}
              <button disabled={busy} className="primary">
                {busy ? "Please wait…" : "Verify email"}
                <ArrowRight />
              </button>
            </form>
            <form
              className="authdivider"
              onSubmit={async (e) => {
                e.preventDefault();
                if (busy) return;
                setBusy(true);
                warn("");
                setNotice("");
                try {
                  await api("auth/resend", { email });
                  setNotice("Verification code sent to " + email + ".");
                } catch (err) {
                  warn((err as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              <label>
                Email address
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  maxLength={254}
                  placeholder="you@example.com"
                />
              </label>
              <button disabled={busy}>Resend verification code</button>
            </form>
          </>
        ) : (
          <>
            <h1>{titles[mode][0]}</h1>
            <p>{titles[mode][1]}</p>
            {notice && <div className="notice">{notice}</div>}
            <form
              key={mode}
              onSubmit={async (e) => {
                e.preventDefault();
                if (busy) return;
                const form = new FormData(e.currentTarget);
                setBusy(true);
                warn("");
                setNotice("");
                try {
                  if (mode === "forgot") {
                    await api("auth/forgot", { email });
                    setNotice(
                      "If a verified account matches that email, a reset code was sent." +
                        (session.localMail
                          ? " Run npm run inbox to read it."
                          : ""),
                    );
                    setMode("reset");
                    setBusy(false);
                    return;
                  }
                  if (mode === "reset") {
                    await api("auth/reset", {
                      email,
                      code: form.get("code"),
                      password: form.get("password"),
                    });
                    setNotice(
                      "Password updated. Sign in with your new password.",
                    );
                    setMode("login");
                    setBusy(false);
                    return;
                  }
                  const values =
                    mode === "register"
                      ? {
                          username: form.get("username"),
                          email,
                          password: form.get("password"),
                        }
                      : {
                          username: form.get("username"),
                          password: form.get("password"),
                        };
                  await api(
                    mode === "register" ? "auth/register" : "auth/login",
                    values,
                  );
                  switchAccount();
                } catch (err) {
                  warn((err as Error).message);
                  setBusy(false);
                }
              }}
            >
              {(mode === "login" || mode === "register") && (
                <>
                  <label>
                    Username
                    <input
                      autoComplete="username"
                      name="username"
                      required
                      minLength={3}
                      maxLength={32}
                      pattern="[A-Za-z0-9_\-]{3,32}"
                      placeholder="Your username"
                    />
                  </label>
                  {mode === "register" && (
                    <small>Use letters, numbers, underscores or hyphens.</small>
                  )}
                </>
              )}
              {(mode === "register" ||
                mode === "forgot" ||
                mode === "reset") && (
                <label>
                  Email
                  <input
                    autoComplete="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    maxLength={254}
                    placeholder="you@example.com"
                  />
                </label>
              )}
              {mode === "reset" && (
                <label>
                  Reset code
                  <input
                    name="code"
                    required
                    minLength={16}
                    maxLength={16}
                    pattern="[A-Za-z0-9]{16}"
                    placeholder="16-character code"
                  />
                </label>
              )}
              {(mode === "login" ||
                mode === "register" ||
                mode === "reset") && (
                <label>
                  {mode === "reset" ? "New password" : "Password"}
                  <input
                    autoComplete={
                      mode === "login" ? "current-password" : "new-password"
                    }
                    type="password"
                    required
                    name="password"
                    minLength={12}
                    maxLength={128}
                    placeholder={
                      mode === "login"
                        ? "Your password"
                        : "At least 12 characters"
                    }
                  />
                </label>
              )}
              {error && <div role="alert">{error}</div>}
              <button disabled={busy} className="primary">
                {busy ? "Please wait…" : titles[mode][2]}
                <ArrowRight />
              </button>
            </form>
            <div className="row authswitch">
              {mode === "login" && (
                <>
                  <button className="link" onClick={() => switchMode("forgot")}>
                    Forgot password?
                  </button>
                  <span>·</span>
                  <button
                    className="link"
                    onClick={() => switchMode("register")}
                  >
                    Create account
                  </button>
                </>
              )}
              {mode === "register" && (
                <>
                  Already have an account?
                  <button className="link" onClick={() => switchMode("login")}>
                    Sign in
                  </button>
                </>
              )}
              {mode === "forgot" && (
                <>
                  <button className="link" onClick={() => switchMode("reset")}>
                    Have a reset code?
                  </button>
                  <span>·</span>
                  <button className="link" onClick={() => switchMode("login")}>
                    Back to sign in
                  </button>
                </>
              )}
              {mode === "reset" && (
                <>
                  <button className="link" onClick={() => switchMode("forgot")}>
                    Request new code
                  </button>
                  <span>·</span>
                  <button className="link" onClick={() => switchMode("login")}>
                    Back to sign in
                  </button>
                </>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export function Profile({ user, role }: { user: string; role: string }) {
  const [error, warn] = useState(false);
  return (
    <div className="foot">
      <span>{user.slice(0, 2).toUpperCase()}</span>
      <div>
        <strong title={user}>{user}</strong>
        <small>{role}</small>
      </div>
      <button
        title="Sign out"
        aria-label="Sign out"
        className="plain"
        onClick={async () => {
          try {
            await api("auth/logout", {});
            switchAccount();
          } catch {
            warn(true);
          }
        }}
      >
        {error ? "Retry" : <LogOut />}
      </button>
    </div>
  );
}

export function Access({
  project,
  close,
  refresh,
}: {
  project: Project;
  close: () => void;
  refresh: () => Promise<unknown>;
}) {
  const [error, warn] = useState(""),
    [busy, setBusy] = useState(false),
    [name, setName] = useState("");
  async function update(username: string, role: string) {
    setBusy(true);
    warn("");
    try {
      await api(
        "projects/" + project._id + "/members",
        { username, role },
        "PUT",
      );
      await refresh();
      setName("");
    } catch (err) {
      warn((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="back">
      <div
        className="box modal access"
        role="dialog"
        aria-label="Project access"
      >
        <div className="row">
          <h2>Project access</h2>
          <span className="spacer" />
          <button className="plain" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        <strong>{project.name}</strong>
        <p>
          Viewers can read reports and events. Editors can also change the
          funnel. Only you can manage access.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            update(name, String(form.get("role")));
          }}
        >
          <label>
            Registered username
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              maxLength={32}
              placeholder="Team member’s username"
            />
          </label>
          <div className="row">
            <select aria-label="New member role" name="role">
              <option value="viewer">Viewer</option>
              <option value="editor">Editor</option>
            </select>
            <button className="primary" disabled={busy}>
              <UserPlus />
              Grant access
            </button>
          </div>
        </form>
        {error && <div role="alert">{error}</div>}
        <strong>Members ({project.members?.length ?? 0})</strong>
        {project.members?.map((m) => (
          <div className="row" key={m.username}>
            <span>{m.username}</span>
            <select
              disabled={busy}
              aria-label={"Role for " + m.username}
              value={m.role}
              onChange={(e) => update(m.username, e.target.value)}
            >
              <option value="viewer">Viewer</option>
              <option value="editor">Editor</option>
            </select>
            <button
              disabled={busy}
              aria-label={"Remove " + m.username}
              title="Remove access"
              onClick={() => update(m.username, "remove")}
            >
              <Trash2 />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
