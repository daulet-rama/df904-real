import './style.css'
import {
  createIcons,
  Columns2,
  ChevronsLeftRight,
  Box,
  Engine,
  Layers,
  SlidersHorizontal,
  CircleHelp,
  Maximize,
  Minimize,
  X,
  Plus,
  Minus,
  Scan,
  Rotate3D,
  ChevronRight,
  ChevronLeft,
  ArrowLeft,
  ArrowUpRight,
  CircleDot,
  LayoutGrid,
  Search,
  MousePointerClick,
  ZoomIn,
  Play,
  Pause,
  ChevronUp,
  BookOpen,
} from 'lucide'
import { parts, specs } from './catalog'
import { viewer } from './scene'
const $ = (s) => document.querySelector(s)
const icons = {
  Columns2,
  ChevronsLeftRight,
  Box,
  Engine,
  Layers,
  SlidersHorizontal,
  CircleHelp,
  Maximize,
  Minimize,
  X,
  Plus,
  Minus,
  Scan,
  Rotate3D,
  ChevronRight,
  ChevronLeft,
  ArrowLeft,
  ArrowUpRight,
  CircleDot,
  LayoutGrid,
  Search,
  MousePointerClick,
  ZoomIn,
  Play,
  Pause,
  ChevronUp,
  BookOpen,
}
const icon = (n) => '<i data-lucide="' + n + '"></i>'
const paint = () => createIcons({ icons, attrs: { 'stroke-width': 1.8, 'aria-hidden': 'true' } })
const button = (action, ic, title, cls = 'tool') =>
  `<button class="${cls}" data-action="${action}" title="${title}" aria-label="${title}">${icon(ic)}</button>`
const nav = (key, ic, title) => `<button data-mode="${key}">${icon(ic)}${title}</button>`
const features = Object.keys(parts)
const state = {
  mode: 'overview',
  detail: null,
  split: false,
  amount: 0.88,
  auto: false,
  marks: true,
  fan: false,
  compare: false,
}
let scene,
  history = [],
  failed = false
