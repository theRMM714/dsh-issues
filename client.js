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
      worklogHint: 'Record what was actually done, changed, or verified. Append new entries rather than overwriting earlier ones.',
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
      worklogHint: '记录实际做过、改动或验证过的内容；追加新记录，不要覆盖旧记录。',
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
        worklog: issue.worklog ?? '',
        status: issue.status,
      }
    }

    function emptyDraft() {
      return { title: '', topic: '', plan: '', worklog: '', status: 'open' }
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
      return t(fallbackKey, { message: err && err.message ? err.message : String(err) })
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
          setDeleteId(null)
          setDeleteError(null)
          setListNotice(null)
          setNotice(null)
          setSaveError(null)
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
      }

      const leaveDetail = () => {
        viewIdRef.current = null
        setCreating(false)
        setViewId(null)
        setDraft(null)
        setSaveError(null)
        setNotice(null)
        setDiscardAction(null)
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
              worklog: draft.worklog,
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
              worklog: draft.worklog,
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
      const canSave = draft !== null && draft.title.trim() !== '' && (!creating || draft.topic.trim() !== '')
      const cleanDraft = creating ? emptyDraft() : (viewing === null ? null : draftOf(viewing))
      const dirty = draft !== null && cleanDraft !== null && (
        draft.title !== cleanDraft.title
        || draft.topic !== cleanDraft.topic
        || draft.plan !== cleanDraft.plan
        || draft.worklog !== cleanDraft.worklog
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
            h('textarea', {
              id: uid + '-worklog', className: 'dsh-issues-textarea dsh-issues-worklog', rows: 6, value: draft.worklog,
              disabled: saving,
              'aria-describedby': uid + '-worklog-hint',
              onChange: event => setDraft(prev => (prev === null ? prev : { ...prev, worklog: event.target.value })),
            }),
            h('span', { id: uid + '-worklog-hint', className: 'dsh-issues-hint' }, t('worklogHint')),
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
