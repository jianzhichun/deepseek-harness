window.__ModuleLoader__.load({ id: '@deepseek-ai/dsh-test-open-before-adoption', factory: () => {
  const module = { exports: {} }
  module.exports.inject = ['sidebarRight']
  module.exports.apply = (ctx) => {
    const state = { calls: 0, accepted: null, error: null }
    state.active = () => ctx.sidebarRight.active()
    state.expanded = () => ctx.sidebarRight.isExpanded()
    window.__openBeforeAdoption = state
    ctx.effect(() => {
      let requested = false
      const unsubscribe = ctx.sidebarRight.mounted.subscribe(() => {
        const session = ctx.sidebarRight.mounted.getSnapshot()
        if (!session || requested) return
        requested = true
        state.calls += 1
        try {
          ctx.sidebarRight.openTab('guide')
          state.accepted = session
        } catch (error) {
          state.error = String(error)
        }
      })
      return () => {
        unsubscribe()
        delete window.__openBeforeAdoption
      }
    }, 'test-open-before-adoption')
  }
  return module.exports
} })
