const tag = 'wipe-slider'

function componentError(code, operation, message, details = {}) {
  const detail = { code, component: tag, operation, ...details }
  console.error('[wipe-slider]', { ...detail, message })
  return Object.assign(new Error(message), detail)
}

function validate(options) {
  const invalid = (field, expected) => {
    throw componentError('INVALID_CONFIG', 'configure', field + ' ' + expected, { field })
  }
  if (!options || typeof options !== 'object') invalid('options', '必须是对象')
  const { width = '100%', height, aspectRatio = '16 / 9', position = 50,
    fit = 'contain', loading = 'lazy', left, right } = options
  for (const [field, property, value] of [['width', 'width', width], ['height', 'height', height],
    ['aspectRatio', 'aspect-ratio', aspectRatio]]) {
    if (value !== undefined && (typeof value !== 'string' || !CSS.supports(property, value))) {
      invalid(field, '必须是有效的 CSS 尺寸')
    }
  }
  if (!Number.isFinite(position) || position < 0 || position > 100) invalid('position', '须在 0 到 100 之间')
  if (!['contain', 'cover'].includes(fit)) invalid('fit', '只接受 contain 或 cover')
  if (!['lazy', 'eager'].includes(loading)) invalid('loading', '只接受 lazy 或 eager')
  const media = {}
  for (const [side, item] of [['left', left], ['right', right]]) {
    if (!['image', 'video'].includes(item?.type)) invalid(side + '.type', '只接受 image 或 video')
    if (item.type === 'image' && typeof item.alt !== 'string') invalid(side + '.alt', '必须是文本')
    for (const field of item.type === 'video' ? ['src', 'poster'] : ['src']) {
      if (field === 'poster' && item[field] === undefined) continue
      let url
      try { if (typeof item[field] === 'string' && item[field].trim()) url = new URL(item[field], document.baseURI) } catch {}
      if (!url || !['https:', 'http:', 'blob:', 'data:'].includes(url.protocol) || url.username || url.password) {
        invalid(side + '.' + field, '必须是有效的媒体地址')
      }
    }
    media[side] = { ...item }
  }
  return { width, height, aspectRatio, position, fit, loading, ...media }
}

function safeSource(source) {
  const url = new URL(source, document.baseURI)
  return ['blob:', 'data:'].includes(url.protocol) ? url.protocol : url.origin + url.pathname
}

const markup = `
<style>
:host { display:block; position:relative; max-width:100%; isolation:isolate; color:#f6fbff }
.stage { position:absolute; inset:0; overflow:hidden; border-radius:var(--wipe-radius, 12px); background:#17222d }
.layer, .layer img, .layer video { position:absolute; inset:0; width:100%; height:100% }
.left { clip-path:inset(0 calc(100% - var(--position)) 0 0) }
.right { clip-path:inset(0 0 0 var(--position)) }
.rule { position:absolute; inset-block:0; left:var(--position); width:2px; transform:translateX(-50%); background:var(--wipe-accent,#6ee7ee); pointer-events:none }
.rule span { position:absolute; top:50%; left:50%; transform:translate(-50%,-50%); display:grid; place-items:center; width:38px; height:32px; border:1px solid currentColor; border-radius:20px; background:#142432; box-shadow:0 2px 12px #0007 }
input { position:absolute; inset:0; width:100%; height:100%; margin:0; opacity:0; cursor:ew-resize; touch-action:pan-y; direction:ltr; writing-mode:horizontal-tb; appearance:none; background:transparent }
input::-webkit-slider-thumb { appearance:none; width:1px; height:32px }
input::-moz-range-thumb { width:1px; height:32px; border:0 }
input:focus-visible + .rule span { outline:3px solid white; outline-offset:3px }
.play, .error button { border:1px solid #ffffff70; border-radius:8px; background:#142432; color:inherit; padding:5px 10px; font:inherit; cursor:pointer }
.play { position:absolute; inset:8px 8px auto auto }
.error { position:absolute; bottom:8px; max-width:46%; display:flex; align-items:center; gap:5px; flex-wrap:wrap; padding:4px 7px; background:#351d2d; border-radius:8px; font:12px system-ui }
.error[data-side=left] { left:8px } .error[data-side=right] { right:8px }
[hidden] { display:none }
</style>
<div class="stage">
  <div class="layer right"></div><div class="layer left"></div>
  <input type="range" aria-label="左侧画面可见比例" min="0" max="100" step="any">
  <div class="rule" aria-hidden="true"><span>↔</span></div>
  <button type="button" class="play" hidden>播放</button>
  <div class="error" data-side="left" hidden><span role="status"></span><button type="button">重试</button></div>
  <div class="error" data-side="right" hidden><span role="status"></span><button type="button">重试</button></div>
</div>`

class WipeSlider extends HTMLElement {
  #options
  #observer
  #media = {}

