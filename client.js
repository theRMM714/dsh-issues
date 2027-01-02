window.__ModuleLoader__.load({
  id: 'dsh-issues',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useId, useRef, useState } = React

    const CHANNEL = '/dsh-issues'
    const STATUSES = ['open', 'planned', 'in_progress', 'done', 'dropped']
    const STATUS_KEY = {
      open: 'statusOpen',
      planned: 'statusPlanned',
      in_progress: 'statusInProgress',
      done: 'statusDone',
      dropped: 'statusDropped',
    }

    const en = {
      title: 'Issues',
      guide: 'View and edit issues of this workspace',
      refresh: 'Refresh',
      reload: 'Reload',
      loading: 'Loading issues…',
      empty: 'No issues in this workspace yet. Use “New issue” or ask the agent to record one.',
      workspaceMissing: 'This session is not attached to a workspace, so issues are unavailable.',
      issueCount: '{count} issues',
      newIssue: 'New issue',
      createIssue: 'Create issue',
      created: 'Issue created.',
      back: 'Back to issues',
      issueTitle: 'Title',
      issueTopic: 'Topic',
      issuePlan: 'Plan',
      issueWorklog: 'Work log',
      worklogHint: 'Each entry records one fact about work actually done, changed, or verified. Add a new entry for new work; edit an entry only to correct it.',
      worklogEmpty: 'No work log entries yet.',
      worklogAdd: 'Add entry',
      worklogEntryNew: 'New entry',
      worklogEntryText: 'Entry text',
      worklogEntryEdit: 'Edit',
      worklogEntryDeleteAria: 'Delete entry {id}',
      worklogEntryDeleteConfirm: 'Delete entry {id}? This cannot be undone.',
      worklogEntryAdded: 'Entry added.',
      worklogEntrySaved: 'Entry saved.',
      worklogEntryDeleted: 'Entry deleted.',
      worklogToggleAria: 'Show or hide entry {id}',
      requiredHint: 'Title and topic are required.',
      discardLeave: 'Discard unsaved changes and go back to the list?',
      discardReload: 'Discard unsaved changes and reload?',
      discardChanges: 'Discard changes',
      keepEditing: 'Keep editing',
      issueStatus: 'Status',
      saveIssue: 'Save issue',
      save: 'Save',
      saving: 'Saving…',
      saved: 'Issue saved.',
      updatedAt: 'Updated {time}',
      settings: 'Executor preset',
      settingsHint: 'Subagents created by the issues agent run with this preset. The issues preset itself is not available.',
      presetSaved: 'Executor preset saved.',
      modelSettings: 'Executor model',
      modelSettingsHint: 'Subagents created by the issues agent run with this model and reasoning effort. “Same as issues agent” lets each subagent use the model of the agent that delegated to it.',
      modelInherit: 'Same as issues agent',
      effortLabel: 'Reasoning effort',
      effortDefault: 'Model default',
      modelSaved: 'Executor model saved.',
      modelUnavailable: 'The saved model is not currently offered by any provider; subagents may fail to start until you choose another.',
      modelUnavailableOption: '{provider} / {model} (unavailable)',
      noModels: 'No models are available.',
      errorModelNotFound: 'That model is not available.',
      errorModelEffort: 'That reasoning effort is not supported by the model.',
      delete: 'Delete',
      deleteIssueAria: 'Delete {id}',
      deleteConfirm: 'Delete {id} “{title}”? This cannot be undone.',
      deleting: 'Deleting…',
      deleted: 'Issue deleted.',
      deleteConflict: 'This issue changed elsewhere. Refresh the list and try again.',
      deleteFailed: 'Could not delete: {message}',
      cancel: 'Cancel',
      conflict: 'This issue changed elsewhere. Reload and try again.',
      loadFailed: 'Could not load issues: {message}',
      saveFailed: 'Could not save: {message}',
      errorForbidden: 'Only the owner can access issues.',
      errorNotFound: 'The issue no longer exists. Refresh and try again.',
      errorInvalid: 'Some fields are invalid. Check your input and try again.',
      errorRecursion: 'The issues preset cannot be the executor preset.',
      errorPresetNotFound: 'That preset is not available.',
      statusOpen: 'Discussing',
      statusPlanned: 'Plan agreed',
      statusInProgress: 'In progress',
      statusDone: 'Done',
      statusDropped: 'Dropped',
    }

    const zh = {
      title: '议题',
      guide: '查看并编辑当前工作区的议题',
      refresh: '刷新',
      reload: '重新加载',
      loading: '正在加载议题…',
      empty: '这个工作区还没有议题。点击“新建议题”或让 agent 记录一个。',
      workspaceMissing: '当前会话没有归属任何工作区，无法使用议题。',
      issueCount: '共 {count} 个议题',
      newIssue: '新建议题',
      createIssue: '创建议题',
      created: '议题已创建。',
      back: '返回列表',
      issueTitle: '标题',
      issueTopic: '议题',
      issuePlan: '方案',
      issueWorklog: '工作记录',
      worklogHint: '每条记录只写一件实际做过、改动或验证过的事。新的进展添加新记录；编辑只用于更正。',
      worklogEmpty: '还没有工作记录。',
      worklogAdd: '添加记录',
      worklogEntryNew: '新记录',
      worklogEntryText: '记录内容',
      worklogEntryEdit: '编辑',
      worklogEntryDeleteAria: '删除记录 {id}',
      worklogEntryDeleteConfirm: '删除记录 {id}？此操作不可撤销。',
      worklogEntryAdded: '记录已添加。',
      worklogEntrySaved: '记录已保存。',
      worklogEntryDeleted: '记录已删除。',
      worklogToggleAria: '展开或折叠记录 {id}',
      requiredHint: '标题和议题为必填项。',
      discardLeave: '放弃未保存的修改并返回列表？',
      discardReload: '放弃未保存的修改并重新加载？',
      discardChanges: '放弃修改',
      keepEditing: '继续编辑',
      issueStatus: '状态',
      saveIssue: '保存议题',
      save: '保存',
      saving: '保存中…',
      saved: '议题已保存。',
      updatedAt: '更新于 {time}',
      settings: '执行者预设',
      settingsHint: '议题 agent 创建的子代理使用这个预设运行。议题预设本身不可选。',
      presetSaved: '执行者预设已保存。',
      modelSettings: '执行者模型',
      modelSettingsHint: '议题 agent 创建的子代理使用这个模型与思考强度运行。选择“同议题 agent”时，子代理沿用委派它的 agent 当前使用的模型。',
      modelInherit: '同议题 agent',
      effortLabel: '思考强度',
      effortDefault: '模型默认',
      modelSaved: '执行者模型已保存。',
      modelUnavailable: '已保存的模型当前没有任何 provider 提供；子代理可能无法启动，请改选其他模型。',
      modelUnavailableOption: '{provider} / {model}（不可用）',
      noModels: '当前没有可用模型。',
      errorModelNotFound: '该模型不可用。',
      errorModelEffort: '该模型不支持这个思考强度。',
      delete: '删除',
      deleteIssueAria: '删除 {id}',
      deleteConfirm: '删除 {id}「{title}」？此操作不可撤销。',
      deleting: '删除中…',
      deleted: '议题已删除。',
      deleteConflict: '这个议题在别处被修改过，请刷新列表后再删除。',
      deleteFailed: '删除失败：{message}',
      cancel: '取消',
      conflict: '这个议题在别处被修改过，请重新加载后再试。',
      loadFailed: '加载议题失败：{message}',
      saveFailed: '保存失败：{message}',
      errorForbidden: '只有所有者可以访问议题。',
      errorNotFound: '该议题不存在，请刷新后重试。',
      errorInvalid: '填写内容无效，请检查后重试。',
      errorRecursion: '议题预设不能作为执行者预设。',
      errorPresetNotFound: '该预设不可用。',
      statusOpen: '讨论中',
      statusPlanned: '方案已定',
      statusInProgress: '执行中',
      statusDone: '已完成',
      statusDropped: '已放弃',
    }

    const CSS = [
      '.dsh-issues-panel{display:flex;flex-direction:column;gap:10px;height:100%;min-height:0;padding:12px;box-sizing:border-box;color:var(--dsw-alias-label-primary);font-size:13px;line-height:1.5}',
      '.dsh-issues-panel *{box-sizing:border-box}',
      '.dsh-issues-head{display:flex;align-items:center;justify-content:space-between;gap:8px;flex:none}',
      '.dsh-issues-heading{display:flex;align-items:center;gap:6px;min-width:0}',
      '.dsh-issues-heading strong{font-size:13px;font-weight:500}',
      '.dsh-issues-actions{display:flex;align-items:center;gap:6px;flex:none}',
      '.dsh-issues-body{display:flex;flex-direction:column;gap:10px;min-height:0;flex:1;overflow:auto}',
      '.dsh-issues-section{display:flex;flex-direction:column;gap:8px;padding:10px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1)}',
      '.dsh-issues-section-title{font-weight:500;font-size:13px}',
      '.dsh-issues-row{display:flex;align-items:center;gap:8px;min-width:0}',
      '.dsh-issues-row>.dsh-issues-input{flex:1;min-width:0}',
      '.dsh-issues-list{display:flex;flex-direction:column;border:1px solid var(--dsw-alias-border-l1);border-radius:6px;overflow:hidden}',
      '.dsh-issues-item{display:flex;align-items:center;width:100%;min-width:0;border-bottom:1px solid var(--dsw-alias-border-l1)}',
      '.dsh-issues-item:last-child{border-bottom:0}',
      '.dsh-issues-item:hover{background:var(--dsw-alias-bg-layer-2)}',
      '.dsh-issues-item-open{display:flex;align-items:center;gap:8px;flex:1;min-width:0;padding:7px 4px 7px 8px;border:0;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer}',
      '.dsh-issues-item-delete{flex:none;appearance:none;display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;margin-right:2px;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:16px;line-height:1;cursor:pointer}',
      '.dsh-issues-item-delete:hover{color:var(--dsw-alias-state-error-primary)}',
      '.dsh-issues-item-confirm{gap:6px;flex-wrap:wrap;padding:8px;cursor:default}',
      '.dsh-issues-confirm-text{flex:1;min-width:140px;font-size:12px;overflow-wrap:anywhere}',
      '.dsh-issues-discard{flex:none;display:flex;flex-direction:column;gap:6px;padding:8px;border:1px solid var(--dsw-alias-state-error-primary);border-radius:8px;background:var(--dsw-alias-bg-layer-1)}',
      '.dsh-issues-discard-actions{display:flex;justify-content:flex-end;gap:6px}',
      '.dsh-issues-detail-nav{display:flex;align-items:center}',
      '.dsh-issues-item-id{flex:none;font-size:11px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums;min-width:44px}',
      '.dsh-issues-item-title{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.dsh-issues-pill{flex:none;font-size:11px;line-height:18px;padding:0 6px;border-radius:999px;border:1px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-secondary)}',
      '.dsh-issues-pill[data-status="planned"]{color:var(--dsw-alias-brand-primary)}',
      '.dsh-issues-pill[data-status="in_progress"]{color:var(--dsw-alias-state-warn-primary)}',
      '.dsh-issues-pill[data-status="done"]{color:var(--dsw-alias-state-success-primary)}',
      '.dsh-issues-pill[data-status="dropped"]{color:var(--dsw-alias-state-idle-primary)}',
      '.dsh-issues-field{display:flex;flex-direction:column;gap:4px}',
      '.dsh-issues-label{font-size:12px;color:var(--dsw-alias-label-secondary)}',
      '.dsh-issues-meta{font-size:11px;color:var(--dsw-alias-label-secondary);margin-left:auto}',
      '.dsh-issues-muted,.dsh-issues-hint{font-size:12px;color:var(--dsw-alias-label-secondary)}',
      '.dsh-issues-error{font-size:12px;color:var(--dsw-alias-state-error-primary);white-space:pre-wrap}',
      '.dsh-issues-notice{font-size:12px;color:var(--dsw-alias-state-success-primary)}',
      '.dsh-issues-input,.dsh-issues-textarea{width:100%;border:1px solid var(--dsw-alias-border-l2);border-radius:6px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;padding:6px 8px}',
      '.dsh-issues-textarea{resize:vertical;min-height:64px}',
      '.dsh-issues-worklog{min-height:96px}',
      '.dsh-issues-entries{display:flex;flex-direction:column;border:1px solid var(--dsw-alias-border-l1);border-radius:6px;overflow:hidden}',
      '.dsh-issues-entry{border-bottom:1px solid var(--dsw-alias-border-l1)}',
      '.dsh-issues-entry:last-child{border-bottom:0}',
      '.dsh-issues-entry-head{display:flex;align-items:center;gap:4px;min-width:0;padding-right:2px}',
      '.dsh-issues-entry-actions{display:flex;flex:none;align-items:center}',
      '.dsh-issues-entry-toggle{flex:1;min-width:0;display:flex;align-items:center;gap:8px;padding:7px 0 7px 8px;border:0;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer}',
      '.dsh-issues-entry-id{flex:none;font-size:11px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums;min-width:32px}',
      '.dsh-issues-entry-time{flex:none;font-size:11px;color:var(--dsw-alias-label-secondary)}',
      '.dsh-issues-entry-preview{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.dsh-issues-entry-body{padding:0 10px 8px 8px;white-space:pre-wrap;overflow-wrap:anywhere}',
      '.dsh-issues-entry-editor{display:flex;flex-direction:column;gap:6px;padding:0 8px 8px}',
      '.dsh-issues-entry-confirm{display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:8px}',
      '.dsh-issues-entry-btn{appearance:none;border:0;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;padding:2px 6px;border-radius:4px;cursor:pointer}',
      '.dsh-issues-entry-btn:hover{color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-2)}',
      '.dsh-issues-entry-btn-danger:hover{color:var(--dsw-alias-state-error-primary)}',
      '.dsh-issues-btn{appearance:none;border:1px solid var(--dsw-alias-border-l2);border-radius:6px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;padding:4px 10px;cursor:pointer;white-space:nowrap}',
      '.dsh-issues-btn:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2)}',
      '.dsh-issues-btn:disabled{opacity:.5;cursor:default}',
      '.dsh-issues-btn-primary{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary)}',
      '.dsh-issues-btn-danger{border-color:var(--dsw-alias-state-error-primary);color:var(--dsw-alias-state-error-primary)}',
      '.dsh-issues-panel :is(button,select,input,textarea):focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}',
    ].join('\n')

    function IssuesIcon(props) {
      const size = props && typeof props.size === 'number' ? props.size : 20
      return h('svg', {
        viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor',
        strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true,
      },
        h('circle', { cx: 6, cy: 7, r: 1.5, fill: 'currentColor', stroke: 'none' }),
        h('line', { x1: 11, y1: 7, x2: 19, y2: 7 }),
        h('circle', { cx: 6, cy: 12, r: 1.5, fill: 'currentColor', stroke: 'none' }),
        h('line', { x1: 11, y1: 12, x2: 17, y2: 12 }),
        h('circle', { cx: 6, cy: 17, r: 1.5, fill: 'currentColor', stroke: 'none' }),
        h('line', { x1: 11, y1: 17, x2: 15, y2: 17 }),
      )
    }

    async function callRpc(connection, method, payload, signal) {
      const result = await connection.rpc.call(CHANNEL, method, payload, signal)
      if (result === undefined || result === null || result.ok !== true) {
        const message = result && result.error && result.error.message
          ? result.error.message
          : 'Issues request failed'
        const error = new Error(message)
        error.code = result && result.error ? result.error.code : undefined
        throw error
      }
      return result.value
    }

    function sortIssues(list) {
      return [...list].sort((a, b) => (b.updatedAt - a.updatedAt) || b.id.localeCompare(a.id))
    }

    function draftOf(issue) {
      return {
        title: issue.title,
        topic: issue.topic,
        plan: issue.plan ?? '',
        status: issue.status,
      }
    }

    function emptyDraft() {
      return { title: '', topic: '', plan: '', status: 'open' }
    }

    function formatTime(ms) {
      const date = new Date(ms)
      return Number.isNaN(date.getTime()) ? String(ms) : date.toLocaleString()
    }

    function errorText(t, err, fallbackKey, conflictKey) {
      const code = err && err.code
      if (code === 'issues/forbidden') return t('errorForbidden')
      if (code === 'issues/no-workspace') return t('workspaceMissing')
      if (code === 'issues/not-found') return t('errorNotFound')
      if (code === 'issues/conflict') return t(conflictKey ?? 'conflict')
      if (code === 'issues/invalid') return t('errorInvalid')
      if (code === 'issues/recursion') return t('errorRecursion')
      if (code === 'issues/preset-not-found') return t('errorPresetNotFound')
      if (code === 'issues/model-not-found') return t('errorModelNotFound')
      if (code === 'issues/model-effort-invalid') return t('errorModelEffort')
      return t(fallbackKey, { message: err && err.message ? err.message : String(err) })
    }

    function sameModelRoute(a, b) {
      if (a === null || b === null) return a === b
      return a.provider === b.provider && a.model === b.model && (a.reasoningEffort ?? '') === (b.reasoningEffort ?? '')
    }

    function modelRouteKey(route) {
      return JSON.stringify([route.provider, route.model])
    }

    function IssuesPanel(props) {
      const { sessionId, t, rpc } = props
      const uid = useId()
      const [snapshot, setSnapshot] = useState(null)
      const [loading, setLoading] = useState(false)
      const [error, setError] = useState(null)
      const [viewId, setViewId] = useState(null)
      const [creating, setCreating] = useState(false)
      const [draft, setDraft] = useState(null)
      const [saving, setSaving] = useState(false)
      const [saveError, setSaveError] = useState(null)
      const [notice, setNotice] = useState(null)
      const [executor, setExecutor] = useState('')
      const [savingPreset, setSavingPreset] = useState(false)
      const [presetNotice, setPresetNotice] = useState(null)
      const [modelRoute, setModelRoute] = useState(null)
      const [savingModel, setSavingModel] = useState(false)
      const [modelNotice, setModelNotice] = useState(null)
      // Work-log entries are edited one at a time, outside the issue draft:
      // `expandedEntries === null` means "only the newest entry is expanded".
      const [expandedEntries, setExpandedEntries] = useState(null)
      const [entryEdit, setEntryEdit] = useState(null)
      const [entrySaving, setEntrySaving] = useState(false)
      const [entryError, setEntryError] = useState(null)
      const [entryNotice, setEntryNotice] = useState(null)
      const [deleteEntryId, setDeleteEntryId] = useState(null)
      const resetEntryState = () => {
        setExpandedEntries(null)
        setEntryEdit(null)
        setEntryError(null)
        setEntryNotice(null)
        setDeleteEntryId(null)
      }
      const [deleteId, setDeleteId] = useState(null)
      const [deleting, setDeleting] = useState(false)
      const [deleteError, setDeleteError] = useState(null)
      const [listNotice, setListNotice] = useState(null)
      const [discardAction, setDiscardAction] = useState(null)
      const requestToken = useRef(0)
      const viewIdRef = useRef(null)
      const titleRef = useRef(null)
      const focusTitleRef = useRef(false)
      const tRef = useRef(t)
      tRef.current = t

      const load = useCallback(async (keepView) => {
        const token = ++requestToken.current
        setLoading(true)
        setError(null)
        setDiscardAction(null)
        try {
          const value = await rpc('snapshot', { sessionId })
          if (token !== requestToken.current) return
          const issues = sortIssues(Array.isArray(value.issues) ? value.issues : [])
          const wanted = keepView ? viewIdRef.current : null
          const viewed = wanted !== null ? issues.find(issue => issue.id === wanted) : undefined
          setSnapshot({ ...value, issues })
          setExecutor(value.settings && value.settings.executorPreset ? value.settings.executorPreset : '')
          setModelRoute(value.settings && value.settings.executorModel ? { ...value.settings.executorModel } : null)
          setDeleteId(null)
          setDeleteError(null)
          setListNotice(null)
          setNotice(null)
          setSaveError(null)
          setModelNotice(null)
          resetEntryState()
          if (viewed !== undefined) {
            setCreating(false)
            setViewId(viewIdRef.current)
            setDraft(draftOf(viewed))
          } else {
            viewIdRef.current = null
            setCreating(false)
            setViewId(null)
            setDraft(null)
          }
        } catch (err) {
          if (token !== requestToken.current) return
          setError(errorText(tRef.current, err, 'loadFailed'))
        } finally {
          if (token === requestToken.current) setLoading(false)
        }
      }, [sessionId, rpc])

      useEffect(() => {
        load(false)
      }, [load])

      const openIssue = (id) => {
        const issue = snapshot === null ? undefined : snapshot.issues.find(item => item.id === id)
        if (issue === undefined) return
        viewIdRef.current = id
        setCreating(false)
        setViewId(id)
        setDraft(draftOf(issue))
        setSaveError(null)
        setNotice(null)
        setDeleteId(null)
        setDeleteError(null)
        setListNotice(null)
        focusTitleRef.current = true
        setDiscardAction(null)
        resetEntryState()
      }

      const openCreate = () => {
        viewIdRef.current = null
        setViewId(null)
        setCreating(true)
        setDraft(emptyDraft())
        setSaveError(null)
        setNotice(null)
        setDeleteId(null)
        setDeleteError(null)
        setListNotice(null)
        focusTitleRef.current = true
        setDiscardAction(null)
        resetEntryState()
      }

      const leaveDetail = () => {
        viewIdRef.current = null
        setCreating(false)
        setViewId(null)
        setDraft(null)
        setSaveError(null)
        setNotice(null)
        setDiscardAction(null)
        resetEntryState()
      }

      const saveIssue = async () => {
        if (draft === null || snapshot === null) return
        if (!creating && viewId === null) return
        setDiscardAction(null)
        setSaving(true)
        setSaveError(null)
        setNotice(null)
        try {
          if (creating) {
            const issue = await rpc('createIssue', {
              sessionId,
              title: draft.title,
              topic: draft.topic,
              plan: draft.plan,
              status: draft.status,
            })
            viewIdRef.current = issue.id
            setCreating(false)
            setViewId(issue.id)
            setDraft(draftOf(issue))
            setSnapshot(prev => (prev === null
              ? prev
              : { ...prev, issues: sortIssues([...prev.issues, issue]) }))
            setNotice(t('created'))
            return
          }
          const current = snapshot.issues.find(item => item.id === viewId)
          if (current === undefined) return
          const issue = await rpc('updateIssue', {
            sessionId,
            id: viewId,
            patch: {
              title: draft.title,
              topic: draft.topic,
              plan: draft.plan,
              status: draft.status,
            },
            revision: current.revision,
          })
          setSnapshot(prev => {
            if (prev === null) return prev
            const issues = sortIssues(prev.issues.map(item => (item.id === issue.id ? issue : item)))
            return { ...prev, issues }
          })
          setDraft(draftOf(issue))
          setNotice(t('saved'))
        } catch (err) {
          setSaveError(errorText(t, err, 'saveFailed', 'conflict'))
        } finally {
          setSaving(false)
        }
      }

      const saveExecutor = async () => {
        if (executor === '') return
        setSavingPreset(true)
        setPresetNotice(null)
        try {
          const value = await rpc('setExecutorPreset', { preset: executor })
          setSnapshot(prev => (prev === null ? prev : { ...prev, settings: value }))
          setPresetNotice({ kind: 'ok', text: t('presetSaved') })
        } catch (err) {
          setPresetNotice({ kind: 'error', text: errorText(t, err, 'saveFailed') })
        } finally {
          setSavingPreset(false)
        }
      }

      const saveModel = async () => {
        setSavingModel(true)
        setModelNotice(null)
        try {
          const value = await rpc('setExecutorModel', modelRoute === null ? {} : modelRoute)
          setSnapshot(prev => (prev === null
            ? prev
            : { ...prev, settings: { ...prev.settings, executorModel: value.executorModel } }))
          setModelRoute(value.executorModel === null ? null : { ...value.executorModel })
          setModelNotice({ kind: 'ok', text: t('modelSaved') })
        } catch (err) {
          setModelNotice({ kind: 'error', text: errorText(t, err, 'saveFailed') })
        } finally {
          setSavingModel(false)
        }
      }

      const askDelete = (id) => {
        setDeleteId(id)
        setDeleteError(null)
        setListNotice(null)
      }

      const cancelDelete = () => {
        if (deleting) return
        setDeleteId(null)
        setDeleteError(null)
      }

      const deleteIssue = async (id) => {
        if (snapshot === null) return
        const current = snapshot.issues.find(item => item.id === id)
        setDeleting(true)
        setDeleteError(null)
        setListNotice(null)
        try {
          await rpc('deleteIssue', {
            sessionId,
            id,
            ...(current === undefined ? {} : { revision: current.revision }),
          })
          if (viewIdRef.current === id) {
            viewIdRef.current = null
            setViewId(null)
            setDraft(null)
            setSaveError(null)
            setNotice(null)
          }
          setSnapshot(prev => (prev === null
            ? prev
            : { ...prev, issues: prev.issues.filter(item => item.id !== id) }))
          setDeleteId(null)
          setListNotice(t('deleted'))
        } catch (err) {
          setDeleteError(errorText(t, err, 'deleteFailed', 'deleteConflict'))
        } finally {
          setDeleting(false)
        }
      }

      const viewing = viewId === null || snapshot === null
        ? null
        : (snapshot.issues.find(item => item.id === viewId) || null)
      const inDetail = creating || (viewing !== null && draft !== null)
      const entries = viewing === null ? [] : (Array.isArray(viewing.worklog) ? viewing.worklog : [])
      const defaultOpenEntryIds = () => new Set(entries.length === 0 ? [] : [entries[entries.length - 1].id])
      const entryIsOpen = (entryId) => (expandedEntries === null
        ? defaultOpenEntryIds().has(entryId)
        : expandedEntries.has(entryId))
      const toggleEntry = (entryId) => setExpandedEntries((prev) => {
        const next = prev === null ? defaultOpenEntryIds() : new Set(prev)
        if (next.has(entryId)) next.delete(entryId)
        else next.add(entryId)
        return next
      })
      const expandEntry = (entryId) => setExpandedEntries((prev) => {
        const next = prev === null ? defaultOpenEntryIds() : new Set(prev)
        next.add(entryId)
        return next
      })

      const applyIssue = (issue) => setSnapshot(prev => (prev === null
        ? prev
        : { ...prev, issues: sortIssues(prev.issues.map(item => (item.id === issue.id ? issue : item))) }))

      const startAddEntry = () => {
        setEntryNotice(null)
        setEntryError(null)
        setDeleteEntryId(null)
        setEntryEdit({ entryId: 'new', text: '' })
      }

      const startEditEntry = (entry) => {
        setEntryNotice(null)
        setEntryError(null)
        setDeleteEntryId(null)
        expandEntry(entry.id)
        setEntryEdit({ entryId: entry.id, text: entry.text })
      }

      const cancelEntryEdit = () => {
        if (entrySaving) return
        setEntryEdit(null)
        setEntryError(null)
      }

      const saveEntry = async () => {
        if (entryEdit === null || viewing === null) return
        const text = entryEdit.text.trim()
        if (text === '') return
        setEntrySaving(true)
        setEntryError(null)
        setEntryNotice(null)
        try {
          const issue = entryEdit.entryId === 'new'
            ? await rpc('addWorklogEntry', { sessionId, id: viewing.id, text, revision: viewing.revision })
            : await rpc('updateWorklogEntry', { sessionId, id: viewing.id, entryId: entryEdit.entryId, text, revision: viewing.revision })
          applyIssue(issue)
          const savedId = entryEdit.entryId === 'new' ? issue.worklog[issue.worklog.length - 1].id : entryEdit.entryId
          expandEntry(savedId)
          setEntryEdit(null)
          setEntryNotice(t(entryEdit.entryId === 'new' ? 'worklogEntryAdded' : 'worklogEntrySaved'))
        } catch (err) {
          setEntryError(errorText(t, err, 'saveFailed', 'conflict'))
        } finally {
          setEntrySaving(false)
        }
      }

      const deleteEntry = async (entryId) => {
        if (viewing === null) return
        setEntrySaving(true)
        setEntryError(null)
        setEntryNotice(null)
        try {
          const issue = await rpc('deleteWorklogEntry', { sessionId, id: viewing.id, entryId, revision: viewing.revision })
          applyIssue(issue)
          setDeleteEntryId(null)
          setEntryEdit(prev => (prev !== null && prev.entryId === entryId ? null : prev))
          setExpandedEntries(prev => (prev === null ? null : new Set([...prev].filter(id => id !== entryId))))
          setEntryNotice(t('worklogEntryDeleted'))
        } catch (err) {
          setEntryError(errorText(t, err, 'deleteFailed', 'conflict'))
        } finally {
          setEntrySaving(false)
        }
      }
      const canSave = draft !== null && draft.title.trim() !== '' && (!creating || draft.topic.trim() !== '')
      const cleanDraft = creating ? emptyDraft() : (viewing === null ? null : draftOf(viewing))
      const dirty = draft !== null && cleanDraft !== null && (
        draft.title !== cleanDraft.title
        || draft.topic !== cleanDraft.topic
        || draft.plan !== cleanDraft.plan
        || draft.status !== cleanDraft.status
      )
      const requestLeave = () => {
        if (dirty) {
          setDiscardAction('leave')
          return
        }
        leaveDetail()
      }
      const requestReload = () => {
        if (dirty) {
          setDiscardAction('reload')
          return
        }
        load(true)
      }
      const confirmDiscard = () => {
        const action = discardAction
        setDiscardAction(null)
        if (action === 'leave') leaveDetail()
        else if (action === 'reload') load(true)
      }
      const cancelDiscard = () => {
        setDiscardAction(null)
        focusTitleRef.current = true
      }

      useEffect(() => {
        if (focusTitleRef.current && titleRef.current && typeof titleRef.current.focus === 'function') {
          focusTitleRef.current = false
          titleRef.current.focus()
        }
      })

      const presets = snapshot !== null && Array.isArray(snapshot.presets) ? snapshot.presets : []
      const options = presets.slice()
      if (executor !== '' && !options.some(preset => preset.id === executor)) {
        options.unshift({ id: executor, name: executor, description: '' })
      }
      const savedExecutor = snapshot !== null && snapshot.settings ? snapshot.settings.executorPreset : ''

      const renderExecutorSection = () => h('div', { className: 'dsh-issues-section' },
        h('label', { className: 'dsh-issues-section-title', htmlFor: uid + '-executor' }, t('settings')),
        h('div', { className: 'dsh-issues-row' },
          h('select', {
            id: uid + '-executor', className: 'dsh-issues-input', value: executor,
            onChange: event => setExecutor(event.target.value),
          }, options.map(preset => h('option', { key: preset.id, value: preset.id },
            preset.name && preset.name !== preset.id ? `${preset.name} (${preset.id})` : preset.id))),
          h('button', {
            type: 'button', className: 'dsh-issues-btn',
            disabled: savingPreset || executor === '' || executor === savedExecutor,
            onClick: saveExecutor,
          }, savingPreset ? t('saving') : t('save')),
        ),
        h('div', { className: 'dsh-issues-hint' }, t('settingsHint')),
        presetNotice !== null
          ? h('div', {
            className: presetNotice.kind === 'ok' ? 'dsh-issues-notice' : 'dsh-issues-error',
            role: presetNotice.kind === 'ok' ? 'status' : 'alert',
          }, presetNotice.text)
          : null,
      )

      const modelGroups = snapshot !== null && Array.isArray(snapshot.models) ? snapshot.models : []
      const savedModel = snapshot !== null && snapshot.settings && snapshot.settings.executorModel
        ? snapshot.settings.executorModel
        : null
      const catalogEntryOf = (route) => {
        if (route === null) return null
        const group = modelGroups.find(candidate => candidate.provider === route.provider)
        if (group === undefined) return null
        return group.models.find(entry => entry.id === route.model) ?? null
      }
      const draftEntry = catalogEntryOf(modelRoute)
      const savedModelMissing = catalogEntryOf(savedModel) === null
      const effortChoices = draftEntry !== null && Array.isArray(draftEntry.efforts) ? draftEntry.efforts.slice() : []
      if (modelRoute !== null && modelRoute.reasoningEffort !== undefined
        && !effortChoices.some(effort => effort.id === modelRoute.reasoningEffort)) {
        // Keep a saved effort selectable when its model is not in the catalog or no longer advertises it.
        effortChoices.push({ id: modelRoute.reasoningEffort, name: modelRoute.reasoningEffort })
      }

      const renderModelSection = () => h('div', { className: 'dsh-issues-section' },
        h('label', { className: 'dsh-issues-section-title', htmlFor: uid + '-model' }, t('modelSettings')),
        h('div', { className: 'dsh-issues-row' },
          h('select', {
            id: uid + '-model', className: 'dsh-issues-input', disabled: savingModel,
            value: modelRoute === null ? '' : modelRouteKey(modelRoute),
            onChange: (event) => {
              const raw = event.target.value
              setModelNotice(null)
              if (raw === '') {
                setModelRoute(null)
                return
              }
              const [provider, model] = JSON.parse(raw)
              setModelRoute({ provider, model })
            },
          },
            h('option', { value: '' }, t('modelInherit')),
            savedModel !== null && savedModelMissing
              ? h('option', { value: modelRouteKey(savedModel) },
                t('modelUnavailableOption', { provider: savedModel.provider, model: savedModel.model }))
              : null,
            modelGroups.map(group => h('optgroup', {
              key: group.provider, label: group.providerName, disabled: group.unavailable === true,
            }, group.models.map(entry => h('option', {
              key: entry.id, value: JSON.stringify([group.provider, entry.id]),
            }, entry.name && entry.name !== entry.id ? `${entry.name} (${entry.id})` : entry.id)))),
          ),
        ),
        h('div', { className: 'dsh-issues-row' },
          h('label', { className: 'dsh-issues-label', htmlFor: uid + '-effort' }, t('effortLabel')),
          h('select', {
            id: uid + '-effort', className: 'dsh-issues-input',
            disabled: savingModel || modelRoute === null || effortChoices.length === 0,
            value: modelRoute !== null && modelRoute.reasoningEffort !== undefined ? modelRoute.reasoningEffort : '',
            onChange: (event) => {
              const effort = event.target.value
              setModelNotice(null)
              setModelRoute(prev => (prev === null
                ? prev
                : { ...prev, ...(effort === '' ? { reasoningEffort: undefined } : { reasoningEffort: effort }) }))
            },
          },
            h('option', { value: '' }, t('effortDefault')),
            effortChoices.map(effort => h('option', { key: effort.id, value: effort.id },
              effort.name && effort.name !== effort.id ? `${effort.name} (${effort.id})` : effort.id)),
          ),
        ),
        h('div', { className: 'dsh-issues-row' },
          h('button', {
            type: 'button', className: 'dsh-issues-btn',
            disabled: savingModel || sameModelRoute(modelRoute, savedModel),
            onClick: saveModel,
          }, savingModel ? t('saving') : t('save')),
        ),
        h('div', { className: 'dsh-issues-hint' }, t('modelSettingsHint')),
        savedModel !== null && savedModelMissing
          ? h('div', { className: 'dsh-issues-error', role: 'alert' }, t('modelUnavailable'))
          : null,
        modelGroups.length === 0 ? h('div', { className: 'dsh-issues-muted' }, t('noModels')) : null,
        modelNotice !== null
          ? h('div', {
            className: modelNotice.kind === 'ok' ? 'dsh-issues-notice' : 'dsh-issues-error',
            role: modelNotice.kind === 'ok' ? 'status' : 'alert',
          }, modelNotice.text)
          : null,
      )

      const renderIssueRow = (item) => {
        if (deleteId === item.id) {
          const confirmText = t('deleteConfirm', { id: item.id, title: item.title })
          return h('div', {
            key: item.id, className: 'dsh-issues-item dsh-issues-item-confirm',
            role: 'alertdialog', 'aria-label': confirmText,
          },
            h('span', { className: 'dsh-issues-confirm-text' }, confirmText),
            h('button', {
              type: 'button', className: 'dsh-issues-btn dsh-issues-btn-danger', disabled: deleting,
              onClick: () => deleteIssue(item.id),
            }, deleting ? t('deleting') : t('delete')),
            h('button', {
              type: 'button', className: 'dsh-issues-btn', disabled: deleting, autoFocus: true,
              onClick: cancelDelete,
            }, t('cancel')),
          )
        }
        return h('div', { key: item.id, className: 'dsh-issues-item' },
          h('button', {
            type: 'button', className: 'dsh-issues-item-open',
            onClick: () => openIssue(item.id),
          },
            h('span', { className: 'dsh-issues-item-id' }, item.id),
            h('span', { className: 'dsh-issues-item-title' }, item.title),
            h('span', { className: 'dsh-issues-pill', 'data-status': item.status },
              t(STATUS_KEY[item.status] || 'statusOpen')),
          ),
          h('button', {
            type: 'button', className: 'dsh-issues-item-delete',
            'aria-label': t('deleteIssueAria', { id: item.id }),
            title: t('delete'),
            onClick: () => askDelete(item.id),
          }, '×'),
        )
      }

      const renderMain = () => h('div', { className: 'dsh-issues-body' },
        renderExecutorSection(),
        renderModelSection(),
        h('div', { className: 'dsh-issues-section' },
          h('div', { className: 'dsh-issues-row' },
            h('strong', { className: 'dsh-issues-section-title' }, snapshot.workspace.title),
            h('span', { className: 'dsh-issues-meta' }, t('issueCount', { count: snapshot.issues.length })),
          ),
          listNotice !== null ? h('div', { className: 'dsh-issues-notice', role: 'status' }, listNotice) : null,
          deleteError !== null ? h('div', { className: 'dsh-issues-error', role: 'alert' }, deleteError) : null,
          snapshot.issues.length === 0
            ? h('div', { className: 'dsh-issues-muted' }, t('empty'))
            : h('div', { className: 'dsh-issues-list' }, snapshot.issues.map(renderIssueRow)),
        ),
      )

      const renderEntry = (entry) => {
        const open = entryIsOpen(entry.id)
        const editing = entryEdit !== null && entryEdit.entryId === entry.id
        if (deleteEntryId === entry.id) {
          const confirmText = t('worklogEntryDeleteConfirm', { id: entry.id })
          return h('div', {
            key: entry.id, className: 'dsh-issues-entry dsh-issues-entry-confirm',
            role: 'alertdialog', 'aria-label': confirmText,
          },
            h('span', { className: 'dsh-issues-confirm-text' }, confirmText),
            h('button', {
              type: 'button', className: 'dsh-issues-btn dsh-issues-btn-danger', disabled: entrySaving,
              onClick: () => deleteEntry(entry.id),
            }, entrySaving ? t('deleting') : t('delete')),
            h('button', {
              type: 'button', className: 'dsh-issues-btn', disabled: entrySaving, autoFocus: true,
              onClick: () => setDeleteEntryId(null),
            }, t('cancel')),
          )
        }
        return h('div', { key: entry.id, className: 'dsh-issues-entry' },
          h('div', { className: 'dsh-issues-entry-head' },
            h('button', {
              type: 'button', className: 'dsh-issues-entry-toggle',
              'aria-expanded': open ? 'true' : 'false',
              'aria-label': t('worklogToggleAria', { id: entry.id }), onClick: () => toggleEntry(entry.id),
            },
              h('span', { className: 'dsh-issues-entry-id' }, entry.id),
              h('span', { className: 'dsh-issues-entry-time' }, formatTime(entry.updatedAt)),
              h('span', { className: 'dsh-issues-entry-preview' }, entry.text.split('\n')[0]),
            ),
            h('div', { className: 'dsh-issues-entry-actions' },
              h('button', {
                type: 'button', className: 'dsh-issues-entry-btn', disabled: entrySaving, onClick: () => startEditEntry(entry),
              }, t('worklogEntryEdit')),
              h('button', {
                type: 'button', className: 'dsh-issues-entry-btn dsh-issues-entry-btn-danger', disabled: entrySaving,
                'aria-label': t('worklogEntryDeleteAria', { id: entry.id }), title: t('delete'),
                onClick: () => { setEntryNotice(null); setEntryError(null); setDeleteEntryId(entry.id) },
              }, '×'),
            ),
          ),
          editing
            ? h('div', { className: 'dsh-issues-entry-editor' },
              h('textarea', {
                className: 'dsh-issues-textarea dsh-issues-worklog', rows: 4, value: entryEdit.text, disabled: entrySaving,
                'aria-label': t('worklogEntryText'),
                onChange: event => setEntryEdit(prev => (prev === null ? prev : { ...prev, text: event.target.value })),
              }),
              h('div', { className: 'dsh-issues-row' },
                h('button', {
                  type: 'button', className: 'dsh-issues-btn dsh-issues-btn-primary',
                  disabled: entrySaving || entryEdit.text.trim() === '', onClick: saveEntry,
                }, entrySaving ? t('saving') : t('save')),
                h('button', { type: 'button', className: 'dsh-issues-btn', disabled: entrySaving, onClick: cancelEntryEdit }, t('cancel')),
              ),
            )
            : (open ? h('div', { className: 'dsh-issues-entry-body' }, entry.text) : null),
        )
      }
      const renderDetail = () => h('div', { className: 'dsh-issues-body' },
        h('div', { className: 'dsh-issues-section' },
          h('div', { className: 'dsh-issues-detail-nav' },
            h('button', {
              type: 'button', className: 'dsh-issues-btn', disabled: saving, onClick: requestLeave,
            }, '← ' + t('back')),
          ),
          h('div', { className: 'dsh-issues-row' },
            h('strong', { className: 'dsh-issues-section-title' }, creating ? t('newIssue') : viewing.id),
            creating
              ? null
              : h('span', { className: 'dsh-issues-meta' }, t('updatedAt', { time: formatTime(viewing.updatedAt) })),
          ),
          h('label', { className: 'dsh-issues-field', htmlFor: uid + '-title' },
            h('span', { className: 'dsh-issues-label' }, t('issueTitle') + (creating ? ' *' : '')),
            h('input', {
              id: uid + '-title', className: 'dsh-issues-input', type: 'text', value: draft.title,
              ref: titleRef, disabled: saving, 'aria-required': creating ? 'true' : undefined,
              onChange: event => setDraft(prev => (prev === null ? prev : { ...prev, title: event.target.value })),
            }),
          ),
          h('label', { className: 'dsh-issues-field', htmlFor: uid + '-topic' },
            h('span', { className: 'dsh-issues-label' }, t('issueTopic') + (creating ? ' *' : '')),
            h('textarea', {
              id: uid + '-topic', className: 'dsh-issues-textarea', rows: 4, value: draft.topic,
              disabled: saving, 'aria-required': creating ? 'true' : undefined,
              onChange: event => setDraft(prev => (prev === null ? prev : { ...prev, topic: event.target.value })),
            }),
          ),
          h('label', { className: 'dsh-issues-field', htmlFor: uid + '-plan' },
            h('span', { className: 'dsh-issues-label' }, t('issuePlan')),
            h('textarea', {
              id: uid + '-plan', className: 'dsh-issues-textarea', rows: 4, value: draft.plan,
              disabled: saving,
              onChange: event => setDraft(prev => (prev === null ? prev : { ...prev, plan: event.target.value })),
            }),
          ),
          h('div', { className: 'dsh-issues-field' },
            h('label', { className: 'dsh-issues-label', htmlFor: uid + '-worklog' }, t('issueWorklog')),
            entries.length === 0
              ? h('div', { className: 'dsh-issues-muted' }, t('worklogEmpty'))
              : h('div', { className: 'dsh-issues-entries' }, entries.map(renderEntry)),
            entryEdit !== null && entryEdit.entryId === 'new'
              ? h('div', { className: 'dsh-issues-entry-editor' },
                h('label', { className: 'dsh-issues-label', htmlFor: uid + '-worklog-new' }, t('worklogEntryNew')),
                h('textarea', {
                  id: uid + '-worklog-new', className: 'dsh-issues-textarea dsh-issues-worklog', rows: 4,
                  value: entryEdit.text, disabled: entrySaving, autoFocus: true,
                  onChange: event => setEntryEdit(prev => (prev === null ? prev : { ...prev, text: event.target.value })),
                }),
                h('div', { className: 'dsh-issues-row' },
                  h('button', {
                    type: 'button', className: 'dsh-issues-btn dsh-issues-btn-primary',
                    disabled: entrySaving || entryEdit.text.trim() === '', onClick: saveEntry,
                  }, entrySaving ? t('saving') : t('save')),
                  h('button', { type: 'button', className: 'dsh-issues-btn', disabled: entrySaving, onClick: cancelEntryEdit }, t('cancel')),
                ),
              )
              : null,
            entryEdit === null
              ? h('div', { className: 'dsh-issues-row' },
                h('button', {
                  type: 'button', className: 'dsh-issues-btn', disabled: saving || entrySaving, onClick: startAddEntry,
                }, '+ ' + t('worklogAdd')),
              )
              : null,
            h('span', { id: uid + '-worklog-hint', className: 'dsh-issues-hint' }, t('worklogHint')),
            entryError !== null ? h('div', { className: 'dsh-issues-error', role: 'alert' }, entryError) : null,
            entryNotice !== null ? h('div', { className: 'dsh-issues-notice', role: 'status' }, entryNotice) : null,
          ),
          h('label', { className: 'dsh-issues-field', htmlFor: uid + '-status' },
            h('span', { className: 'dsh-issues-label' }, t('issueStatus')),
            h('select', {
              id: uid + '-status', className: 'dsh-issues-input', value: draft.status, disabled: saving,
              onChange: event => setDraft(prev => (prev === null ? prev : { ...prev, status: event.target.value })),
            }, STATUSES.map(status => h('option', { key: status, value: status }, t(STATUS_KEY[status])))),
          ),
          creating ? h('div', { className: 'dsh-issues-hint' }, t('requiredHint')) : null,
          saveError !== null ? h('div', { className: 'dsh-issues-error', role: 'alert' }, saveError) : null,
          notice !== null ? h('div', { className: 'dsh-issues-notice', role: 'status' }, notice) : null,
          h('div', { className: 'dsh-issues-row' },
            h('button', {
              type: 'button', className: 'dsh-issues-btn dsh-issues-btn-primary',
              disabled: saving || !canSave, onClick: saveIssue,
            }, saving ? t('saving') : (creating ? t('createIssue') : t('saveIssue'))),
            creating
              ? null
              : h('button', {
                type: 'button', className: 'dsh-issues-btn', disabled: saving,
                onClick: requestReload,
              }, t('reload')),
          ),
        ),
      )

      return h('div', { className: 'dsh-issues-panel' },
        h('style', null, CSS),
        h('div', { className: 'dsh-issues-head' },
          h('div', { className: 'dsh-issues-heading' },
            h(IssuesIcon, { size: 16 }),
            h('strong', null, t('title')),
          ),
          h('div', { className: 'dsh-issues-actions' },
            snapshot !== null && snapshot.workspace !== null && !inDetail
              ? h('button', {
                type: 'button', className: 'dsh-issues-btn dsh-issues-btn-primary',
                disabled: loading || saving || deleting,
                onClick: openCreate,
              }, '+ ' + t('newIssue'))
              : null,
            h('button', {
              type: 'button', className: 'dsh-issues-btn',
              disabled: loading || saving || deleting || creating,
              onClick: requestReload,
            }, t('refresh')),
          ),
        ),
        error !== null ? h('div', { className: 'dsh-issues-error', role: 'alert' }, error) : null,
        loading && snapshot === null ? h('div', { className: 'dsh-issues-muted' }, t('loading')) : null,
        snapshot !== null && snapshot.workspace === null
          ? h('div', { className: 'dsh-issues-muted' }, t('workspaceMissing'))
          : null,
        snapshot !== null && snapshot.workspace !== null
          ? (inDetail ? renderDetail() : renderMain())
          : null,
        discardAction !== null
          ? h('div', {
            className: 'dsh-issues-discard',
            role: 'alertdialog',
            'aria-label': discardAction === 'leave' ? t('discardLeave') : t('discardReload'),
          },
            h('div', { className: 'dsh-issues-confirm-text' },
              discardAction === 'leave' ? t('discardLeave') : t('discardReload')),
            h('div', { className: 'dsh-issues-discard-actions' },
              h('button', {
                type: 'button', className: 'dsh-issues-btn', autoFocus: true,
                onClick: cancelDiscard,
              }, t('keepEditing')),
              h('button', {
                type: 'button', className: 'dsh-issues-btn dsh-issues-btn-danger',
                onClick: confirmDiscard,
              }, t('discardChanges')),
            ),
          )
          : null,
      )
    }

    return {
      inject: ['slots', 'locale', 'sidebarRightTabs', 'connection', 'inputTriggers'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register('issues', { en, zh }), 'dsh-issues: labels')
        const t = ctx.locale.bind('issues')
        const connection = ctx.get('connection')
        const rpc = (method, payload, signal) => callRpc(connection, method, payload, signal)

        ctx.effect(() => ctx.sidebarRightTabs.register({
          id: 'dsh-issues',
          kind: 'issues',
          priority: 'extension',
          title: () => t('title'),
          guide: [{
            id: 'issues',
            order: 60,
            title: () => t('title'),
            description: () => t('guide'),
            icon: IssuesIcon,
          }],
        }), 'dsh-issues: sidebar page')

        ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({
          name: 'sidebar.right.pane.tab',
          key: 'dsh-issues',
          locale: 'issues',
          inject: () => ({ rpc }),
        }, IssuesPanel))

        const inputTriggers = ctx.get('inputTriggers')
        if (inputTriggers === undefined) return
        ctx.effect(() => inputTriggers.registerSource({
          trigger: '@',
          name: 'issues',
          order: 20,
          async candidates(session, req) {
            if (session === undefined || typeof session.sessionId !== 'string') return []
            try {
              const value = await rpc('candidates', {
                sessionId: session.sessionId,
                query: req && typeof req.query === 'string' ? req.query : '',
              }, req ? req.signal : undefined)
              return (Array.isArray(value) ? value : []).map(item => ({
                name: item.id,
                label: item.title,
                description: t(STATUS_KEY[item.status] || 'statusOpen'),
                value: item.id,
              }))
            } catch {
              return []
            }
          },
          onPick(pick) {
            if (pick === undefined || pick.action !== 'pick') return undefined
            const id = pick.candidate ? pick.candidate.value : undefined
            if (typeof id !== 'string' || id === '') return undefined
            return { text: `@issue:${id} ` }
          },
        }), 'dsh-issues: @ source')
      },
    }
  },
})
