import type { Metadata } from "next";
import { UpdateItem } from "@/components/weekly/UpdateItem";
import own from "@/components/weekly/Weekly.module.css";
import { updates, weekly } from "@/lib/content/registry";
import styles from "../page.module.css";

export const metadata: Metadata = {
  title: "Weekly",
  description: weekly.intro ?? "Weekly projects, hackathons and news.",
  alternates: { canonical: "/weekly" },
};

export default function WeeklyPage() {
  return (
    <div className="page">
      <header className={styles.head}>
        <p className="eyebrow">Weekly</p>
        <h1>
          Weekly <em>projects</em>
        </h1>
        {weekly.intro ? <p className="lede">{weekly.intro}</p> : null}
      </header>
      <ul className={own.list}>
        {updates.map((u) => (
          <UpdateItem key={u.id} u={u} />
        ))}
      </ul>
    </div>
  );
}
