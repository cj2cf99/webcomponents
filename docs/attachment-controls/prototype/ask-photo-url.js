// 网址弹窗原型。确认后作为 components/photo-upload.js 的导出函数实现。
export function askPhotoURL(container) {
  const doc = container.ownerDocument
  const opener = doc.activeElement
  const dialog = doc.createElement('dialog')
  dialog.className = 'photo-url-dialog'
  dialog.setAttribute('aria-label', '从网址添加图片')
  dialog.innerHTML = '<div class="photo-url-body"><h3>从网址添加图片</h3>' +
    '<label>图片直链<input type="text" inputmode="url" placeholder="https://…" autocomplete="off" autofocus></label>' +
    '<small>跨站读取受限时，请复制图片后粘贴</small><p role="alert" hidden></p>' +
    '<div class="photo-url-actions"><button type="button" data-url="cancel">取消</button>' +
    '<button type="button" class="primary" data-url="add">添加图片</button></div></div>'
  const input = dialog.querySelector('input')
  const alert = dialog.querySelector('[role=alert]')
  let result = null
  const confirm = () => {
    let url
    try { url = new URL(input.value.trim()) } catch {}
    const message = url?.protocol === 'blob:' ? 'blob 是来源网页的临时地址，请复制图片后粘贴'
      : url?.protocol !== 'https:' || url.username || url.password ? '请输入不含账号密码的完整 HTTPS 图片网址' : ''
    if (message) {
      alert.textContent = message
      alert.hidden = false
      input.focus()
      return
    }
    result = url.href
    dialog.close()
  }
  dialog.querySelector('[data-url=cancel]').addEventListener('click', () => dialog.close())
  dialog.querySelector('[data-url=add]').addEventListener('click', confirm)
  input.addEventListener('input', () => { alert.hidden = true })
  // 宿主在表单或 document 上监听这两类事件，弹窗内的操作到此为止；默认行为（含 Esc）保留。
  dialog.addEventListener('paste', event => event.stopPropagation())
  dialog.addEventListener('keydown', event => {
    event.stopPropagation()
    if (event.key !== 'Enter' || event.target !== input) return
    event.preventDefault()
    if (!event.isComposing && event.keyCode !== 229) confirm()
  })
  // 按下和松开都落在弹窗外才算点击外部，框内拖选文字不会误关。
  let outside = false
  dialog.addEventListener('pointerdown', event => { outside = event.target === dialog })
  dialog.addEventListener('click', event => { if (outside && event.target === dialog) dialog.close() })
  container.append(dialog)
  dialog.showModal()
  return new Promise(resolve => dialog.addEventListener('close', () => {
    dialog.remove()
    if (opener?.isConnected) opener.focus()
    resolve(result)
  }, { once: true }))
}
