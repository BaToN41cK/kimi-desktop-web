(() => {
  const tabs = [...document.querySelectorAll('.view-tabs [role="tab"]')];
  const panel = document.querySelector('#work-view');
  const expand = document.querySelector('.expand');
  const title = document.querySelector('#view-title');
  const detail = document.querySelector('#view-detail');
  const dialog = document.querySelector('.demo');
  const demoBody = dialog.querySelector('.demo-body');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const animations = window.gsap;
  const screens = {
    chat: {
      title: 'Чат и вложения',
      detail: 'Добавляйте изображения и файлы к вопросу. Переписывайте отправленное сообщение, чтобы продолжить разговор в новой ветке.',
      alt: 'Интерфейс Kimi Desktop. Слева история диалогов, справа пример разговора о запуске сайта.'
    },
    tools: {
      title: 'Экран и документы',
      detail: 'В приложении можно выделить область экрана, распознать текст, открыть PDF или DOCX и перенести результат в чат.',
      alt: 'Раздел «Инструменты» Kimi Desktop со снимком экрана, документами, текстом и переводом.'
    },
    memory: {
      title: 'Kimi Memory',
      detail: 'Храните предпочтения и заметки о работе. Сами выбирайте, когда добавлять их к запросу.',
      alt: 'Kimi Memory. Индикатор заполнения и демонстрационные заметки.'
    },
    models: {
      title: 'Model Center',
      detail: 'Выбирайте GGUF-модель, задавайте размер контекста и настраивайте работу на своём ПК.',
      alt: 'Model Center с локальной моделью, настройкой контекста и параметрами сервера.'
    }
  };

  let current = 'chat';
  let activeImage = document.querySelector('#work-shot');
  let switchVersion = 0;
  let frame;
  let fromDemo;

  const compact = matchMedia('(max-width: 735px)');
  const sources = Object.fromEntries(Object.keys(screens).map(mode => {
    const picture = document.createElement('picture');
    picture.className = 'work-shot';
    const source = document.createElement('source');
    source.media = compact.media;
    source.srcset = 'native/' + mode + '-small.webp';
    const image = new Image(1280, 788);
    image.alt = screens[mode].alt;
    image.src = 'native/' + mode + '.webp';
    picture.append(source, image);
    return [mode, picture];
  }));

  async function showScreen(tab, animate) {
    const mode = tab.dataset.view;
    const screen = screens[mode];
    const version = ++switchVersion;
    tabs.forEach(item => {
      const selected = item === tab;
      item.setAttribute('aria-selected', String(selected));
      item.tabIndex = selected ? 0 : -1;
    });
    panel.setAttribute('aria-labelledby', tab.id);
    expand.dataset.demo = mode;
    expand.href = 'native/index.html?mode=' + mode;
    title.textContent = screen.title;
    detail.textContent = screen.detail;
    if (mode === current) return;

    const incoming = sources[mode];
    const candidate = new Image();
    candidate.src = 'native/' + mode + (compact.matches ? '-small' : '') + '.webp';
    await candidate.decode().catch(() => undefined);
    if (version !== switchVersion) return;
    if (!candidate.naturalWidth) {
      panel.textContent = 'Снимок не загрузился. Откройте раздел в веб-демо.';
      panel.classList.add('unavailable');
      current = '';
      return;
    }
    const outgoing = activeImage;
    animations?.killTweensOf([outgoing, incoming]);
    outgoing.style.removeProperty('opacity');
    incoming.classList.remove('outgoing');
    incoming.removeAttribute('aria-hidden');
    incoming.style.removeProperty('opacity');
    panel.classList.remove('unavailable');
    panel.replaceChildren(incoming);
    activeImage = incoming;
    current = mode;
    if (!animate || reduced.matches || !animations || !outgoing.querySelector("img")?.naturalWidth) return;

    outgoing.classList.add('outgoing');
    outgoing.setAttribute('aria-hidden', 'true');
    panel.append(outgoing);
    animations.to(outgoing, {
      opacity: 0,
      duration: .22,
      ease: 'power2.out',
      onComplete() {
        outgoing.remove();
        outgoing.classList.remove('outgoing');
        outgoing.removeAttribute('aria-hidden');
        outgoing.style.removeProperty('opacity');
      }
    });
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', event => { void showScreen(tab, event.detail > 0); });
    tab.addEventListener('keydown', event => {
      const offsets = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: tabs.length - 1 };
      if (!Object.hasOwn(offsets, event.key)) return;
      event.preventDefault();
      const next = tabs[(offsets[event.key] + tabs.length) % tabs.length];
      next.focus();
      void showScreen(next, false);
    });
  });

  function openDemo(event) {
    if (event.ctrlKey || event.shiftKey || event.metaKey || event.altKey || typeof dialog.showModal !== 'function') return;
    event.preventDefault();
    const link = event.currentTarget;
    const mode = link.dataset.demo;
    fromDemo = link;
    if (frame?.dataset.mode !== mode) {
      frame = document.createElement('iframe');
      frame.title = 'Интерфейс приложения Kimi Desktop';
      frame.setAttribute('sandbox', 'allow-scripts');
      frame.dataset.mode = mode;
      frame.src = link.getAttribute('href');
      demoBody.replaceChildren(frame);
    }
    dialog.showModal();
    dialog.querySelector('.demo-close').focus({ preventScroll: true });
    if (!reduced.matches && animations) {
      const source = link === expand ? panel : link.closest('.local') || link.closest('.pad-section') || link.closest('.interface') || document.querySelector('.scene');
      const from = source.getBoundingClientRect();
      const to = dialog.getBoundingClientRect();
      animations.fromTo(dialog, {
        opacity: .43, scale: Math.max(.74, Math.min(.98, from.width / to.width)),
        y: Math.min(37, Math.max(-35, from.top + from.height / 2 - to.top - to.height / 2))
      }, {
        opacity: 1, scale: 1, y: 0, duration: .38, ease: 'power3.out',
        clearProps: 'transform,opacity', overwrite: true
      });
    }
  }
  document.querySelectorAll('[data-demo]').forEach(link => link.addEventListener('click', openDemo));
  dialog.querySelector('.demo-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => {
    animations?.killTweensOf(dialog);
    dialog.style.removeProperty('opacity');
    dialog.style.removeProperty('transform');
    fromDemo?.focus({ preventScroll: true });
  });

  const choices=[...document.querySelectorAll('.chat-picker button')];
  for(const choice of choices)choice.addEventListener('click',()=>{
    for(const button of choices){
      const active=choice===button;
      button.setAttribute('aria-pressed',String(active));
      const thread=document.getElementById(button.getAttribute('aria-controls'));
      thread.hidden=!active;
      if(active&&!reduced.matches)animations?.fromTo(thread,{opacity:.35,y:8},{opacity:1,y:0,duration:.25,overwrite:true});
    }
    window.ScrollTrigger?.refresh();
  });
  const photos=[
    ['gguf-verified','Проверка GGUF','Выбран локальный файл модели Qwen3 1.7B'],
    ['gguf-assigned','Профили чата и звонка','Собственная модель назначена в настройках Kimi Desktop'],
    ['gguf-compact','Компактное окно','Выбор модели в узком окне Windows']
  ];
  let photo=0;
  const shot=document.querySelector('#win-image');
  const original=document.querySelector('#original-shot');
  function selectPhoto(step){
    photo=(photo+step+photos.length)%photos.length;
    const [file,name,description]=photos[photo];
    original.href=shot.src='assets/'+file+'.png';
    shot.alt=description;
    document.querySelector('#capture-count').textContent='0'+(photo+1)+' / 03';
    document.querySelector('#capture-caption').textContent=name;
    if(!reduced.matches)animations?.fromTo(shot,{opacity:.44,x:step*15},{opacity:1,x:0,duration:.32,overwrite:true,ease:'power2.out'});
  }
  document.querySelector('.prev-shot').onclick=()=>selectPhoto(-1);
  document.querySelector('.next-shot').onclick=()=>selectPhoto(1);
  panel.addEventListener('click',()=>expand.click());
  panel.style.cursor='zoom-in';

  if (animations && window.ScrollTrigger) {
    animations.registerPlugin(window.ScrollTrigger);
    const media = animations.matchMedia();
    media.add('(min-width: 736px) and (prefers-reduced-motion: no-preference)', () => {
      animations.to('.scene-view', {
        scale:.68,y:-46,opacity:0,ease:'power1.in',
        scrollTrigger:{trigger:'.jump-track',start:'bottom 96%',end:'bottom 14%',scrub:.25}
      });
      animations.fromTo('#workspace', {
        scale: .69, y: 52, rotateX: 19, transformPerspective: 1800, transformOrigin: '50% 0%'
      }, {
        scale: 1, y: 0, rotateX: 0, ease: 'none',
        scrollTrigger: { trigger: '#workspace', start: 'top 97%', end: 'top 23%', scrub: .40 }
      });
    });
    media.add('(prefers-reduced-motion: no-preference)',()=>{
      animations.from('.product, .intro > p, .hero-actions',{opacity:0,y:18,stagger:.07,duration:.62,ease:'power3.out',clearProps:'transform,opacity'});
      animations.from('.pad',{y:45,rotation:-9,scale:.93,ease:'power1.out',scrollTrigger:{trigger:'.pad-section',start:'top 86%',end:'top 18%',scrub:.3}});
      animations.from('.local-copy, .captures',{opacity:0,y:46,stagger:.08,duration:.77,ease:'power3.out',scrollTrigger:{trigger:'.local',start:'top 78%',once:true}});
      animations.from('.spec > div',{opacity:0,y:27,stagger:.075,duration:.57,ease:'power2.out',scrollTrigger:{trigger:'.spec',start:'top 90%',once:true}});
    });
    media.add('(max-width: 735px) and (prefers-reduced-motion: no-preference)',()=>{
      animations.fromTo('#workspace',{scale:.88,y:40},{scale:1,y:0,ease:'none',scrollTrigger:{trigger:'#workspace',start:'top 94%',end:'top 38%',scrub:.25}});
    });
    document.fonts.ready.then(() => window.ScrollTrigger.refresh());
  }
  window.lucide?.createIcons();
})();
