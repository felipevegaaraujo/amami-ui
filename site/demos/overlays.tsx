import type { Demo } from "../groups";
import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Breadcrumb, type BreadcrumbItem } from "../../components/breadcrumb";
import { ContextMenu, type ContextMenuItem } from "../../components/context-menu";
import { AlertDialog, Dialog } from "../../components/dialog";
import { DropdownMenu, type DropdownMenuItem } from "../../components/dropdown-menu";
import { FilterMenu } from "../../components/filter-menu";
import { HoverCard } from "../../components/hover-card";
import { Pagination } from "../../components/pagination";
import { Popover } from "../../components/popover";
import { LogoutIcon, ProfileMenu, SettingsIcon, UserIcon } from "../../components/profile-menu";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "../../components/resizable";
import { ScrollArea } from "../../components/scroll-area";
import { Separator } from "../../components/separator";
import { Tooltip } from "../../components/tooltip";

const row: CSSProperties = { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 };
const quiet: CSSProperties = { color: "var(--muted)" };
const Row = ({ children, said }: { children: ReactNode; said?: string }) => (
  <div className="ami"><div style={row}>{children}</div>{said !== undefined && <p role="status" style={{ ...quiet, marginTop: 12 }}>{said}</p>}</div>
);
const Glyph = ({ d }: { d: string }) => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);
const glyphs = {
  rerun: "M12.5 6A5 5 0 1 0 13 9M13 3v3.5H9.5", copy: "M6 6h7v7H6zM10 6V3H3v7h3", folder: "M2.5 4h4L8 5.5h5.5V13h-11z", trash: "M3 4.5h10M6 4.5V3h4v1.5M4.5 4.5 5 13h6l.5-8.5",
  file: "M4 2.5h5L12 5.5v8H4zM9 2.5v3h3", edit: "M3 13v-2.5L10.5 3 13 5.5 5.5 13z", search: "M7 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8M10 10l3.5 3.5", filter: "M2.5 4h11M4.5 8h7M6.5 12h3",
  pin: "M8 9.5V14M5 9.5h6L10 6.5V2.5H6v4z", down: "M4 6l4 4 4-4", plus: "M8 3v10M3 8h10",
};
const field = { display: "grid", gap: 6, fontWeight: 500 } as const;

const notes = [
  ["Longer runs", "Runs may now last eight hours. A run that waits for a person no longer counts towards that time."],
  ["Shared memory", "Agents in one crew read the same notes. Each note says which agent wrote it and when."],
  ["Clearer stops", "A stopped run says who stopped it and keeps the files it had already written."],
  ["Spend limits", "Set a limit per agent and day. At the limit it finishes the current step, then asks you."],
  ["Faster search", "Searching your runs looks through tool output too, and answers in under a second."],
  ["Retired", "The old webhook format stops working on March 31. New webhooks already use the new one."],
];
function Dialogs() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("Invoice reader");
  const [draft, setDraft] = useState(name);
  const [said, setSaid] = useState("The key ends in 4f2a and was last used today.");
  return (
    <Row said={said}>
      <Dialog
        open={open} onOpenChange={(next) => { setOpen(next); setDraft(name); }} title="Edit agent" description="Changes apply from its next run."
        trigger={<button type="button" className="ami-btn">Edit agent</button>}
        footer={
          <>
            <button type="button" className="ami-btn" onClick={() => setOpen(false)}>Cancel</button>
            <button type="submit" form="edit-agent" className="ami-btn" data-kind="primary">Save</button>
          </>
        }
      >
        <form id="edit-agent" style={{ display: "grid", gap: 16 }} onSubmit={(e) => { e.preventDefault(); setName(draft); setSaid(`Saved as ${draft}.`); setOpen(false); }}>
          <label style={field}>Name<input className="ami-input" required value={draft} onChange={(e) => setDraft(e.target.value)} /></label>
          <label style={field}>What it does<textarea className="ami-input" rows={3} defaultValue="Reads supplier invoices and files the totals." /></label>
        </form>
      </Dialog>
      <Dialog title="What's new in February" size="md" trigger={<button type="button" className="ami-btn">Release notes</button>}>
        <dl style={{ display: "grid", gap: 16 }}>
          {notes.map(([k, v]) => <div key={k}><dt style={{ fontWeight: 500 }}>{k}</dt><dd style={{ color: "var(--body)" }}>{v}</dd></div>)}
        </dl>
      </Dialog>
      <AlertDialog
        title="Revoke this key?" description="Anything that still uses it stops working at once. This can't be undone." confirmLabel="Revoke key" cancelLabel="Keep it"
        trigger={<button type="button" className="ami-btn">Revoke key</button>}
        onConfirm={() => new Promise<void>((done) => setTimeout(() => { setSaid("Key revoked."); done(); }, 1100))}
      />
    </Row>
  );
}

