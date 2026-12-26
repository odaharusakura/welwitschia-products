const stage = document.querySelector('main');
const page = stage.querySelector('section');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const navigation = document.querySelector('.site-nav');
function fit() {
  const availableHeight = innerHeight - navigation.getBoundingClientRect().height;
  const contentHeight = stage.offsetHeight - 70;
  stage.style.setProperty('--scale', Math.min(innerWidth / stage.offsetWidth, availableHeight / contentHeight));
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
  const focus = dialog.querySelector('[data-name=closeBg],.close,.archive-image');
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

// Document plates switch immediately, including when closed via the backdrop.
for (const trigger of document.querySelectorAll('[data-document]')) {
  const name = trigger.dataset.document;
  const template = document.getElementById(name);
  for (const img of template.content.querySelectorAll('img')) {
    new Image().src = img.getAttribute('src');
  }
  trigger.onclick = () => showDialog(trigger, name, 'plate', template.content.cloneNode(true));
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
  // Each caption tracks its image's horizontal center, even during a slide.
  const slots = [
    [0,180,207,207], [221,102,242,241], [474,0,352,353],
    [837,102,241,241], [1087,180,207,207]
  ];
  const controls = [...carousel.children];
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
    position = (position + delta + 5) % 5;
    carousel.dataset.position = position;
    controls.forEach(control => {
      const index = (Number(control.dataset.organ) - position + 5) % 5;
      const label = control.hasAttribute('data-label');
      const [x,y,w,h] = slots[index];
      const end = label ? {left:(x+w/2)+'px'} :
        {left:x+'px',top:y+'px',width:w+'px',height:h+'px'};
      const start = Object.fromEntries(Object.keys(end).map(key => [key,control.style[key]]));
      const options = timing(duration,duration===800?'ease-in-out':'ease-out');
      const distance = parseFloat(end.left)-parseFloat(start.left);
      if (Math.abs(distance)>680 && duration) {
        const ghost = control.cloneNode(true);
        ghost.inert = true;
        carousel.append(ghost);
        const sign = Math.sign(distance);
        ghost.animate([start,{...start,left:(parseFloat(start.left)-sign*260)+'px'}],options).finished.then(()=>ghost.remove());
        start.left=(parseFloat(end.left)+sign*260)+'px';
      }
      Object.assign(control.style,end);
      if (duration) control.animate([start,end],options);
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
