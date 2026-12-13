export function logPerformanceStage(
  stage: string,
  durationMs: number,
  commandId?: string,
  details: Record<string, string | number | boolean> = {}
): void {
  console.info(
    '[ROOK performance]',
    JSON.stringify({
      ...(commandId ? { commandId } : {}),
      stage,
      durationMs: Math.round(durationMs * 10) / 10,
      ...details
    })
  )
}
