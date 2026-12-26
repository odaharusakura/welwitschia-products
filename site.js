const stage = document.querySelector('main');
const page = stage.querySelector('section');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const fit = () => stage.style.setProperty('--scale', Math.min(innerWidth / 1440, innerHeight / 1024));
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
  page.inert = true;
  const close = async () => {
    if (!dismiss) return;
    dismiss = null;
    if (hide) await hide(dialog);
    dialog.remove();
    page.inert = false;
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
  const {slots,zoom} = JSON.parse(document.querySelector('#positions').textContent);
  const controls = [...carousel.children];
  let position = 0, timer;
  function schedule(delay) {
    clearTimeout(timer);
    if (!reduced.matches && !document.hidden && !dismiss) {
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
      const [,x,y,w,h] = slots[position][index * 2 + Number(label)];
      const start = {left:control.style.left,top:control.style.top,width:control.style.width,height:control.style.height};
      const end = {left:(x+(label?w/2:0))+'px',top:y+'px',width:w+'px',height:h+'px'};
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
    const image = new Image();
    image.src = zoom[position];
    image.alt = trigger.getAttribute('aria-label');
    const close = document.createElement('button');
    close.className = 'close';
    close.dataset.close = '';
    close.textContent = 'CLOSE';
    fragment.append(image,close);
    const dialog = showDialog(trigger,image.alt,'organ',fragment,async d=>{
      await d.animate([{opacity:1},{opacity:0}],timing(200)).finished;
      schedule(1500);
    });
    dialog.animate([{opacity:0},{opacity:1}],timing(200));
  }
  for (const control of controls) {
    control.onclick = () => {
      const delta=(Number(control.dataset.organ)-position+5)%5-2;
      if (delta===0) enlarge(control);
      else move(delta,300);
    };
  }
  document.addEventListener('visibilitychange',()=>schedule(1500));
  reduced.addEventListener('change',()=>schedule(1500));
  move(0,0);
}
