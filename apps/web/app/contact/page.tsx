import type { Metadata } from "next";
import { profile } from "@/lib/content/registry";
import styles from "../page.module.css";

export const metadata: Metadata = { title: "Contact", description: "How to reach me.", alternates: { canonical: "/contact" } };

export default function Contact() {
  return (
    <div className="page">
      <header className={styles.head}>
        <p className="eyebrow">Contact</p>
        <h1>Say hello</h1>
        <p className="lede">The quickest way to reach me is by email. I&apos;m also on these public channels.</p>
      </header>
      <ul className={styles.contactList}>
        {profile.emails.map((e, i) => (
          <li key={e}>
            <a href={`mailto:${e}`}>{i === 0 && profile.emails.length > 1 ? "Email (preferred)" : "Email"}</a>
            <span className="mono">{e}</span>
          </li>
        ))}
        {profile.links.map((l) => (
          <li key={l.href}>
            <a href={l.href} rel="me noopener">
              {l.label} ↗
            </a>
            <span className="mono">{l.href.replace(/^https:\/\/(www\.)?/, "")}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
