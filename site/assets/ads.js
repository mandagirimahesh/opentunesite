(() => {
  // Keep local builds and Netlify previews free of live requests.
  if (location.origin !== 'https://playmorefree.netlify.app' || navigator.globalPrivacyControl) return;

  const client = 'ca-pub-2648616140569696';
  const units = {
    first:     { mobile: '9872663039', tablet: '8657297053', desktop: '8446854549', format: 'horizontal' },
    second:    { mobile: '9970378723', tablet: '8657297053', desktop: '7503997483', format: 'horizontal' },
    rectangle: { mobile: '6923066061', tablet: '1241841466', desktop: '6190915815', format: 'rectangle' },
    sidebar:   { desktop: '4507609533', format: 'auto' },
    multiplex: { mobile: '5213710217', tablet: '5213710217', desktop: '5213710217', format: 'autorelaxed' },
  };

  function request(container) {
    const device = matchMedia('(min-width: 1100px)').matches ? 'desktop'
      : matchMedia('(min-width: 768px)').matches ? 'tablet' : 'mobile';
    const placement = device === 'mobile' ? container.dataset.placement
      : container.dataset.wideUnit || container.dataset.placement;
    const mobileRectangle = device === 'mobile' && window.innerHeight >= 600 &&
      units[placement].format === 'horizontal';
    const unit = mobileRectangle || (placement === 'sidebar' && device !== 'desktop')
      ? units.rectangle : units[placement];
    const ad = document.createElement('ins');
    ad.className = 'adsbygoogle';
    ad.style.display = 'block';
    ad.dataset.adClient = client;
    ad.dataset.adSlot = unit[device];
    // Size display units to the column. Multiplex determines its own height.
    if (unit.format === 'autorelaxed') {
      ad.dataset.adFormat = unit.format;
    } else {
      const banner = unit.format === 'horizontal';
      ad.style.width = '100%';
      ad.style.maxWidth = banner ? '970px' : '336px';
      ad.style.height = banner ? (device === 'mobile' ? '100px' : '90px') : '250px';
    }

    const label = document.createElement('span');
    label.textContent = 'Advertisements';
    container.append(label, ad);
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch (error) {
      container.replaceChildren();
      container.classList.remove('ad-ready');
      console.warn('AdSense could not render this placement', error);
    }
  }

  const loader = document.createElement('script');
  loader.async = true;
  loader.crossOrigin = 'anonymous';
  loader.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + client;
  loader.onload = () => {
    // Pick one unit when it approaches the viewport. Never refresh on resize.
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting || entry.target.clientWidth < 250) continue;
        observer.unobserve(entry.target);
        request(entry.target);
      }
    }, { rootMargin: '400px 0px' });
    for (const container of document.querySelectorAll('[data-placement]')) {
      container.classList.add('ad-ready');
      observer.observe(container);
    }
  };
  document.head.append(loader);
})();
