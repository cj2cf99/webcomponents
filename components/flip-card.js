const tag = 'flip-card'
const faces = ['front', 'back']

const markup = `
<style>
:host { display:block; max-width:100%; perspective:850px; color:#f3faff }
button { width:100%; height:100%; padding:0; border:0; border-radius:var(--flip-radius,14px); background:transparent; color:inherit; font:inherit; text-align:left; cursor:pointer; display:block; position:relative }
button:focus-visible { outline:3px solid var(--flip-accent,#56dbd5); outline-offset:4px }
.turn { display:block; position:absolute; inset:0; transform-style:preserve-3d; transition:transform .38s cubic-bezier(.22,.72,.25,1) }
button[data-face=back] .turn { transform:rotateY(180deg) }
.face { position:absolute; inset:0; display:flex; flex-direction:column; gap:8px; padding:clamp(10px,4%,22px); border:1px solid #8af2e955; border-radius:inherit; box-sizing:border-box; backface-visibility:hidden; background:var(--flip-front,linear-gradient(143deg,#142338,#25445a)) }
.turn { border-radius:inherit }
.back { transform:rotateY(180deg); background:var(--flip-back,linear-gradient(143deg,#133e40,#215057)) }
.label { color:var(--flip-accent,#8af2e9); font:.75rem system-ui }
.text { flex:1; min-height:0; overflow:auto; white-space:pre-wrap; overflow-wrap:anywhere; font:500 1rem/1.5 system-ui }
</style>
<button type="button" data-face="front">
  <span class="turn">
    <span class="face front"><span class="label">问题</span><span class="text"></span></span>
    <span class="face back" inert aria-hidden="true"><span class="label">解答</span><span class="text"></span></span>
  </span>
</button>`

class FlipCard extends HTMLElement {
  #button
  #configured = false

  constructor() {
    super()
    this.attachShadow({ mode: 'open' }).innerHTML = markup
    this.#button = this.shadowRoot.querySelector('button')
    this.#button.addEventListener('click', () => {
      if (this.#configured) this.#show(this.#otherFace(), 'user')
    })
    this.addEventListener('flip-card-request', event => {
      if (event.target !== this) return
      const face = event.detail?.face
      const detail = !this.#configured
        ? { code: 'NOT_CONFIGURED', message: '请先调用 configure 设置问题与解答' }
        : ![...faces, 'toggle'].includes(face)
          ? { code: 'INVALID_FLIP_REQUEST', field: 'detail.face', message: 'detail.face 只接受 front、back 或 toggle' }
          : null
      if (detail) {
        const error = { component: tag, operation: 'flip-card-request', ...detail }
        console.error('[flip-card]', error)
        this.dispatchEvent(new CustomEvent('component-error', { bubbles: true, composed: true, detail: error }))
        return
      }
      this.#show(face === 'toggle' ? this.#otherFace() : face, 'request')
    })
  }

  configure(options) {
    const invalid = (field, expected) => {
      const message = field + ' ' + expected
      const detail = { code: 'INVALID_CONFIG', component: tag, operation: 'configure', field }
      console.error('[flip-card]', { ...detail, message })
      throw Object.assign(new Error(message), detail)
    }
    if (!options || typeof options !== 'object') invalid('options', '必须是对象')
    const { question, answer, width = '100%', height, aspectRatio = '16 / 9', initialFace = 'front' } = options
    for (const [field, value] of [['question', question], ['answer', answer]]) {
      if (typeof value !== 'string' || !value.trim()) invalid(field, '必须是非空文本')
    }
    if (!faces.includes(initialFace)) invalid('initialFace', '只接受 front 或 back')
    for (const [field, property, value] of [['width', 'width', width], ['height', 'height', height],
      ['aspectRatio', 'aspect-ratio', aspectRatio]]) {
      if (value !== undefined && (typeof value !== 'string' || !CSS.supports(property, value))) {
        invalid(field, '必须是有效的 CSS 尺寸')
      }
    }
    this.style.width = width
    this.style.height = height ?? ''
    this.style.aspectRatio = aspectRatio
    this.shadowRoot.querySelector('.front .text').textContent = question
    this.shadowRoot.querySelector('.back .text').textContent = answer
    this.#configured = true
    this.#show(initialFace)
  }

  #show(face, source) {
    const previous = this.#button.dataset.face
    this.#button.dataset.face = face
    for (const side of faces) {
      const element = this.shadowRoot.querySelector('.' + side)
      element.inert = side !== face
      element.setAttribute('aria-hidden', String(element.inert))
    }
    if (source && previous !== face) this.dispatchEvent(new CustomEvent('flip-card-change', {
      detail: { face, source }, bubbles: true, composed: true,
    }))
  }

  #otherFace() { return this.#button.dataset.face === 'front' ? 'back' : 'front' }
}

if (!customElements.get(tag)) customElements.define(tag, FlipCard)