  constructor() {
    super()
    this.attachShadow({ mode: 'open' }).innerHTML = markup
    const slider = this.shadowRoot.querySelector('input')
    slider.addEventListener('input', () => this.#position())
    slider.addEventListener('change', () => this.dispatchEvent(new CustomEvent('wipe-change', {
      detail: { position: slider.valueAsNumber }, bubbles: true, composed: true,
    })))
    this.shadowRoot.querySelector('.play').addEventListener('click', () => this.#togglePlayback())
    for (const side of ['left', 'right']) {
      this.shadowRoot.querySelector('.error[data-side=' + side + '] button')
        .addEventListener('click', () => this.#loadSide(side))
    }
    this.#position()
  }

  configure(options) {
    const next = validate(options)
    for (const side of ['left', 'right']) {
      this.#media[side]?.pause?.()
      this.shadowRoot.querySelector('.' + side).replaceChildren()
      this.shadowRoot.querySelector('.error[data-side=' + side + ']').hidden = true
    }
    this.#media = {}
    this.#options = next
    this.style.width = next.width
    this.style.height = next.height ?? ''
    this.style.aspectRatio = next.aspectRatio
    this.shadowRoot.querySelector('input').value = next.position
    this.#position()
    this.#updatePlayButton()
    this.#schedule()
  }

  connectedCallback() { this.#schedule() }

  disconnectedCallback() {
    this.#observer?.disconnect()
    this.#observer = undefined
    for (const item of Object.values(this.#media)) item.pause?.()
  }

  #position() {
    const slider = this.shadowRoot.querySelector('input')
    const position = slider.valueAsNumber
    slider.setAttribute('aria-valuetext', '左侧 ' + position + '%')
    this.shadowRoot.querySelector('.stage').style.setProperty('--position', position + '%')
  }

  #schedule() {
    this.#observer?.disconnect()
    this.#observer = undefined
    if (!this.isConnected || !this.#options || this.#media.left) return
    if (this.#options.loading === 'eager') { this.#load(); return }
    const observer = new IntersectionObserver(entries => {
      if (this.#observer !== observer || !entries.some(entry => entry.isIntersecting)) return
      observer.disconnect()
      this.#observer = undefined
      this.#load()
    })
    this.#observer = observer
    observer.observe(this)
  }

  #load() {
    for (const side of ['left', 'right']) this.#loadSide(side)
  }

  #loadSide(side) {
    const item = this.#options[side]
    const layer = this.shadowRoot.querySelector('.' + side)
    this.shadowRoot.querySelector('.error[data-side=' + side + ']').hidden = true
    this.#media[side]?.pause?.()
    const media = document.createElement(item.type === 'image' ? 'img' : 'video')
    this.#media[side] = media
    media.style.objectFit = this.#options.fit
    if (item.type === 'image') media.alt = item.alt
    else {
      media.muted = true
      media.playsInline = true
      media.preload = 'metadata'
      if (item.poster) media.poster = item.poster
      for (const event of ['play', 'pause', 'ended']) media.addEventListener(event, () => this.#updatePlayButton())
    }
    media.addEventListener('error', () => {
      if (this.#media[side] !== media) return
      const mediaErrorCode = media.error?.code
      const reason = ({ 1: '加载已中止', 2: '媒体网络读取失败', 3: '无法解码', 4: '媒体格式或来源不可用' })[mediaErrorCode]
        ?? '浏览器未提供更具体的加载原因'
      this.#report(side, 'MEDIA_LOAD_FAILED', 'load', reason, { mediaErrorCode, hint: '检查地址、格式或网络后重试' })
    })
    layer.replaceChildren(media)
    media.src = item.src
    this.#updatePlayButton()
  }

  #updatePlayButton() {
    const button = this.shadowRoot.querySelector('.play')
    button.hidden = !Object.values(this.#media).some(media => media.tagName === 'VIDEO')
    button.textContent = Object.values(this.#media).some(media => media.paused === false) ? '暂停' : '播放'
  }

  #togglePlayback() {
    const entries = Object.entries(this.#media).filter(([, media]) => media.tagName === 'VIDEO')
    const pause = entries.some(([, media]) => !media.paused)
    for (const [side, media] of entries) {
      if (pause) media.pause()
      else if (!media.error) {
        media.play().catch(error => {
          if (this.#media[side] !== media || error.name === 'AbortError') return
          this.#report(side, 'MEDIA_PLAY_FAILED', 'play', '浏览器拒绝播放', {
            cause: error.name, hint: '请点击重试后重新播放',
          })
        })
      }
    }
  }

  #report(side, code, operation, causeText, details) {
    const item = this.#options[side]
    const label = side === 'left' ? '左侧' : '右侧'
    const kind = item.type === 'video' ? '视频' : '图片'
    const source = safeSource(item.src)
    const message = label + kind + ' ' + source + '：' + causeText
    const box = this.shadowRoot.querySelector('.error[data-side=' + side + ']')
    box.querySelector('span').textContent = label + kind + ' · ' + causeText
    box.hidden = false
    const detail = { code, component: tag, operation, message, side, mediaType: item.type, source, ...details }
    console.error('[wipe-slider]', detail)
    this.dispatchEvent(new CustomEvent('component-error', { bubbles: true, composed: true, detail }))
  }
}

if (!customElements.get(tag)) customElements.define(tag, WipeSlider)