const app = $('#app')
app.insertAdjacentHTML(
  'beforeend',
  `
 <div id="hotspots"></div>
 <div id="comparison" hidden>
   <div class="divider"></div>
   <div class="compare-labels"><span>V1 · Исходная</span><span>V2 · Meshy</span></div>
   <div class="knob">${icon('chevrons-left-right')}</div>
   <input id="wipe" type="range" aria-label="Граница между первой и второй версиями" min="0" max="1000" value="550">
 </div>
 <header>
  <a class="brand" href="https://kazkioti.kz/ru" target="_blank" rel="noopener" aria-label="Перейти на сайт KAZKIOTI"><img src="./kazkioti.png" alt="KAZKIOTI"></a>
  <nav aria-label="Режим просмотра">${nav('overview', 'box', 'Обзор')}${nav('engine', 'engine', 'Под капотом')}${nav('explode', 'layers', 'Разборка')}</nav>
  <div class="aux"><button class="specs pill" data-action="spec" aria-label="Характеристики">${icon('sliders-horizontal')}<span>Характеристики</span></button>${button('help', 'circle-help', 'Управление', 'round pill')}</div>
 </header>
 <section id="info" aria-live="polite"></section>
 <section id="detail" hidden></section>
 <div id="loader" role="status"><span>Загрузка модели</span><progress value="0" max="1"></progress></div>
 <footer>
  <button class="catalog" aria-label="Каталог узлов" data-action="catalog">${icon('layout-grid')}<span>Каталог узлов</span>${icon('chevron-up')}</button>
  <div class="dock pill" role="group" aria-label="Управление моделью">
  ${button('out', 'minus', 'Отдалить')}${button('in', 'plus', 'Приблизить')}<i class="line"></i>
  ${button('reset', 'scan', 'Исходный ракурс')}${button('marks', 'circle-dot', 'Скрыть метки')}
  <i class="line"></i>${button('fullscreen', 'maximize', 'Во весь экран')}
  </div>
  <button class="auto" data-action="auto" aria-label="Автовращение" aria-pressed="false">${icon('Rotate3D')}<span>Автовращение</span><i></i></button>
 </footer>
 <dialog aria-labelledby="panel-title"><div class="head"></div><div class="body"></div></dialog>
`,
)
const control = (a) => $('[data-action="' + a + '"]')
const dialog = $('dialog')
const backIcon = icon('arrow-left')
function label(a, text) {
  const el = control(a)
  el.title = text
  el.setAttribute('aria-label', text)
}
function auto(value) {
  state.auto = value
  scene?.rotate(value)
  control('auto').setAttribute('aria-pressed', String(value))
}
function updateInfo() {
  const { mode, detail, split } = state
  app.dataset.mode = mode
  app.classList.toggle('isolated', !!detail)
  for (const el of document.querySelectorAll('nav button'))
    el.setAttribute('aria-pressed', String(el.dataset.mode === mode))
  $('#info').hidden = !!detail
  $('#detail').hidden = !detail
  if (detail) {
    const p = parts[detail],
      idx = features.indexOf(detail)
    $('#detail').scrollTop = 0
    $('#detail').innerHTML = `
    <button data-action="back" class="back">${backIcon} ${history.length ? 'Назад' : 'К трактору'}</button>
    <div class="detail-label">DF904 <span>/</span> Узел ${String(idx + 1).padStart(2, '0')}</div>
    <h2>${p.name}</h2>${p.code ? `<div class="code">${p.code}</div>` : ''}
    <p>${p.info}</p>
    <div class="page">${icon('book-open')}${p.ref ? 'Каталог DF904E · ' + p.ref : 'Условная модель без артикула'}</div>
    <div class="actions">
     ${detail === 'fan' ? '<button class="primary" data-action="fan">' + icon(state.fan ? 'pause' : 'play') + (state.fan ? 'Остановить' : 'Запустить') + '</button>' : p.split ? `<button class="primary" data-action="split">${icon(split ? 'box' : 'layers')}${split ? 'Собрать' : 'Разобрать'}</button>` : `<button data-action="overview" class="primary">${icon('box')}Весь трактор</button>`}
     ${detail === 'motor' ? button('fan', state.fan ? 'pause' : 'play', state.fan ? 'Остановить вентилятор' : 'Запустить вентилятор', 'round pill') : ''}
     ${button('prev', 'chevron-left', 'Предыдущий узел', 'round pill')}${button('next', 'chevron-right', 'Следующий узел', 'round pill')}
    </div>`
  } else {
    history = []
    const titles = {
      overview:
        '<div class="eyebrow">Dongfeng</div><h1>DF904</h1><div class="facts"><span>90 л.с.</span><b></b><span>4×4</span><b></b><span>12F+4R</span></div><button class="inspect pill compare" data-action="compare" aria-pressed="false">' +
        icon('columns-2') +
        'Сравнить с V1</button>',
      engine: `<div class="eyebrow">YTO LR4M5</div><h1>Двигатель</h1><div class="facts"><span>5,13 л</span><b></b><span>4 цилиндра</span></div>
    <button class="inspect pill" data-part="motor">Извлечь двигатель ${icon('arrow-up-right')}</button>
    <button class="closehood" data-mode="overview">${backIcon} Закрыть капот</button>`,
      explode: `<div class="eyebrow">Dongfeng DF904</div><h1>Разборка</h1>
    <div class="slider"><input type="range" min="0" max="100" value="${Math.round(state.amount * 100)}" aria-label="Степень разборки"><output>${Math.round(state.amount * 100)}%</output></div>
    <button class="inspect pill" data-mode="overview">${icon('box')} Собрать трактор</button>`,
    }
    $('#info').innerHTML = titles[mode]
    if (mode === 'explode') {
      const input = $('.slider input')
      input.style.setProperty('--pct', input.value + '%')
      input.oninput = () => {
        state.amount = +input.value / 100
        $('output').textContent = input.value + '%'
        input.style.setProperty('--pct', input.value + '%')
        scene?.transition(state, true)
      }
    }
  }
  control('marks').disabled = !!detail && !['motor', 'radiator', 'cab'].includes(detail)
}
function updateTags() {
  const layer = $('#hotspots')
  layer.innerHTML = ''
  const tags = []
  control('marks').setAttribute('aria-pressed', String(state.marks))
  label('marks', state.marks ? 'Скрыть метки' : 'Показать метки')
  function mark(id, p, name, mirror = false, main = false, title = '') {
    const button = document.createElement('button')
    const text = title || parts[id]?.name || 'Открыть капот'
    button.setAttribute('aria-label', text)
    button.className = 'marker' + (main ? ' hero' : '')
    button.innerHTML = '<i>' + icon('plus') + '</i><span>' + text + '</span>'
    button.hidden = true
    if (id === 'open') button.dataset.mode = 'engine'
    else button.dataset.part = id
    layer.append(button)
    if (['filter', 'alternator', 'engine', 'radiator', 'cap', 'fan', 'cooler', 'hose'].includes(name))
      p = [p[0] * 0.862 - 0.131, p[1] * 0.968 + 0.014, p[2] * 0.792]
    if (['seat', 'steering'].includes(name)) p[0] -= 0.191
    tags.push({ p, name, button, mirror })
  }
  if (scene && state.marks) {
    const { mode, detail, split } = state
    if (!detail && mode === 'overview') {
      mark('open', [-0.984, 1.588, 0.354], null, true, true)
      mark('cab', [0.742, 2.133, 0.622], null, true)
      mark('rear', [1.216, 0.755, 0.955], null, true)
      mark('ballast', [-1.792, 0.773, 0.17], null, true)
    } else if (!detail && mode === 'explode') {
      mark('motor', [-0.621, 1.372, 0.311], 'engine')
      mark('hood', [-0.837, 1.551, 0.46], 'hood')
      mark('radiator', [-1.46, 1.357, 0.255], 'radiator')
      mark('cab', [0.841, 2.21, 0.623], 'cab')
      mark('rear', [1.202, 0.81, 0.97], 'rearLHub')
      mark('front', [-1.15, 0.56, 0.97], 'frontLHub')
      mark('ballast', [-2.119, 0.697, 0.221], 'weight7')
    } else if (!detail || detail === 'motor' || detail === 'radiator') {
      if (detail !== 'radiator') {
        mark('filter', [-0.315, 0.988, 0.416], 'filter')
        mark('alternator', [-1.023, 1.168, 0.423], 'alternator')
        if (!detail) mark('motor', [-0.615, 1.466, 0.283], 'engine')
        mark('radiator', [-1.412, 1.344, 0.316], 'radiator')
        if (split) mark('fan', [-1.248, 1.26, 0.008], 'fan')
      }
      if (detail === 'radiator' || split) {
        mark('cap', [-1.406, 1.615, 0.17], 'cap')
        mark('hose', [-1.178, 1.563, -0.163], 'hose')
        mark('cooler', [-1.59, 1.228, 0.059], 'cooler')
      }
    } else if (detail === 'cab') {
      mark('steering', [0.633, 1.869, 0.08], 'steering')
      mark('seat', [1.237, 1.903, 0.179], 'seat')
    }
  }
  scene?.markers(tags)
}
function refresh(instant = false) {
  if (state.compare && (state.mode !== 'overview' || state.detail)) closeComparison()

  if (!['fan', 'motor'].includes(state.detail)) state.fan = false
  scene?.fan(state.fan)
  auto(false)
  updateInfo()
  updateTags()
  paint()
  scene?.transition(state, instant)
  if (state.compare) syncCompareButton()
}
function changeMode(mode) {
  state.mode = mode
  state.detail = null
  state.split = false
  if (mode === 'explode' && state.amount < 0.02) state.amount = 0.88
  refresh()
}
function inspect(part, stack = false) {
  if (!parts[part] || state.detail === part) return
  if (stack && state.detail) history.push([state.detail, state.split])
  else history = []
  state.detail = part
  state.split = false
  refresh()
}
function back() {
  if (state.compare) return closeComparison()
  if (history.length) {
    ;[state.detail, state.split] = history.pop()
    refresh()
  } else if (state.detail) {
    state.detail = null
    state.split = false
    refresh()
  } else changeMode('overview')
}
function select(id) {
  if (!state.detail && id === 'hood') {
    if (state.mode === 'overview') return changeMode('engine')
    if (state.mode === 'engine') return changeMode('overview')
  }
  let part = id
  if (id.startsWith('front') || id.startsWith('fender')) part = 'front'
  if (id.startsWith('rear')) part = 'rear'
  if (id.startsWith('weight') || id === 'pin') part = 'ballast'
  if (id === 'engine') part = 'motor'
  if (id === 'chassis') return catalog()
  if (id === 'roof') part = 'cab'
  if (id === 'airpipe') part = 'air'
  if (parts[part] && part !== state.detail) inspect(part, true)
  else if (parts[state.detail]?.split) {
    state.split = !state.split
    refresh()
  }
}
function panel(title, body, cls = '') {
  auto(false)
  dialog.className = cls
  $('.head').innerHTML =
    '<h2 id="panel-title">' + title + '</h2>' + button('close', 'x', 'Закрыть', 'round')
  $('.body').innerHTML = body
  paint()
  dialog.showModal()
  $('.body').scrollTop = 0
}
function catalog() {
  const items = features
    .map((id, i) => {
      const p = parts[id]
      return `<button class="row" data-part="${id}"><span class="num">${String(i + 1).padStart(2, '0')}</span><span>${p.name}<small>${p.code || p.ref || '3D-модель'}</small></span>${icon('chevron-right')}</button>`
    })
    .join('')
  panel(
    'Каталог узлов',
    `<label class="search">${icon('search')}<input type="search" placeholder="Название или артикул" aria-label="Поиск по названию или артикулу"></label><div class="list">${items}</div><p hidden id="empty">Совпадений нет. Проверьте название или артикул.</p>`,
  )
  const normalize = (t) =>
    t
      .toLowerCase()
      .replaceAll('ё', 'е')
      .replace(/[^a-zа-я0-9]/g, '')
  $('.search input').oninput = (e) => {
    let count = 0
    for (const el of document.querySelectorAll('.row')) {
      el.hidden = !normalize(el.innerText || el.textContent).includes(normalize(e.target.value))
      if (!el.hidden) count++
    }
    $('#empty').hidden = count !== 0
  }
}
function spec() {
  panel(
    'Характеристики',
    `<div class="eyebrow">Dongfeng DF904</div>` +
      specs
        .map(
          ([title, rows]) =>
            `<h3>${title}</h3><dl>${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`,
        )
        .join('') +
      `
 <p class="note">Характеристики из каталога KAZKIOTI. В справочнике запчастей эта модификация обозначена DF904E. Геометрия узлов и порядок разборки показаны условно.</p>
 <a class="external" href="https://kazkioti.kz/ru/tractors/df904" target="_blank" rel="noopener">На сайт производителя ${icon('arrow-up-right')}</a>`,
  )
}
function help() {
  panel(
    'Управление',
    [
      [
        'columns-2',
        'Сравнение',
        'В обзоре нажмите «Сравнить с V1». Перемещайте границу между версиями и вращайте трактор, чтобы сравнить детали с одного ракурса.',
      ],
      ['Rotate3D', 'Вращение', 'Ведите мышью с зажатой левой кнопкой или проведите пальцем.'],
      ['zoom-in', 'Масштаб', 'Прокрутите колесо мыши, разведите два пальца или используйте кнопки − и +.'],
      [
        'mouse-pointer-click',
        'Выбор детали',
        'Нажмите на метку или саму деталь. Под капотом можно выбрать генератор и масляный фильтр.',
      ],
      [
        'layers',
        'Разборка',
        'Потяните ползунок, чтобы раздвинуть узлы. Выбранные узлы можно разобрать ещё подробнее.',
      ],
      [
        'scan',
        'Возврат',
        'Верните исходный ракурс кнопкой в рамке. Клавиша Esc закроет карточку или вернёт к обзору.',
      ],
    ]
      .map(([i, t, v]) => `<div class="guide">${icon(i)}<div><b>${t}</b><p>${v}</p></div></div>`)
      .join('') +
      '<p class="note">Демонстрационная модель. Для ремонта и подбора запчастей сверяйтесь с документацией вашей комплектации.</p>',
    'guidebox',
  )
}
const wipe = $('#wipe')
const compareBox = $('#comparison')
function syncCompareButton() {
  const b = control('compare')
  if (!b) return
  b.setAttribute('aria-pressed', String(state.compare))
  b.innerHTML = state.compare ? icon('x') + 'Закрыть сравнение' : icon('columns-2') + 'Сравнить с V1'
  paint()
}
function closeComparison() {
  state.compare = false
  compareBox.hidden = true
  scene?.compare.set(false)
  app.classList.remove('comparing')
  syncCompareButton()
}
function setWipe(v) {
  const value = Math.min(1, Math.max(0, v))
  wipe.value = Math.round(value * 1000)
  compareBox.style.setProperty('--position', value * 100 + '%')
  scene?.compare.move(value)
}
wipe.oninput = () => setWipe(wipe.value / 1000)
for (const handle of compareBox.querySelectorAll('.knob,.divider')) {
  handle.onpointerdown = (e) => {
    if (e.button !== 0) return
    e.preventDefault()
    handle.setPointerCapture(e.pointerId)
    wipe.focus({ preventScroll: true })
  }
  handle.onpointermove = (e) => {
    if (handle.hasPointerCapture(e.pointerId)) {
      const box = compareBox.getBoundingClientRect()
      setWipe((e.clientX - box.left) / box.width)
    }
  }
}
const commands = {
  compare: async () => {
    if (!scene) return
    if (state.compare) return closeComparison()
    const btn = control('compare')
    state.compare = true
    btn.disabled = true
    btn.textContent = 'Загрузка V1…'
    try {
      await scene.compare.set(true)
      if (!state.compare) return
      setWipe(innerWidth < 760 ? 0.5 : 0.55)
      compareBox.hidden = false
      app.classList.add('comparing')
      syncCompareButton()
    } catch {
      closeComparison()
      btn.textContent = 'Повторить загрузку V1'
    } finally {
      btn.disabled = false
    }
  },
  catalog,
  help,
  spec,
  back,
  fan: () => {
    state.fan = !state.fan
    scene.fan(state.fan)
    const el = control('fan')
    el.innerHTML =
      icon(state.fan ? 'pause' : 'play') +
      (state.detail === 'fan' ? (state.fan ? 'Остановить' : 'Запустить') : '')
    label('fan', state.fan ? 'Остановить вентилятор' : 'Запустить вентилятор')
    paint()
  },
  overview: () => changeMode('overview'),
  close: () => dialog.close(),
  auto: () => auto(!state.auto),
  reset: () => refresh(),
  in: () => scene?.zoom(1.21),
  out: () => scene?.zoom(1 / 1.21),
  marks: () => {
    state.marks = !state.marks
    updateTags()
    paint()
  },
  prev: () => inspect(features[(features.indexOf(state.detail) - 1 + features.length) % features.length]),
  next: () => inspect(features[(features.indexOf(state.detail) + 1) % features.length]),
  split: () => {
    state.split = !state.split
    refresh()
  },
  fullscreen: async () => {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await app.requestFullscreen()
  },
}
if (!document.fullscreenEnabled) control('fullscreen').hidden = true
document.addEventListener('fullscreenchange', () => {
  const full = !!document.fullscreenElement
  control('fullscreen').innerHTML = icon(full ? 'minimize' : 'maximize')
  label('fullscreen', full ? 'Выйти из полноэкранного режима' : 'Во весь экран')
  paint()
})
app.addEventListener('click', (e) => {
  const b = e.target.closest('button')
  if (!b) return
  const { action, mode, part } = b.dataset
  if (failed && !['close', 'help', 'spec'].includes(action)) return
  if (part) {
    const fromList = dialog.open
    if (fromList) dialog.close()
    inspect(part, !fromList)
  } else if (mode) changeMode(mode)
  else commands[action]?.()
})
dialog.onclick = (e) => {
  if (e.target === dialog && e.clientX < dialog.getBoundingClientRect().left) dialog.close()
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !dialog.open && !document.fullscreenElement) back()
})
refresh(true)
viewer(
  $('#viewport'),
  select,
  () => auto(false),
  (v) => ($('progress').value = v),
)
  .then((v) => {
    scene = v
    refresh(true)
    requestAnimationFrame(() => $('#loader').remove())
  })
  .catch((e) => {
    console.error(e)
    failed = true
    app.classList.add('failed')
    $('#viewport').innerHTML = '<img class=poster src="./preview.webp" alt="Трактор Dongfeng DF904">'
    $('#loader').innerHTML =
      '<p>Для 3D-просмотра нужен WebGL 2 и доступ к файлам сайта.</p><button class="primary">Повторить</button>'
    $('#loader button').onclick = () => location.reload()
  })
