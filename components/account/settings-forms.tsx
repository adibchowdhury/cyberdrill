"use client";

import { Eye, EyeOff } from "lucide-react";
import { useActionState, useEffect, useId, useState, type ReactNode } from "react";
import { changeEmail, changePassword, updateProfile, type FormState } from "@/app/account/actions";
import { PROFILE_MAX, type Profile } from "@/lib/account/profile";

const START: FormState = { error: null, message: null };
// 16px text on phones, so they do not zoom in when a field is focused.
const field = "h-11 w-full min-w-0 rounded-lg border border-edge bg-background px-3.5 text-base text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent sm:text-sm";
const button = "btn inline-flex h-11 shrink-0 items-center justify-center rounded-lg px-4 text-sm font-semibold";

function Field({ label, children }: { label: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className="min-w-0 flex-1">
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">
        {label}
      </label>
      {children(id)}
    </div>
  );
}

function Result({ state }: { state: FormState }) {
  if (state.error)
    return (
      <p role="alert" className="mt-3 text-sm leading-6 text-danger-text">
        {state.error}
      </p>
    );
  return state.message ? (
    <p role="status" className="mt-3 text-sm leading-6 text-success-text">
      {state.message}
    </p>
  ) : null;
}

function Password({ label, name, isNew = false }: { label: string; name: string; isNew?: boolean }) {
  const [shown, setShown] = useState(false);
  const Icon = shown ? EyeOff : Eye;
  return (
    <Field label={label}>
      {(id) => (
        <div className="relative">
          <input
            id={id}
            name={name}
            type={shown ? "text" : "password"}
            autoComplete={isNew ? "new-password" : "current-password"}
            autoCapitalize="none"
            spellCheck={false}
            required
            minLength={isNew ? 8 : undefined}
            placeholder={isNew ? "At least 8 characters" : undefined}
            className={`${field} pr-12`}
          />
          <button type="button" onClick={() => setShown(!shown)} aria-label={`${shown ? "Hide" : "Show"} ${label.toLowerCase()}`} className="absolute inset-y-1 right-1 grid w-10 place-items-center rounded-md outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-accent">
            <Icon className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </Field>
  );
}

function ProfileField({ label, name, value, placeholder, autoComplete }: { label: string; name: keyof Profile; value: string; placeholder?: string; autoComplete?: string }) {
  // Kept in state, because a form action clears the fields.
  const [text, setText] = useState(value);
  return <Field label={label}>{(id) => <input id={id} name={name} value={text} onChange={(event) => setText(event.target.value)} maxLength={PROFILE_MAX} placeholder={placeholder} autoComplete={autoComplete} className={field} />}</Field>;
}

export function NameForm({ name }: { name: string }) {
  const [state, action, pending] = useActionState(updateProfile, START);
  return (
    <form action={action}>
      <div className="flex items-end gap-3">
        <ProfileField label="Name" name="name" value={name} autoComplete="name" />
        <button type="submit" disabled={pending} className={`${button} btn-primary`}>
          {pending ? "Saving…" : "Save"}
        </button>
      </div>
      <Result state={state} />
    </form>
  );
}

export function ProfileForm({ profile, onDone }: { profile: Profile; onDone: () => void }) {
  const [state, action, pending] = useActionState(updateProfile, START);
  useEffect(() => {
    if (state.message) onDone();
  }, [state, onDone]);
  return (
    <form action={action}>
      <div className="grid gap-4 sm:grid-cols-3">
        <ProfileField label="Name" name="name" value={profile.name} autoComplete="name" />
        <ProfileField label="Occupation" name="occupation" value={profile.occupation} placeholder="Help desk technician" autoComplete="organization-title" />
        <ProfileField label="Goal" name="goal" value={profile.goal} placeholder="System administrator" />
      </div>
      <p className="mt-3 text-sm text-muted">Only you can see your profile.</p>
      <Result state={state.error ? state : START} />
      <div className="mt-5 flex gap-3">
        <button type="submit" disabled={pending} className={`${button} btn-primary`}>
          {pending ? "Saving…" : "Save"}
        </button>
        <button type="button" onClick={onDone} className={`${button} btn-secondary`}>
          Cancel
        </button>
      </div>
    </form>
  );
}

export function EmailForm({ email }: { email: string | null }) {
  const [state, action, pending] = useActionState(changeEmail, START);
  const [editing, setEditing] = useState(false);
  const [next, setNext] = useState("");
  if (state.message) return <Result state={state} />;
  if (!editing)
    return (
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold">Email</p>
          <p className="mt-1 text-sm break-all text-muted">{email ?? "Not available right now"}</p>
        </div>
        <button type="button" onClick={() => setEditing(true)} disabled={!email} className={`${button} btn-secondary`}>
          Change<span className="sr-only"> email</span>
        </button>
      </div>
    );
  return (
    <form action={action} className="space-y-4">
      <Field label="New email">
        {(id) => <input id={id} name="email" type="email" required autoFocus autoComplete="email" value={next} onChange={(event) => setNext(event.target.value)} className={field} />}
      </Field>
      <Password label="Current password" name="currentPassword" />
      <p className="text-sm text-muted">We send a link to the new address. Your email changes once you open it.</p>
      <Result state={state} />
      <div className="flex gap-3">
        <button type="submit" disabled={pending} className={`${button} btn-primary`}>
          {pending ? "Sending…" : "Send link"}
        </button>
        <button type="button" onClick={() => setEditing(false)} className={`${button} btn-secondary`}>
          Cancel
        </button>
      </div>
    </form>
  );
}

export function PasswordForm() {
  const [state, action, pending] = useActionState(changePassword, START);
  return (
    <form action={action} className="space-y-4">
      <Password label="Current password" name="currentPassword" />
      <Password label="New password" name="password" isNew />
      <button type="submit" disabled={pending} className={`${button} btn-primary`}>
        {pending ? "Updating…" : "Update password"}
      </button>
      <Result state={state} />
    </form>
  );
}
