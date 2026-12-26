import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import AgeThemeSelect from "@/components/books/AgeThemeSelect";
import { ChevronDown, LogOut } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import ReadSearchBar from "@/components/home/ReadSearchBar";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";

// Every menu opens on click and on Enter/Space, closes on Escape (Radix handles
// the keyboard contract) and keeps a 44px tap target on the trigger and items.
const TRIGGER =
  "inline-flex items-center gap-1 min-h-[44px] whitespace-nowrap px-1 rounded-lg text-[13px] lg:text-sm font-medium text-foreground/70 hover:text-primary transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring";
const ITEM = "w-full min-h-[44px] rounded-lg px-3 py-2.5 flex items-center font-medium text-foreground/80";

// One desktop navigation group. The Read menu is a wide three-column panel
// (`columns`); the smaller menus are a plain list (`links`).
export default function NavDropdown({ group }) {
  const { logout } = useAuth();
  const navigate = useNavigate();
  // The panel is controlled so the Read tab's search bar can close it once it has
  // sent the reader to the library.
  const [open, setOpen] = useState(false);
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
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger className={TRIGGER}>
        {group.label}
        <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
      </DropdownMenuTrigger>
      {columns ? (
        <DropdownMenuContent
          align="start"
          className={`${columns.length > 2 ? "w-[660px]" : "w-[440px]"} z-[80] max-w-[calc(100vw-2rem)] rounded-2xl p-4`}
        >
          {group.search && (
            <div className="mb-3 rounded-xl border border-border bg-muted/40 p-2.5">
              <p className="px-1 pb-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {group.search.label}
              </p>
              <ReadSearchBar onNavigate={() => setOpen(false)} />
            </div>
          )}
          <div className={`grid gap-4 ${columns.length > 2 ? "grid-cols-3" : "grid-cols-2"}`}>
            {columns.map((column) => (
              <div key={column.title}>
                <p className="px-3 pb-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  {column.title}
                </p>
                <div className="flex flex-col">{(column.links || []).map(renderItem)}</div>
                {column.ageThemes && (
                  <div className="mt-2 px-3" onPointerDown={(event) => event.stopPropagation()}>
                    <p className="pb-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Theme
                    </p>
                    <AgeThemeSelect
                      id="read-menu-age-theme"
                      onChange={(id) => {
                        navigate(id ? `/books?ageTheme=${encodeURIComponent(id)}` : "/books");
                        setOpen(false);
                      }}
                    />
                  </div>
                )}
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