function Popovers() {
  const [open, setOpen] = useState<"invite" | "about" | null>(null);
  const [email, setEmail] = useState("");
  const [said, setSaid] = useState("3 people are in this workspace.");
  const close = () => setOpen(null);
  return (
    <Row said={said}>
      <span style={{ display: "inline-flex" }}>
        <button type="button" className="ami-btn" aria-haspopup="dialog" aria-expanded={open === "invite"} onClick={() => setOpen(open === "invite" ? null : "invite")}>Invite people</button>
        <Popover open={open === "invite"} onClose={close} width={300} title="Invite to the workspace" description="They get an email with a link to join.">
          <form style={{ display: "flex", gap: 8 }} onSubmit={(e) => { e.preventDefault(); setSaid(`Invited ${email}.`); setEmail(""); close(); }}>
            <input className="ami-input" type="email" required placeholder="name@company.com" aria-label="Email address" value={email} onChange={(e) => setEmail(e.target.value)} />
            <button type="submit" className="ami-btn" data-kind="primary">Send</button>
          </form>
        </Popover>
      </span>
      <span style={{ display: "inline-flex" }}>
        <button type="button" className="ami-btn" data-kind="quiet" aria-haspopup="dialog" aria-expanded={open === "about"} onClick={() => setOpen(open === "about" ? null : "about")}>What can they see?</button>
        <Popover open={open === "about"} onClose={close} side="right" align="center" width={260} title="Members see every run" description="Only admins see keys, spending and who else is invited." />
      </span>
    </Row>
  );
}

const folders = ["Weekly reports", "Research", "Archive"];
function Dropdowns() {
  const [folder, setFolder] = useState("Research");
  const [sort, setSort] = useState("Newest first");
  const [show, setShow] = useState({ cost: true, model: false, owner: true });
  const [said, setSaid] = useState("Competitor scan is in Research.");
  const actions: DropdownMenuItem[] = [
    { label: "Run again", icon: <Glyph d={glyphs.rerun} />, shortcut: "⌘R", onSelect: () => setSaid("Running again.") },
    { label: "Duplicate", icon: <Glyph d={glyphs.copy} />, shortcut: "⌘D", onSelect: () => setSaid("Duplicated.") },
    { label: "Share", icon: <Glyph d={glyphs.file} />, disabled: true },
    { label: "Move to", icon: <Glyph d={glyphs.folder} />, divider: true, submenu: folders.map((f) => ({ label: f, checked: f === folder, onSelect: () => { setFolder(f); setSaid(`Moved to ${f}.`); } })) },
    { label: "Delete run", icon: <Glyph d={glyphs.trash} />, danger: true, divider: true, onSelect: () => setSaid("Deleted.") },
  ];
  const view: DropdownMenuItem[] = [
    ...["Newest first", "Longest first", "Most expensive first"].map((label) => ({ label, checked: label === sort, onSelect: () => setSort(label) })),
    ...([["cost", "Show cost"], ["model", "Show model"], ["owner", "Show owner"]] as const).map(([key, label], i) => ({
      label, type: "checkbox" as const, checked: show[key], keepOpen: true, divider: i === 0, onSelect: () => setShow((s) => ({ ...s, [key]: !s[key] })),
    })),
  ];
  return (
    <Row said={said}>
      <DropdownMenu items={actions} trigger={({ triggerProps }) => <button type="button" className="ami-btn" {...triggerProps}>Actions<Glyph d={glyphs.down} /></button>} />
      <DropdownMenu items={view} title="Sort runs" trigger={({ triggerProps }) => <button type="button" className="ami-btn" data-kind="quiet" {...triggerProps}>{sort}<Glyph d={glyphs.down} /></button>} />
    </Row>
  );
}

