// Standards helpers shared by the library filter, the book page, the admin
// tool and the class reports. A book's links live on BookStandard; the standard
// itself (code, grade, wording) lives on Standard.

export const FRAMEWORKS = [
  { id: "ccss-ela", label: "Common Core ELA · Reading Literature" },
  { id: "casel", label: "CASEL social-emotional competencies" },
];

export function frameworkLabel(framework) {
  return (FRAMEWORKS.find((f) => f.id === framework) || {}).label || "Standard";
}

const GRADE_ORDER = { Kindergarten: 0 };

// Grade 2 before Grade 10, and CASEL after the grade anchors.
function gradeRank(grade) {
  const text = String(grade || "");
  if (GRADE_ORDER[text] !== undefined) return GRADE_ORDER[text];
  const match = /(\d+)/.exec(text);
  return match ? Number(match[1]) : 99;
}

export function sortStandards(standards) {
  return [...(standards || [])].sort((a, b) => {
    if (a.framework !== b.framework) return a.framework === "ccss-ela" ? -1 : 1;
    const grade = gradeRank(a.grade) - gradeRank(b.grade);
    if (grade !== 0) return grade;
    return String(a.code).localeCompare(String(b.code), undefined, { numeric: true });
  });
}

export function standardLabel(standard) {
  if (!standard) return "";
  return `${standard.code} · ${standard.grade}`;
}

// approved standard_id → the book ids it is approved for.
export function booksByStandard(links) {
  const map = {};
  (links || [])
    .filter((link) => link.status === "approved")
    .forEach((link) => {
      if (!map[link.standard_id]) map[link.standard_id] = new Set();
      map[link.standard_id].add(link.book_id);
    });
  return map;
}