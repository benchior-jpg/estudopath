"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, RotateCcw, Trophy } from "lucide-react";
import { cn } from "@/lib/utils";

export function NavLinks({ dueReviews, className }: { dueReviews: number; className?: string }) {
  const pathname = usePathname();

  const links = [
    { href: "/#trilhas", label: "Trilhas", icon: BookOpen, active: pathname === "/" || pathname.startsWith("/trilha"), badge: 0 },
    { href: "/revisao", label: "Revisão do Dia", icon: RotateCcw, active: pathname === "/revisao", badge: dueReviews },
    { href: "/#missoes", label: "Missões", icon: Trophy, active: false, badge: 0 },
  ];

  return (
    <nav className={cn("items-center gap-1", className)}>
      {links.map(({ href, label, icon: Icon, active, badge }) => (
        <Link
          key={href}
          href={href}
          className={cn(
            "relative flex flex-col items-center gap-0.5 rounded-xl border-2 border-transparent px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-wide text-soft transition-colors hover:bg-subtle whitespace-nowrap lg:flex-row lg:gap-2 lg:text-sm",
            active && "border-info-line bg-info-soft text-info hover:bg-info-soft",
          )}
        >
          <Icon className="size-5" strokeWidth={2.5} />
          <span>{label}</span>
          {badge ? (
            <span className="absolute -top-1 right-1 flex min-w-5 items-center justify-center rounded-full bg-danger px-1.5 text-[11px] font-black leading-5 text-white lg:static lg:ml-0.5">
              {badge > 99 ? "99+" : badge}
            </span>
          ) : null}
        </Link>
      ))}
    </nav>
  );
}
