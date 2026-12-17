const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

/** The screen's texts and controls with every generated id replaced, so two runs compare equal. */
export function ariaTree(snapshot: string): string {
  return `${snapshot.replace(UUID, '<id>')}\n`;
}
