/**
 * Matches an action name such as `internal.users.list` against a pattern where `*` stands for
 * any run of characters, dots included, so `internal.*` matches every nested action.
 */
export const matchesActionPattern = (name: string, pattern: string) => {
  const source = pattern
    .split('*')
    .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
    .join('.*')
  return new RegExp(`^${source}$`).test(name)
}
