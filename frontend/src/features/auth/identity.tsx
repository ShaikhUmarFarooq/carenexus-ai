"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, CircleCheck, Clock3, Eye, EyeOff, HeartPulse, LoaderCircle, LogOut, Stethoscope } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { submit, useSession, type Account } from "./session";

type Mode = "register" | "login" | "account" | "patient" | "doctor";

export function Identity({ mode }: { mode: Mode }) {
  const session = useSession();
  if (session.isPending) return <p role="status">Checking your session…</p>;
  if (session.isError) return <div><h1>Connection interrupted</h1>
    <p role="alert">We couldn’t check your session. Check your connection and try again.</p>
    <Button onClick={() => session.refetch()} disabled={session.isFetching}>Try again</Button></div>;
  if (session.data) return <SignedIn account={session.data} />;
  if (mode === "register") return <div>
    <div className="kicker">Get started</div><h1>Join CareNexus AI</h1>
    <p>Which account would you like to create?</p>
    <Link className="choice" href="/register/patient"><HeartPulse />Patient<ArrowRight /></Link>
    <Link className="choice" href="/register/doctor"><Stethoscope />Doctor<ArrowRight /></Link>
    <p className="alternate">Already registered? <Link href="/login">Log in</Link></p>
  </div>;
  return <Credentials key={mode} mode={mode} />;
}

function SignedIn({ account }: { account: Account }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const client = useQueryClient();
  const review = useQuery({
    queryKey:["review",account.email], enabled:account.role==="doctor" && !account.verified,
    gcTime:0, retry:false,
    queryFn:async () => {
      const result=await fetch("/api/v1/portal/doctor",{cache:"no-store"});
      if(!result.ok) throw Error();
      return (await result.json()).profile.review as string;
    },
  });
  async function logout() {
    setBusy(true);
    try {
      const result = await submit("logout", {});
      if (!result.ok && result.status !== 401) throw new Error();
      client.clear();
      window.location.replace("/account");
    } catch {
      setBusy(false);
      setError(true);
    }
  }
  return <div>
    <div className="kicker"><CircleCheck /> Signed in</div>
    <h1>Your account</h1>
    <dl>{[["Name", account.name], ["Email", account.email], ["Role", account.role]].map(([label,value]) =>
      <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    {account.role === "doctor" && !account.verified && review.data &&
      <div className="notice"><strong><Clock3 size={18} /> Verification {review.data}</strong>
        Open your dashboard for internal review details. This is not a medical license check.</div>}
    {error && <p role="alert">We couldn’t confirm logout. Check your connection and retry.</p>}
    <Button asChild className="pill mr-2 mb-2"><Link href={"/portal/"+account.role}>Dashboard <ArrowRight /></Link></Button>
    <Button variant="outline" className="pill mb-2" disabled={busy} onClick={logout}><LogOut />{busy ? "Logging out…" : "Log out"}</Button>
  </div>;
}

function Credentials({ mode }: { mode: Exclude<Mode, "register"> }) {
  const register = mode === "patient" || mode === "doctor";
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState(false);
  const [error, setError] = useState("");
  const [errors, setErrors] = useState<Record<string,string>>({});
  const client = useQueryClient();

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form)) as Record<string,string>;
    const invalid: Record<string,string> = {};
    if (register && !fields.name?.trim()) invalid.name = "Enter your full name.";
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(fields.email ?? "")) invalid.email = "Enter a valid email address.";
    if (!fields.password?.trim() || fields.password.length < 12) invalid.password = "Enter at least 12 characters.";
    setErrors(invalid);
    setError("");
    const first = Object.keys(invalid)[0];
    if (first) {
      form.querySelector<HTMLInputElement>("#" + first)?.focus();
      return;
    }
    setBusy(true);
    try {
      if (register && !created) {
        const result = await submit("register/" + mode, fields);
        if (!result.ok) {
          if (result.status === 429) return setError("Too many attempts. Wait five minutes before retrying.");
          if (result.status === 409) return setError("This email is registered. Log in or use a different email.");
          if (result.status === 422) return setError("Check the name and email. Use a standard email such as name@example.test.");
          if (result.status === 403) return setError("The security check expired. Please try again.");
          throw new Error();
        }
        setCreated(true);
      }
      const result = await submit("login", { email: fields.email!, password: fields.password! });
      if (result.status === 429) return setError("Too many attempts. Wait five minutes before retrying.");
      if (result.status === 401) return setError("Email or password incorrect. Check both and try again.");
      if (result.status === 403) return setError("The security check expired. Please try again.");
      if (!result.ok) throw new Error();
      await client.cancelQueries({ queryKey: ["session"] });
      const listing = new URLSearchParams(window.location.search).get("doctor");
      window.location.replace(listing && /^[a-f0-9-]{36}$/.test(listing) ? "/doctors/" + listing : "/account");
    } catch {
      setError(register && !created ? "We couldn’t confirm the result. Try logging in before registering again." :
        "We couldn’t confirm login. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return <div>
    <div className="kicker">{register ? mode + " registration" : "Account access"}</div>
    <h1>{register ? "Create your account" : "Welcome back"}</h1>
    <p>{register ? "This is a development preview. Use synthetic details only." :
      mode === "account" ? "You’re signed out. Log in to access your account." : "Log in to your CareNexus AI account."}</p>
    {register && <div className="role-switch">
      <Link aria-current={mode === "patient" ? "page" : undefined} href="/register/patient"><HeartPulse />Patient</Link>
      <Link aria-current={mode === "doctor" ? "page" : undefined} href="/register/doctor"><Stethoscope />Doctor</Link>
    </div>}
    {created && <p role="status">Account created. Continue with your login.</p>}
    <form onSubmit={send} noValidate>
      {[
        ...(register && !created ? [{ id: "name", label: "Full name", hint: "Your full name" }] : []),
        { id: "email", label: "Email address", hint: "name@example.test" },
        { id: "password", label: "Password", hint: register ? "At least 12 characters" : "Enter your password" },
      ].map(({ id, label, hint }) =>
        <div key={id}>
          <label htmlFor={id}>{label}</label>
          <div className="relative">
            <Input id={id} name={id} placeholder={hint} required disabled={busy}
              type={id === "email" ? "email" : id === "password" && !visible ? "password" : "text"}
              autoComplete={id === "password" ? (register && !created ? "new-password" : "current-password") : id}
              maxLength={id === "email" ? 254 : id === "name" ? 120 : 128}
              aria-invalid={!!errors[id]} aria-describedby={errors[id] ? id + "-error" : undefined}
              onChange={() => { setErrors(old => ({ ...old, [id]: "" })); setError(""); }} />
            {id === "password" && <button type="button" className="eye"
              onClick={() => setVisible(!visible)} aria-label={visible ? "Hide password" : "Show password"}>
              {visible ? <EyeOff size={19} /> : <Eye size={19} />}</button>}
          </div>
          {errors[id] && <span id={id+"-error"} role="alert">{errors[id]}</span>}
        </div>)}
      {mode === "doctor" && !created && <small>Doctor accounts start with verification pending.</small>}
      {error && <p role="alert">{error}</p>}
      <Button type="submit" className="pill w-full" disabled={busy}>
        {busy ? <><LoaderCircle className="animate-spin" />{register && !created ? "Creating account…" : "Logging in…"}</> :
          <>{register && !created ? "Create account" : "Log in"} <ArrowRight /></>}
      </Button>
    </form>
    <p className="alternate">{register ? <>Already registered? <Link href="/login">Log in</Link></> :
      <>New to CareNexus AI? <Link href="/register">Create an account</Link></>}</p>
  </div>;
}
