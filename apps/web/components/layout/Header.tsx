"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { profile } from "@/lib/content/registry";
import { MORE_NAV, PRIMARY_NAV } from "@/lib/site";
import styles from "./Header.module.css";

const isCurrent = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

export function Header() {
  const pathname = usePathname();
  // Menus are open only for the page they were opened on, so navigating closes them.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const [moreOn, setMoreOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const moreOpen = moreOn === pathname;
  const moreRef = useRef<HTMLLIElement>(null);
  const moreCurrent = MORE_NAV.some((i) => isCurrent(pathname, i.href));

  useEffect(() => {
    if (!moreOpen) return;
    const onDown = (e: PointerEvent) => {
      if (!moreRef.current?.contains(e.target as Node)) setMoreOn(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMoreOn(null);
    };
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [moreOpen]);

  return (
    <header className={styles.header}>
      <div className={`page ${styles.inner}`}>
        <Link href="/" className={styles.name} aria-current={pathname === "/" ? "page" : undefined}>
          <Image src="/portrait/ratul-avatar.png" alt="" width={36} height={36} unoptimized className={styles.avatar} data-intro-avatar />
          {profile.name}
        </Link>
        <button type="button" className={styles.menuBtn} aria-expanded={open} aria-controls="site-nav" onClick={() => setOpenOn(open ? null : pathname)}>
          {open ? "Close" : "Menu"}
        </button>
        <nav id="site-nav" aria-label="Primary" className={styles.nav} data-open={open}>
          <ul>
            {PRIMARY_NAV.map((item) => (
              <li key={item.href}>
                <Link href={item.href} aria-current={isCurrent(pathname, item.href) ? "page" : undefined}>
                  {item.label}
                </Link>
              </li>
            ))}
            <li ref={moreRef} className={styles.more}>
              <button
                type="button"
                className={styles.moreBtn}
                aria-expanded={moreOpen}
                aria-controls="more-nav"
                data-current={moreCurrent}
                onClick={() => setMoreOn(moreOpen ? null : pathname)}
              >
                More <span aria-hidden>▾</span>
              </button>
              <ul id="more-nav" className={styles.moreList} data-open={moreOpen}>
                {MORE_NAV.map((item) => (
                  <li key={item.href}>
                    <Link href={item.href} aria-current={isCurrent(pathname, item.href) ? "page" : undefined}>
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </li>
          </ul>
        </nav>
      </div>
    </header>
  );
}
