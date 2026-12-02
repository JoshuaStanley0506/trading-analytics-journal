"use client";

import { useActionState, useState } from "react";
import { authenticate } from "@/app/login/actions";

export function AuthForm() {
  const [message, action, pending] = useActionState(authenticate, "");
  const [register, setRegister] = useState(false);
  return <>
    <h1>{register ? "Create an account" : "Sign in to your journal"}</h1>
    <form action={action} className="form-stack">
      <label>Email<input name="email" type="email" autoComplete="email" required placeholder="you@example.com" /></label>
      <label>Password<input name="password" type="password" autoComplete={register ? "new-password" : "current-password"} minLength={8} maxLength={72} required /></label>
      <button className="button primary" name="mode" value={register ? "register" : "login"} disabled={pending}>
        {pending ? "Please wait…" : register ? "Create account" : "Sign in"}
      </button>
      <button className="button secondary" name="mode" value="google" formNoValidate disabled={pending}>Continue with Google</button>
    </form>
    <p role="status" className="muted">{message}</p>
    <button type="button" className="text-button" disabled={pending} onClick={() => setRegister(!register)}>
      {register ? "Already have an account? Sign in" : "Need an account? Create one"}
    </button>
  </>;
}
