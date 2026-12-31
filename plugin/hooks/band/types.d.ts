/** What devflow's helper said of a change folder; `unknown` when it could not be asked. */
export type Approval = 'approved' | 'missing' | 'stale' | 'invalid' | 'unknown'
export type Change = { id: string; approval: Approval }
/**
 * How far the work is, read from Git each time. `none`: nothing changed, or only the folders of the changes at hand.
 * `merged`: nothing changed since a merge into the default branch.
 */
export type Work = 'none' | 'editing' | 'committed' | 'pushed' | 'merged'
/** `isEdited`: the folder differs from the default branch or, on a protected one, from its own remote branch. `risks`: changed paths the project's risk list covers. */
export type Devflow = { changes: Change[]; isEdited: boolean; risks: number; work: Work }
export type Repo = {
  branch: string | null
  /** The edit guard protects the branch: `main`, `master` or the one `origin/HEAD` names. */
  isDefault: boolean
  /** No branch is checked out; `branch` then names the commit. */
  isDetached: boolean
  /** null: the project does not use devflow. `unknown`: its changes could not be read. */
  devflow: Devflow | 'unknown' | null
}
export type Limit = { kind: string; percent: number; resetsAt: string | null }
/** `tokens` and `percent`: null before the session's first response. `cost`: dollars, null where the host keeps none. */
export type Usage = { tokens: number | null; window: number; percent: number | null; limits: Limit[]; cost: number | null }
/**
 * Tokens handled for the first time since the band loaded, subagents' included. Cache reads are the same
 * conversation again with each request, so they stay out.
 */
export type Spent = number
/** Tokens the next request writes to the prompt cache again, now that it expired; null while it has not. */
export type Cold = number | null
export type Model = { name: string; effort: string | null }

declare module 'claude-code' {
  interface PluginState {
    devflow: {
      repo: Shaped<Repo | null>
      usage: Shaped<Usage>
      model: Shaped<Model | null>
      spent: Shaped<Spent>
      cold: Shaped<Cold>
    }
  }
}
