/** The subjects in use and how many writings each has, most recently used first. */
export function countSubjects(writings: { subject: string }[]) {
  const counts = new Map<string, number>()
  for (const { subject } of writings) if (subject) counts.set(subject, (counts.get(subject) ?? 0) + 1)
  return [...counts].map(([name, count]) => ({ name, count }))
}
