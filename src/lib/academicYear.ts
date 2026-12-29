export function academicYearForReference(academicYear: string): string {
  const match = academicYear.match(/^(20\d{2})-(20\d{2})$/);
  return match ? `${match[1].slice(-2)}-${match[2].slice(-2)}` : academicYear;
}

export function normalizeAcademicYear(value: unknown): string | null {
  const match = String(value || '').trim().match(/^(20\d{2})-(20\d{2}|\d{2})$/);
  if (!match) return null;

  const startYear = Number(match[1]);
  const endYear = Number(match[2].length === 2 ? `20${match[2]}` : match[2]);
  return endYear === startYear + 1 ? `${startYear}-${endYear}` : null;
}
