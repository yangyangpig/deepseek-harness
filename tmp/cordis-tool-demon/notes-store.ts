/** In-memory notes used by the demo tools. Not a Harness service. */
export type Note = {
  path: string
  content: string
}

const notes = new Map<string, Note>([
  ['readme.md', { path: 'readme.md', content: 'alpha\nbeta grep-me\ngamma\n' }],
])

export function listNotes(): Note[] {
  return [...notes.values()]
}

export function readNote(path: string): Note | undefined {
  return notes.get(path)
}

export function writeNote(path: string, content: string): { path: string; oldText: string | null; newText: string } {
  const previous = notes.get(path)
  notes.set(path, { path, content })
  return { path, oldText: previous?.content ?? null, newText: content }
}

export function searchNotes(query: string): { path: string; lineNumber: number; line: string }[] {
  const hits: { path: string; lineNumber: number; line: string }[] = []
  for (const note of notes.values()) {
    note.content.split('\n').forEach((line, index) => {
      if (line.includes(query)) hits.push({ path: note.path, lineNumber: index + 1, line })
    })
  }
  return hits
}