const startFiles = ["brief.md", "interviews.csv", "pricing-table.xlsx", "summary-draft.md"];
function Files() {
  const [files, setFiles] = useState(startFiles);
  const [on, setOn] = useState<string | null>(null);
  const items = (target: HTMLElement): ContextMenuItem[] => {
    const file = target.closest<HTMLElement>("[data-file]")?.dataset.file;
    if (!file) return [{ label: "New file", icon: <Glyph d={glyphs.plus} />, shortcut: "⌘N", onSelect: () => setFiles((f) => [...f, `untitled-${f.length + 1}.md`]) }];
    return [
      { label: "Duplicate", icon: <Glyph d={glyphs.copy} />, shortcut: "⌘D", onSelect: () => setFiles((f) => [...f, file.replace(/(\.\w+)$/, `-${f.length}$1`)]) },
      { label: "Open with", icon: <Glyph d={glyphs.edit} />, submenu: [{ label: "Editor" }, { label: "Preview" }] },
      { label: "Delete file", icon: <Glyph d={glyphs.trash} />, danger: true, divider: true, onSelect: () => setFiles((f) => f.filter((x) => x !== file)) },
    ];
  };
  return (
    <div className="ami" style={{ maxWidth: 420 }}>
      <ContextMenu aria-label="File actions" items={items} onOpenChange={(open, target) => setOn(open ? target?.closest<HTMLElement>("[data-file]")?.dataset.file ?? null : null)}>
        <div className="ami-panel" style={{ padding: "4px 4px 36px" }}>
          <ul aria-label="Files">
            {files.map((f) => (
              <li key={f}>
                <button type="button" data-file={f} className="ami-btn ami-mono" data-kind="quiet" style={{ width: "100%", justifyContent: "flex-start", fontWeight: 400, background: on === f ? "var(--fill)" : undefined }}>
                  <Glyph d={glyphs.file} />{f}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </ContextMenu>
      <p style={{ ...quiet, marginTop: 12 }}>Right-click a file or the space below, or press Shift F10 on a file.</p>
    </div>
  );
}

const people = {
  Mira: { role: "Research agent", runs: "214 runs this week", about: "Reads the sources and writes the first draft." },
  Tomas: { role: "Editor", runs: "Online now", about: "Signs off everything that leaves the team." },
};
const Person = ({ name }: { name: keyof typeof people }) => (
  <HoverCard
    width={264}
    content={
      <>
        <b style={{ fontWeight: 600 }}>{name}</b>
        <p style={quiet}>{people[name].role}</p>
        <p style={{ margin: "8px 0", color: "var(--body)" }}>{people[name].about}</p>
        <div style={{ ...row, justifyContent: "space-between", fontSize: 12 }}><span style={quiet}>{people[name].runs}</span><a href="#hover-card" style={{ color: "var(--accent)" }}>Open profile</a></div>
      </>
    }
  >
    <a href="#hover-card" style={{ fontWeight: 500 }}>{name}</a>
  </HoverCard>
);
const Hover = () => (
  <div className="ami" style={{ maxWidth: "52ch", color: "var(--body)" }}>
    <Person name="Mira" /> finished the market summary at 9:40 and sent it to <Person name="Tomas" />, who asked for two more sources.
  </div>
);

const tools = [["Search runs", "⌘K", glyphs.search], ["Filter", "F", glyphs.filter], ["Pin to the top", "", glyphs.pin]] as const;
function Tooltips() {
  const [pinned, setPinned] = useState(false);
  return (
    <Row>
      <div style={{ display: "flex", gap: 2 }}>
        {tools.map(([label, keys, d]) => {
          const pin = !keys;
          const name = pin && pinned ? "Unpin" : label;
          return (
            <Tooltip key={d} content={name} shortcut={keys || undefined}>
              <button type="button" className="ami-btn" data-kind="quiet" aria-label={name} style={{ width: 32, padding: 0, color: pin && pinned ? "var(--accent)" : undefined }} onClick={() => pin && setPinned(!pinned)}><Glyph d={d} /></button>
            </Tooltip>
          );
        })}
      </div>
      <Separator orientation="vertical" />
      <Tooltip side="bottom" content="Compares this run with the last one that passed, step by step.">
        <button type="button" className="ami-btn">Compare</button>
      </Tooltip>
    </Row>
  );
}

const filters = [
  { id: "stage", label: "Stage", options: [{ id: "new", label: "New lead", color: "var(--c1)" }, { id: "talks", label: "In talks", color: "var(--c3)" }, { id: "won", label: "Won", color: "var(--c2)" }] },
  { id: "size", label: "Deal size", chipPrefix: "Deal: ", options: [{ id: "s", label: "Under $5k" }, { id: "m", label: "$5k to $50k" }, { id: "l", label: "Over $50k" }] },
  { id: "region", label: "Region", options: [{ id: "eu", label: "Europe" }, { id: "sa", label: "South America" }, { id: "na", label: "North America" }] },
];
// The dots' colours; components with series bring their own
const dots = { "--c1": "#0070f3", "--c2": "#008573", "--c3": "#d98200" } as CSSProperties;
const Filters = () => <div style={dots}><FilterMenu groups={filters} defaultValue={{ stage: ["talks"], size: ["l"] }} /></div>;

const steps = ["Add a profile photo", "Connect your calendar", "Pick your working hours", ""];
function Profile() {
  const [done, setDone] = useState(2);
  const [open, setOpen] = useState(false);
  const menu = (
    <ProfileMenu
      name="Lena Hartmann" email="lena.hartmann@fastmail.com"
      items={[
        { id: "profile", label: "Your profile", icon: <UserIcon /> },
        { id: "settings", label: "Settings", icon: <SettingsIcon />, badge: "New" },
        { id: "logout", label: "Log out", icon: <LogoutIcon /> },
      ]}
      setup={{ done, total: 5, next: steps[done - 2], onContinue: () => setDone((n) => Math.min(5, n + 1)) }}
    />
  );
  return (
    <div className="ami" style={{ ...row, alignItems: "flex-start", gap: 24 }}>
      {menu}
      <span style={{ display: "inline-flex" }}>
        <button type="button" className="ami-btn" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(!open)}>Lena<Glyph d={glyphs.down} /></button>
        <Popover open={open} onClose={() => setOpen(false)} unstyled aria-label="Account">{menu}</Popover>
      </span>
    </div>
  );
}

const trail = ["Northwind", "Agents", "Invoice reader", "Runs", "February close", "Step 14, match totals"];
function Crumbs() {
  const [depth, setDepth] = useState(trail.length - 1);
  const items: BreadcrumbItem[] = trail.slice(0, depth).map((label, i) => ({ label, onClick: () => setDepth(i + 1), icon: i === 0 ? <Glyph d={glyphs.folder} /> : undefined }));
  return (
    <div className="ami" style={{ display: "grid", gap: 20, justifyItems: "start" }}>
      <Breadcrumb items={items} />
      <Breadcrumb aria-label="File" separator="slash" items={[{ label: "src", href: "#breadcrumb" }, { label: "agents", href: "#breadcrumb" }, { label: "match-totals.ts" }]} />
      <button type="button" className="ami-btn" aria-disabled={depth === trail.length || undefined} onClick={() => setDepth((d) => Math.min(trail.length, d + 1))}>Go one level down</button>
    </div>
  );
}

function Pages() {
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(25);
  const [log, setLog] = useState(6);
  return (
    <div className="ami" style={{ display: "grid", gap: 24 }}>
      <Pagination aria-label="Runs" page={page} onPageChange={setPage} total={1284} pageSize={size} pageSizes={[25, 50, 100]} onPageSizeChange={setSize} />
      <Separator />
      <Pagination aria-label="Log" page={log} onPageChange={setLog} pageCount={12} compact />
    </div>
  );
}

const runs = ["February close", "Supplier check", "Refund batch", "January close", "Tax export"];
function Panes() {
  const [run, setRun] = useState(runs[0]);
  const [sizes, setSizes] = useState<number[] | null>(null);
  const pad: CSSProperties = { padding: "12px 16px" };
  return (
    <div className="ami">
      <div className="ami-panel" style={{ height: 300 }}>
        <ResizablePanelGroup onLayout={setSizes}>
          <ResizablePanel defaultSize={34} minSize={24} maxSize={60} collapsible>
            <ul aria-label="Runs" style={{ padding: 4 }}>
              {runs.map((r) => <li key={r}><button type="button" className="ami-btn" data-kind="quiet" aria-pressed={r === run} onClick={() => setRun(r)} style={{ width: "100%", padding: "0 10px", justifyContent: "flex-start", fontWeight: 400, background: r === run ? "var(--fill)" : undefined }}><span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{r}</span></button></li>)}
            </ul>
          </ResizablePanel>
          <ResizableHandle withHandle aria-label="Resize the runs list" />
          <ResizablePanel minSize={30}>
            <ResizablePanelGroup direction="vertical">
              <ResizablePanel defaultSize={62} minSize={25} style={pad}>
                <h3 style={{ fontSize: 14, fontWeight: 600 }}>{run}</h3>
                <p style={{ marginTop: 4, color: "var(--body)" }}>All 182 invoices match their orders. Two need a cost centre before they can be paid.</p>
              </ResizablePanel>
              <ResizableHandle aria-label="Resize the log" />
              <ResizablePanel minSize={20} collapsible style={{ ...pad, background: "var(--bg)" }}>
                <p className="ami-mono" style={quiet}>09:41 matched 182 of 182</p>
                <p className="ami-mono" style={quiet}>09:42 asked for 2 cost centres</p>
              </ResizablePanel>
            </ResizablePanelGroup>
          </ResizablePanel>
        </ResizablePanelGroup>
      </div>
      <p role="status" style={{ ...quiet, marginTop: 12 }}>{sizes ? `The list takes ${Math.round(sizes[0])}% of the width.` : "Drag a line, or focus it and use the arrow keys. Enter folds the pane."}</p>
    </div>
  );
}

const sources = [
  ["Annual report 2025", "northwind.com"], ["Interview with the finance lead", "Notes"], ["Supplier terms, revised", "Drive"], ["Freight prices in January", "freightindex.org"], ["Payment terms by country", "tradehandbook.eu"],
  ["Late payments survey", "smb-council.org"], ["Invoice layout samples", "Drive"], ["VAT rates", "europa.eu"], ["Close checklist", "Notes"], ["Cost centres, current", "Drive"],
];
function Scrolls() {
  const view = useRef<HTMLDivElement>(null);
  return (
    <div className="ami" style={{ display: "grid", gap: 12, maxWidth: 420 }}>
      <div className="ami-panel">
        <ScrollArea maxHeight={196} fade type="always" aria-label="Sources" viewportRef={view}>
          <ul style={{ padding: "8px 16px" }}>
            {sources.map(([title, site]) => <li key={title} style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "6px 0" }}><span>{title}</span><span style={quiet}>{site}</span></li>)}
          </ul>
        </ScrollArea>
      </div>
      <ScrollArea orientation="horizontal" fade aria-label="Attached files">
        <ul style={{ display: "flex", gap: 6, paddingBottom: 14 }}>{sources.map(([title]) => <li key={title} className="ami-chip" style={{ whiteSpace: "nowrap" }}>{title}</li>)}</ul>
      </ScrollArea>
      <div><button type="button" className="ami-btn" onClick={() => { const el = view.current; el?.scrollTo({ top: el.scrollTop > 0 ? 0 : el.scrollHeight, behavior: "smooth" }); }}>Jump to the other end</button></div>
    </div>
  );
}

