const tag = 'txt-upload'

function failure(code, message, details = {}) {
  const detail = { code, component: tag, operation: 'uploadSelected', ...details }
  console.error('[txt-upload]', { ...detail, message })
  return Object.assign(new Error(message), detail)
}

class TxtUpload extends HTMLElement {
  #endpoint
  #attempt
  #busy = false

  #input
  #statusLine
  #choose
  #selected
  #clear

  connectedCallback() {
    const doc = this.ownerDocument
    if (!doc.querySelector('style[data-txt-upload-display]')) {
      const style = doc.createElement('style')
      style.dataset.txtUploadDisplay = ''
      style.textContent = ':where(txt-upload:not([hidden])){display:block}'
      const head = doc.head ?? doc.documentElement
      head.prepend(style)
    }
    this.#initialize()
  }

  #initialize() {
    if (this.#input) return
    this.innerHTML = '<div class="row attach-txt"><button type="button" class="txt-choose" disabled>附加 TXT</button>' +
      '<input type="file" accept=".txt" hidden disabled><span class="attach-file" hidden><span class="attach-name"></span>' +
      '<button type="button" class="txt-clear attach-remove" aria-label="移除已选 TXT">×</button></span></div>' +
      '<small role="status" hidden></small>'
    this.#input = this.querySelector('input')
    this.#statusLine = this.querySelector('small')
    this.#choose = this.querySelector('.txt-choose')
    this.#selected = this.querySelector('.attach-file')
    this.#clear = this.querySelector('.txt-clear')
    this.#choose.addEventListener('click', () => this.#input.click())
    this.#clear.addEventListener('click', () => {
      this.reset()
      this.#announceSelection()
    })
    this.#input.addEventListener('change', () => {
      this.#attempt = undefined
      this.#status('')
      this.#showSelection()
      this.#announceSelection()
    })
  }

  #showSelection() {
    const name = this.#input.files[0]?.name ?? ''
    const label = this.#selected.firstElementChild
    label.textContent = name
    label.title = name
    this.#selected.hidden = !name
  }

  #announceSelection() {
    this.dispatchEvent(new CustomEvent('txt-selection-change', {
      detail: { name: this.#input.files[0]?.name ?? null }, bubbles: true, composed: true,
    }))
  }

  #enable() {
    const disabled = this.#busy || !this.#endpoint
    for (const control of [this.#input, this.#choose, this.#clear]) control.disabled = disabled
  }

  configure(options) {
    const endpoint = options?.endpoint
    if (typeof endpoint !== 'function') throw failure('INVALID_CONFIG', 'endpoint 必须是接收记录编号的函数', {
      field: 'endpoint', operation: 'configure',
    })
    if (this.#busy) throw failure('UPLOAD_IN_PROGRESS', '请等本次 TXT 上传结束后再修改配置', { operation: 'configure' })
    this.#initialize()
    this.#endpoint = endpoint
    this.#enable()
  }

  reset() {
    if (this.#busy) throw failure('UPLOAD_IN_PROGRESS', '请等本次 TXT 上传结束后再清空', { operation: 'reset' })
    this.#attempt = undefined
    this.#initialize()
    this.#input.value = ''
    this.#showSelection()
    this.#status('')
  }

  async uploadSelected(recordId) {
    this.#initialize()
    const input = this.#input
    const file = input.files[0]
    if (!file) return null
    const fileName = file.name
    if (this.#busy) throw failure('UPLOAD_IN_PROGRESS', 'TXT 正在上传', { fileName })
    const details = { fileName }
    try {
      if (!/\.txt$/iu.test(fileName)) throw failure('INVALID_TXT_FILE', '请选择 .txt 文件', details)
      if (typeof recordId !== 'string' || !recordId.trim()) {
        throw failure('MISSING_RECORD_ID', '请先保存记录，再上传 TXT', { ...details, field: 'recordId' })
      }
      if (!this.#endpoint) throw failure('INVALID_CONFIG', '请先配置附件上传入口', { ...details, field: 'endpoint' })
      let url
      try {
        const address = this.#endpoint(recordId)
        if (typeof address !== 'string' || !address.trim()) throw new TypeError('地址须为非空文本')
        url = new URL(address, document.baseURI)
      }
      catch (error) { throw failure('INVALID_UPLOAD_ENDPOINT', '附件上传地址无法解析', { ...details, cause: error.name }) }
      if (!['http:', 'https:'].includes(url.protocol) || url.origin !== location.origin || url.username || url.password) {
        throw failure('INVALID_UPLOAD_ENDPOINT', 'TXT 上传地址须为同源 HTTP(S) 地址', details)
      }
      if (this.#attempt?.file !== file || this.#attempt.recordId !== recordId || this.#attempt.url !== url.href) {
        if (typeof crypto.randomUUID !== 'function') {
          throw failure('UPLOAD_REQUIRES_SECURE_CONTEXT', '请用 HTTPS 或 localhost 打开页面再上传 TXT', details)
        }
        this.#attempt = { file, recordId, url: url.href, uploadId: crypto.randomUUID() }
      }
      const attempt = this.#attempt
      if (attempt.result) return attempt.result
      this.#busy = true
      this.#enable()
      this.#status('正在上传 ' + fileName)
      const body = new FormData()
      body.set('file', file)
      body.set('uploadId', attempt.uploadId)
      let response
      try { response = await fetch(url, { method: 'POST', headers: { Accept: 'application/json' }, body }) }
      catch (error) {
        throw failure('TXT_NETWORK_FAILED', 'TXT 上传响应未确认，可重试同一附件', { ...details, cause: error.name })
      }
      let result
      try { result = await response.json() } catch {}
      if (!response.ok) {
        throw failure('TXT_UPLOAD_FAILED', typeof result?.error === 'string' ? result.error : 'TXT 上传被服务拒绝', {
          ...details, status: response.status, hint: '修正问题后，用当前选择重试',
        })
      }
      if (!result || ![result.id, result.name, result.url].every(value => typeof value === 'string' && value.trim())) {
        throw failure('INVALID_TXT_RESPONSE', '上传返回缺少 id、name 或 url，状态待核实', {
          ...details, status: response.status, hint: '按原记录和文件重试',
        })
      }
      attempt.result = result
      this.#status('已添加 ' + fileName)
      return result
    } catch (error) {
      this.#status(fileName + ' · ' + (error.status ? 'HTTP ' + error.status + ' · ' : '') + error.message)
      throw error
    } finally {
      this.#busy = false
      this.#enable()
    }
  }

  #status(message) {
    this.#statusLine.textContent = message
    this.#statusLine.hidden = !message
  }
}

if (!customElements.get(tag)) customElements.define(tag, TxtUpload)
