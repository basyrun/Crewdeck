// Commands and skills the session can use, for the "/" picker in the reply box. A running New Chat lists what its
// own Claude Code offers (built-in commands too), a closed one what Claude Code offers in its folder, since a message
// starts it again; other sessions, the skills read from the runtime's transcript.
import type { CommandInfo } from '#shared/types'
import { adapterFor } from '../../../adapters'

const BTW: CommandInfo = { name: 'btw', description: 'Ask a quick side question without interrupting Claude (not saved in the chat)', argumentHint: '<question>', kind: 'command' }

export default defineEventHandler(async (event): Promise<CommandInfo[]> => {
  requireDashboardRead(event)
  const id = String(getRouterParam(event, 'id') ?? '')
  const desk = deskCommands(id)
  // /btw is answered by the dashboard (Claude Code's side_question), so it is listed even where headless mode lacks it.
  if (desk?.length) return desk.some(c => c.name === 'btw') ? desk : [...desk, BTW]
  const s = useDb().prepare('SELECT s.runtime, s.source, s.transcript_path, COALESCE(s.cwd, p.root_path) AS cwd FROM sessions s LEFT JOIN projects p ON p.id = s.project_id WHERE s.id = ?').get(id) as { runtime: string, source: string, transcript_path: string | null, cwd: string | null } | undefined
  if (!s) throw createError({ statusCode: 404, statusMessage: 'Session not found' })
  if (s.source === 'Desk') {
    const offered = await Promise.resolve().then(() => probeCommands(s.cwd)).catch(() => []) // its folder may be gone
    if (offered.length) return offered
  }
  return (adapterFor(s.runtime).readSkills?.(s.transcript_path) ?? []).map(k => ({ ...k, kind: 'skill' as const }))
})
