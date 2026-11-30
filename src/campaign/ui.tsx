"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Link2, CircleCheck, Database, X, type LucideIcon } from "lucide-react";

export function Badge({ children, tone = "neutral", dot = false }: {
  children: ReactNode; tone?: "neutral" | "coral" | "green" | "amber" | "violet"; dot?: boolean;
}) {
  return <span className={`badge badge-${tone}`}>{dot && <i className="status-dot" />}{children}</span>;
}

export function IconBox({ icon: Icon, tone = "coral" }: { icon: LucideIcon; tone?: string }) {
  return <span className={`icon-box tint-${tone}`}><Icon size={18} aria-hidden="true" /></span>;
}

export function SectionTitle({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return <div className="section-title">
    <div><h1>{title}</h1>{description && <p>{description}</p>}</div>
    {actions && <div className="actions">{actions}</div>}
  </div>;
}

export function PanelTitle({ title, icon: Icon, action }: { title: string; icon?: LucideIcon; action?: ReactNode }) {
  return <div className="panel-title"><h2>{Icon && <Icon size={19} aria-hidden="true" />}{title}</h2>{action}</div>;
}

export function Tabs<T extends string>({ value, options, onChange, label }: {
  value: T; options: readonly { id: T; label: string }[]; onChange: (value: T) => void; label: string;
}) {
  return <div className="tabs" role="group" aria-label={label}>
    {options.map(option => <button key={option.id} type="button" className={value === option.id ? "selected" : ""}
      aria-pressed={value === option.id} onClick={() => onChange(option.id)}>{option.label}</button>)}
  </div>;
}

export function Empty({ icon: Icon, title, children, action }: { icon: LucideIcon; title: string; children?: ReactNode; action?: ReactNode }) {
  return <div className="empty-state"><IconBox icon={Icon} tone="muted" /><strong>{title}</strong>{children && <p>{children}</p>}{action}</div>;
}

export function Stat({ icon: Icon, tone, label, value, detail }: { icon: LucideIcon; tone: string; label: string; value: string; detail: string }) {
  return <article className="stat panel">
    <div className="stat-label"><IconBox icon={Icon} tone={tone} /><span>{label}</span></div>
    <strong>{value}</strong><p>{detail}</p>
  </article>;
}

export function SourceLink({ href, children }: { href: string; children: ReactNode }) {
  return <a className="source-link" href={href} target="_blank" rel="noreferrer">{children}<Link2 size={14} aria-hidden="true" /></a>;
}

export function Dialog({ title, description, onClose, children, wide = false, busy = false }: {
  title: string; description?: string; onClose: () => void; children: ReactNode; wide?: boolean; busy?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = dialog.current;
    node?.showModal();
    return () => node?.close();
  }, []);
  return <dialog ref={dialog} className={wide ? "dialog dialog-wide" : "dialog"} aria-labelledby="dialog-title"
    onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}
    onClick={event => { if (event.target === event.currentTarget && !busy) onClose(); }}>
    <div className="dialog-content">
      <div className="dialog-head"><div><h2 id="dialog-title">{title}</h2>{description && <p>{description}</p>}</div>
        <button type="button" className="icon-button" aria-label="Close dialog" onClick={onClose} disabled={busy}><X size={20} /></button></div>
      {children}
    </div>
  </dialog>;
}

export function FormActions({ label, busy, onClose }: { label: string; busy?: boolean; onClose: () => void }) {
  return <div className="form-actions">
    <button type="button" className="button button-secondary" onClick={onClose} disabled={busy}>Cancel</button>
    <button className="button button-primary" disabled={busy} type="submit">{busy ? "Saving…" : label}</button>
  </div>;
}

export function Alert({ children, success = false }: { children: ReactNode; success?: boolean }) {
  const Icon = success ? CircleCheck : Database;
  return <div className={`alert ${success ? "alert-success" : ""}`} role={success ? "status" : "alert"}><Icon size={18} aria-hidden="true" /><p>{children}</p></div>;
}

export const dateDisplay = (date: string) => new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium", timeZone: "Europe/London",
}).format(new Date(date));

export const dateTimeDisplay = (date: string) => new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Europe/London",
}).format(new Date(date));

export function capitalise(value: string) {
  return value.length ? value[0].toUpperCase() + value.slice(1) : value;
}
