// One place for how a translation's state is named and coloured, so the list
// and the editor can never describe the same record differently.
export const TRANSLATION_STATUS = {
  machine: {
    label: "Needs review",
    className: "bg-accent/20 text-foreground border-accent/40",
  },
  reviewed: {
    label: "Reviewed",
    className: "bg-primary/10 text-primary border-primary/30",
  },
  published: {
    label: "Published",
    className: "bg-secondary text-secondary-foreground border-border",
  },
};

export function statusMeta(status) {
  return TRANSLATION_STATUS[status] || TRANSLATION_STATUS.machine;
}