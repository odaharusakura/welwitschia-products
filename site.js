const stage = document.querySelector('main');
const page = stage.querySelector('section');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const navigation = document.querySelector('.site-nav');
const root = document.documentElement;
function fit() {
  const style = getComputedStyle(root);
  const header = parseFloat(style.getPropertyValue('--header-height'));
  const minNav = parseFloat(style.getPropertyValue('--min-nav-height'));
  // Reserve enough room for the tap targets when the header reaches its minimum.
  const scale = Math.min(
    root.clientWidth / stage.offsetWidth,
    root.clientHeight / stage.offsetHeight,
    Math.max(1, root.clientHeight - minNav) / (stage.offsetHeight - header)
  );
  root.style.setProperty('--scale', scale);
}
addEventListener('resize', fit);
fit();

let dismiss;
function showDialog(button, label, kind, content, hide) {
  const dialog = document.createElement('div');
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-label', label);
  dialog.className = kind;
  dialog.append(content);
  stage.append(dialog);
  navigation.inert = page.inert = true;
  const close = async () => {
    if (!dismiss) return;
    dismiss = null;
    if (hide) await hide(dialog);
    dialog.remove();
    navigation.inert = page.inert = false;
    button.focus({preventScroll:true});
  };
  dismiss = close;
  dialog.querySelectorAll('[data-close]').forEach(el => el.addEventListener('click', close));
  const focus = dialog.querySelector('.close,.archive-image');
  focus.focus({preventScroll:true});
  dialog.addEventListener('keydown', event => {
    if (event.key === 'Tab') {
      event.preventDefault();
      focus.focus();
    }
  });
  return dialog;
}
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') dismiss?.();
});

// Enlarge the displayed record so its image and study data always stay together.
for (const trigger of page.querySelectorAll('[data-document]')) {
  trigger.onclick = () => {
    const fragment = veil();
    const record = document.createElement('div');
    record.className = 'record';
    record.dataset.document = trigger.dataset.document;
    for (const child of trigger.children) record.append(child.cloneNode(true));
    const close = document.createElement('button');
    close.className = 'close';
    close.dataset.close = '';
    close.textContent = 'CLOSE';
    fragment.append(record, close);
    showDialog(trigger, trigger.dataset.document, 'plate', fragment);
  };
}

function veil() {
  const fragment = document.createDocumentFragment();
  const backdrop = document.createElement('button');
  backdrop.className = 'veil';
  backdrop.dataset.close = '';
  backdrop.setAttribute('aria-label', 'Close');
  fragment.append(backdrop);
  return fragment;
}
const timing = (duration, easing = 'ease-out') => ({duration: reduced.matches ? 0 : duration, easing});
for (const tile of page.querySelectorAll('[data-photo]')) {
  tile.onclick = () => {
    const fragment = veil();
    const photo = document.createElement('button');
    photo.className = 'archive-image';
    photo.setAttribute('aria-label','Hold photograph');
    photo.setAttribute('aria-pressed','false');
    photo.onclick = () => photo.setAttribute('aria-pressed', String(photo.getAttribute('aria-pressed') !== 'true'));
    const image = new Image();
    image.src = tile.dataset.src;
    image.style.filter = tile.dataset.filter;
    photo.append(image);
    fragment.append(photo);
    const [left,top,width,height] = tile.dataset.frame.split(',').map(Number);
    const frame = {left:left+'px', top:top+'px', width:width+'px', height:height+'px'};
    Object.assign(photo.style,frame);
    const thumb = {left:tile.style.left, top:tile.style.top, width:tile.style.width, height:tile.style.height};
    const animate = (dialog, reverse) => {
      const options = {...timing(190,'cubic-bezier(.2,.8,.4,1)'),direction:reverse?'reverse':'normal'};
      dialog.firstElementChild.animate([{opacity:0},{opacity:1}],options);
      return photo.animate([thumb,frame],options).finished;
    };
    const dialog = showDialog(tile,tile.getAttribute('aria-label'),'archive',fragment,d=>animate(d,true));
    animate(dialog,false);
  };
}

const carousel = page.querySelector('[data-carousel]');
if (carousel) {
  // Visible diameter and top edge for the five symmetric positions.
  const slots = [[200,180], [228,108], [334,8], [228,108], [200,180]];
  const items = [...carousel.children];
  const controls = [...carousel.querySelectorAll('button')];
  const labels = controls.filter(control => control.hasAttribute('data-label'));
  const previews = new Map(labels.map(label => {
    const image = new Image();
    image.src = label.dataset.preview;
    image.alt = label.getAttribute('aria-label').replace(/^Enlarge /, '');
    return [label.dataset.organ, image];
  }));
  let position = 0, timer;
  function schedule(delay) {
    clearTimeout(timer);
    if (!reduced.matches && !document.hidden && !dismiss && !labels.some(el => el.matches(':hover, :focus-visible'))) {
      timer = setTimeout(() => move(1,800), delay);
    }
  }
  function move(delta,duration) {
    clearTimeout(timer);
    const count = items.length;
    const previous = position;
    position = (previous + delta + count) % count;
    carousel.dataset.position = position;
    const options = timing(duration,duration===800?'ease-in-out':'ease-out');
    const offset = slot => (slot * 100 / count) + '%';
    items.forEach((item, index) => {
      const from = (index - previous + count) % count;
      const to = (index - position + count) % count;
      const thumbnail = item.querySelector('button:not([data-label])');
      const [size, top] = slots[to];
      const before = {top:thumbnail.style.top, width:thumbnail.style.width, height:thumbnail.style.height};
      const after = {top:top+'px', width:size+'px', height:size+'px'};
      if (options.duration && from - delta !== to) {
        const ghost = item.cloneNode(true);
        ghost.inert = true;
        carousel.append(ghost);
        ghost.animate([{left:offset(from)}, {left:offset(from-delta)}],options)
          .finished.then(() => ghost.remove());
      }
      item.style.left = offset(to);
      Object.assign(thumbnail.style,after);
      if (options.duration) {
        item.animate([{left:offset(to+delta)}, {left:offset(to)}],options);
        thumbnail.animate([before,after],options);
      }
    });
    schedule(duration+(duration===300?3000:1500));
  }
  function enlarge(trigger) {
    clearTimeout(timer);
    const fragment = veil();
    const image = previews.get(trigger.dataset.organ).cloneNode();
    const close = document.createElement('button');
    close.className = 'close';
    close.dataset.close = '';
    close.textContent = 'CLOSE';
    fragment.append(image,close);
    const dialog = showDialog(trigger,image.alt,'organ',fragment,async d=>{
      await d.animate([{opacity:1},{opacity:0}],timing(200)).finished;
      requestAnimationFrame(() => schedule(1500));
    });
    dialog.animate([{opacity:0},{opacity:1}],timing(200));
  }
  for (const control of controls) {
    control.onclick = () => {
      const delta=(Number(control.dataset.organ)-position+5)%5-2;
      if (control.hasAttribute('data-label') || delta===0) enlarge(control);
      else move(delta,300);
    };
  }
  for (const label of labels) {
    label.addEventListener('pointerenter', () => clearTimeout(timer));
    label.addEventListener('pointerleave', () => schedule(1500));
    label.addEventListener('focus', () => clearTimeout(timer));
    label.addEventListener('blur', () => schedule(1500));
  }
  document.addEventListener('visibilitychange',()=>schedule(1500));
  reduced.addEventListener('change',()=>schedule(1500));
  move(0,0);
}