const Lines = () => (
  <div className="ami" style={{ display: "grid", gap: 20, maxWidth: 360 }}>
    <div style={{ display: "flex", alignItems: "center", gap: 12 }}><span>12 runs</span><Separator orientation="vertical" /><span>1 failed</span><Separator orientation="vertical" /><span style={quiet}>4 min on average</span></div>
    <Separator />
    <Separator label="Earlier" decorative={false} />
    <div style={{ display: "grid", gap: 12 }}>
      <button type="button" className="ami-btn">Continue with a passkey</button>
      <Separator label="or" />
      <button type="button" className="ami-btn">Continue with email</button>
    </div>
  </div>
);

export const demos: Demo[] = [
  { slug: "dialog", name: "Dialog", about: "A window that takes the whole attention, with a form, long text or one thing to confirm.", Demo: Dialogs },
  { slug: "popover", name: "Popover", about: "A small card next to the button that opened it, for a short form or an explanation.", Demo: Popovers },
  { slug: "dropdown-menu", name: "Dropdown Menu", about: "Actions and choices behind a button, with checks, shortcuts and submenus.", Demo: Dropdowns },
  { slug: "context-menu", name: "Context Menu", about: "The menu for the thing under the pointer, opened by a right-click or a long press.", Demo: Files },
  { slug: "hover-card", name: "Hover Card", about: "A short preview of the person or thing a link points to.", Demo: Hover },
  { slug: "tooltip", name: "Tooltip", about: "The name of a control and its shortcut, shown when the pointer rests on it.", Demo: Tooltips },
  { slug: "filter-menu", name: "Filter Menu", about: "Groups of filters to tick, with the ones that are on collected at the top.", Demo: Filters },
  { slug: "profile-menu", name: "Profile Menu", about: "Who is signed in, what they can do and what is left to set up.", Demo: Profile },
  { slug: "breadcrumb", name: "Breadcrumb", about: "Where a page sits and the way back up, on one line at any width.", Demo: Crumbs },
  { slug: "pagination", name: "Pagination", about: "The pages of a long list, with the range you are looking at.", Demo: Pages },
  { slug: "resizable", name: "Resizable", about: "Panes with a line between them that you can drag, move by keyboard or fold away.", Demo: Panes },
  { slug: "scroll-area", name: "Scroll Area", about: "A box that scrolls as usual, with a slim bar and fades where there is more.", Demo: Scrolls },
  { slug: "separator", name: "Separator", about: "A thin line between groups, across or upright, with a word in it if you like.", Demo: Lines },
];
