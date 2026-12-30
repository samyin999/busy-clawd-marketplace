/** Every issue there is, with only what matters here. `ask` gets something from this repository on GitHub. */
export const issuesFrom = async ask => {
  const all = []
  for (let page = 1; ; page++) {
    const some = await ask(`/issues?state=all&per_page=100&sort=created&direction=asc&page=${page}`)
    all.push(...some.map(one => ({ n: one.number, by: one.user?.login ?? 'ghost', at: one.created_at, body: (one.body ?? '').replaceAll('\r\n', '\n'), isOpen: one.state === 'open', isPull: one.pull_request !== undefined, likes: one.reactions?.['+1'] ?? 0, labels: one.labels.map(({ name }) => name) })))
    if (some.length < 100) return all
  }
}
