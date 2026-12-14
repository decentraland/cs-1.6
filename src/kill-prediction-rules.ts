// A kill the shooter shows before the server agrees. It stands until the server marks the victim
// dead, and falls back if the shot is rejected, confirmed without the death, or never answered.
export const CONFIRM_GRACE_SECONDS = 0.4
export const ANSWER_TIMEOUT_SECONDS = 1.5

type PendingHit = { shotId: number; target: string; damage: number; at: number; base: number; confirmedAt?: number }
type PredictedKill = { shotId: number; at: number; confirmedAt?: number }

export class KillPrediction {
  private hits: PendingHit[] = []
  private kills = new Map<string, PredictedKill>()

  // Records one predicted hit and reports whether it kills a target at `health` server health.
  hit(shotId: number, target: string, damage: number, health: number, now: number): boolean {
    if (damage <= 0 || this.kills.has(target)) return false
    this.hits.push({ shotId, target, damage, at: now, base: health })
    if (this.health(target, health) > 0) return false
    this.kills.set(target, { shotId, at: now })
    return true
  }

  // Our damage may reach the synced health before or after the shot reply; count it once either way.
  health(target: string, health: number): number {
    const hits = this.hits.filter((hit) => hit.target === target)
    if (!hits.length) return health
    return Math.min(health, hits[0].base - hits.reduce((sum, hit) => sum + hit.damage, 0))
  }

  killed(target: string): boolean {
    return this.kills.has(target)
  }

  // The server answered the shot: its damage is in the synced health now.
  confirm(shotId: number, now: number) {
    for (const hit of this.hits) if (hit.shotId === shotId) hit.confirmedAt = now
    for (const kill of this.kills.values()) if (kill.shotId === shotId) kill.confirmedAt = now
  }

  reject(shotId: number): string[] {
    this.hits = this.hits.filter((hit) => hit.shotId !== shotId)
    const undone = [...this.kills].filter(([, kill]) => kill.shotId === shotId).map(([target]) => target)
    for (const target of undone) this.kills.delete(target)
    return undone
  }

  // The server marked the target dead: the shown kill is real.
  settle(target: string) {
    this.kills.delete(target)
    this.hits = this.hits.filter((hit) => hit.target !== target)
  }

  expire(now: number): string[] {
    const undone: string[] = []
    for (const [target, kill] of this.kills) {
      const late =
        (kill.confirmedAt !== undefined && now - kill.confirmedAt > CONFIRM_GRACE_SECONDS) ||
        now - kill.at > ANSWER_TIMEOUT_SECONDS
      if (late) undone.push(target)
    }
    for (const target of undone) this.kills.delete(target)
    this.hits = this.hits.filter(
      (hit) =>
        !undone.includes(hit.target) &&
        now - hit.at <= ANSWER_TIMEOUT_SECONDS &&
        (hit.confirmedAt === undefined || now - hit.confirmedAt <= CONFIRM_GRACE_SECONDS)
    )
    return undone
  }

  clear() {
    this.hits = []
    this.kills.clear()
  }
}
