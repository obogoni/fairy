/** The archive sheet's count line: "Há 4 consultas futuras nesse local.", singular for one. */
export function futureLine(count: number): string {
  return count === 1
    ? 'Há 1 consulta futura nesse local.'
    : `Há ${String(count)} consultas futuras nesse local.`;
}
