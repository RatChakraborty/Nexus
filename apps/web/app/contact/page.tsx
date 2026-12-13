import type { Metadata } from "next";
import { profile } from "@/lib/content/registry";
import styles from "../page.module.css";

export const metadata: Metadata = { title: "Contact", description: `How to reach ${profile.name}.`, alternates: { canonical: "/contact" } };

export default function Contact() {
  return (
    <div className="page">
      <header className={styles.head}>
        <p className="eyebrow">Contact</p>
        <h1>Say hello</h1>
        <p className="lede">The quickest way to reach {profile.shortName} is through one of these public channels.</p>
      </header>
      <ul className={styles.contactList}>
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
