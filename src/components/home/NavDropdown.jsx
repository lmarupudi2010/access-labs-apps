import React from "react";
import { Link } from "react-router-dom";
import { ChevronDown, LogOut, Search } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";

// Every menu opens on click and on Enter/Space, closes on Escape (Radix handles
// the keyboard contract) and keeps a 44px tap target on the trigger and items.
const TRIGGER =
  "inline-flex items-center gap-1 min-h-[44px] px-1 rounded-lg text-[13px] lg:text-sm font-medium text-foreground/70 hover:text-primary transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring";
const ITEM = "w-full min-h-[44px] rounded-lg px-3 py-2.5 flex items-center font-medium text-foreground/80";

// One desktop navigation group. The Read menu is a wide three-column panel
// (`columns`); the smaller menus are a plain list (`links`).
export default function NavDropdown({ group }) {
  const { logout } = useAuth();
  // A group is either the wide panel of columns or a flat list of links (the
  // Account menu is the flat kind). Both are read defensively, so a group that
  // arrives without one of them can never take the header — and the page — down.
  const columns = Array.isArray(group?.columns) ? group.columns : null;
  const links = Array.isArray(group?.links) ? group.links : [];

  const renderItem = (link) =>
    link.action === "logout" ? (
      <DropdownMenuItem
        key={link.label}
        onSelect={() => logout()}
        className={ITEM}
      >
        <LogOut className="w-4 h-4 mr-2" strokeWidth={1.9} />
        {link.label}
      </DropdownMenuItem>
    ) : (
      <DropdownMenuItem key={link.to} asChild>
        <Link to={link.to} className={ITEM}>
          {link.label}
        </Link>
      </DropdownMenuItem>
    );

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={TRIGGER}>
        {group.label}
        <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
      </DropdownMenuTrigger>
      {columns ? (
        <DropdownMenuContent
          align="start"
          className="w-[660px] max-w-[calc(100vw-2rem)] rounded-2xl p-4"
        >
          {group.search && (
            <DropdownMenuItem asChild>
              <Link
                to={group.search.to}
                className="mb-3 flex items-center gap-2.5 min-h-[44px] rounded-xl border border-border bg-muted/50 px-3 py-2.5 text-sm text-muted-foreground hover:border-primary/40 hover:text-foreground transition-colors"
              >
                <Search className="w-4 h-4 text-primary" />
                <span className="font-semibold text-foreground">{group.search.label}</span>
                <span className="truncate">by {group.search.hint}</span>
              </Link>
            </DropdownMenuItem>
          )}
          <div className="grid grid-cols-3 gap-4">
            {columns.map((column) => (
              <div key={column.title}>
                <p className="px-3 pb-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  {column.title}
                </p>
                <div className="flex flex-col">{(column.links || []).map(renderItem)}</div>
              </div>
            ))}
          </div>
        </DropdownMenuContent>
      ) : (
        <DropdownMenuContent align="start" className="w-64 rounded-xl p-1.5">
          {links.map(renderItem)}
        </DropdownMenuContent>
      )}
    </DropdownMenu>
  );
}