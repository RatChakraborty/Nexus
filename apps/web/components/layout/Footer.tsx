import Link from "next/link";
import { profile } from "@/lib/content/registry";
import { NAV, SIDE_ROOMS } from "@/lib/site";
import styles from "./Footer.module.css";

export function Footer() {
  return (
    <footer className={styles.footer}>
      <div className={`page ${styles.inner}`}>
        <div>
          <p className={styles.name}>{profile.name}</p>
          <p className={styles.small}>
            Everything here works without the robot. NEXUS is a guide, not a gate.{" "}
            <Link href="/privacy">Privacy</Link>
          </p>
        </div>
        <nav aria-label="Footer">
          <ul className={styles.list}>
            {NAV.filter((n) => !SIDE_ROOMS.includes(n.href)).map((n) => (
              <li key={n.href}>
                <Link href={n.href}>{n.label}</Link>
              </li>
            ))}
            {profile.emails[0] ? (
              <li>
                <a href={`mailto:${profile.emails[0]}`}>Email</a>
              </li>
            ) : null}
            {profile.links.map((l) => (
              <li key={l.href}>
                <a href={l.href} rel="me noopener">
                  {l.label} ↗
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
