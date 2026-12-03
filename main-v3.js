/* Phật Đảnh Bảo Vương Trust & Charity — Version 3 Full-Screen Chronicle
 * Full-screen chapter choreography (IntersectionObserver + quiet chapter rail),
 * Scroll-Driven reading progress fallback, Invoker Commands & <dialog> fallbacks,
 * manual Charter switcher, copy-to-clipboard, and 8-state inquiry form validation.
 */

(() => {
  'use strict';

  const prefersNoReducedMotion = () =>
    window.matchMedia('(prefers-reduced-motion: no-preference)').matches;

  /* 1. Conditional Invoker Commands API Polyfill */
  if (!('commandForElement' in HTMLButtonElement.prototype)) {
    import('https://esm.run/invokers-polyfill').catch(() => {});
  }

  /* 2. Scroll Progress Fallback (only when animation-timeline: scroll() is absent) */
  const progressBar = document.getElementById('reading-progress');
  if (
    progressBar &&
    !CSS.supports('animation-timeline', 'scroll()') &&
    prefersNoReducedMotion()
  ) {
    let ticking = false;
    const updateProgress = () => {
      ticking = false;
      const scrollable =
        document.documentElement.scrollHeight - window.innerHeight;
      const ratio =
        scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0;
      progressBar.style.transform = `scaleX(${ratio})`;
    };

    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(updateProgress);
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    updateProgress();
  }

  /* 2b. Full-Screen Hero Carousel (Modern Web Guidance: native scroll-snap,
         CSS order endless looping without slide cloning, live rAF marker sync,
         scrollend / debounced scroll settle handler, polite status region) */
  const heroCarousel = document.querySelector('[data-hero-carousel]');
  if (heroCarousel) {
    const track = heroCarousel.querySelector('[data-carousel-track]');
    const slides = track ? Array.from(track.children) : [];
    const prevSlideBtn = heroCarousel.querySelector('[data-direction="previous"]');
    const nextSlideBtn = heroCarousel.querySelector('[data-direction="next"]');
    const markersNav = heroCarousel.querySelector('[data-carousel-markers]');
    const statusEl = heroCarousel.querySelector('[data-carousel-status]');
    const counterEl = heroCarousel.querySelector('[data-carousel-counter]');

    if (track && slides.length > 0) {
      const canLoop = slides.length >= 3;
      const supportsScrollEnd = 'onscrollend' in window;

      // Feature-detect CSS sibling-count(); only set fallback custom property when absent
      if (canLoop && !CSS.supports('order: sibling-count()')) {
        track.style.setProperty('--children-count', String(slides.length));
      }

      // Build accessible marker buttons from each slide's data-marker-name
      const markers = [];
      if (markersNav) {
        markersNav.innerHTML = '';
        slides.forEach((slide, idx) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className =
            'hero-carousel__marker inline-flex items-center justify-center min-w-[44px] min-h-[44px] px-1.5 cursor-pointer bg-transparent border-0';
          btn.setAttribute(
            'aria-label',
            slide.getAttribute('data-marker-name') || `Go to slide ${idx + 1}`
          );
          const bar = document.createElement('span');
          bar.className = 'hero-carousel__marker-bar block';
          bar.setAttribute('aria-hidden', 'true');
          btn.appendChild(bar);
          markersNav.appendChild(btn);
          markers.push(btn);
        });
      }

      let settledIndex = 0;
      let liveIndex = 0;
      let pendingTarget = null;
      let pendingStartLeft = null;
      let queuedDirection = null;
      let unlockFrame = null;
      let scrollRaf = null;
      let fallbackSettleTimer = null;

      const getVisualSlides = () =>
        [...slides].sort((a, b) => a.offsetLeft - b.offsetLeft);

      const getNearestSlideIndex = () => {
        const trackCenter = track.scrollLeft + track.clientWidth / 2;
        let bestIdx = 0;
        let bestDist = Infinity;
        slides.forEach((slide, idx) => {
          const slideCenter = slide.offsetLeft + slide.offsetWidth / 2;
          const dist = Math.abs(slideCenter - trackCenter);
          if (dist < bestDist) {
            bestDist = dist;
            bestIdx = idx;
          }
        });
        return bestIdx;
      };

      const syncIndicators = (index) => {
        liveIndex = index;
        markers.forEach((btn, idx) => {
          if (idx === index) {
            btn.setAttribute('aria-current', 'true');
          } else {
            btn.removeAttribute('aria-current');
          }
        });
        slides.forEach((slide, idx) => {
          if (idx === index) {
            slide.setAttribute('data-active', 'true');
          } else {
            slide.removeAttribute('data-active');
          }
        });
        if (counterEl) {
          counterEl.textContent = `${String(index + 1).padStart(2, '0')} / ${String(
            slides.length
          ).padStart(2, '0')}`;
        }
      };

      const scrollToSlide = (targetSlide) => {
        if (!targetSlide) return;
        const targetCenter = targetSlide.offsetLeft + targetSlide.offsetWidth / 2;
        const currentCenter = track.scrollLeft + track.clientWidth / 2;
        const delta = targetCenter - currentCenter;
        track.scrollBy({
          left: delta,
          behavior: prefersNoReducedMotion() ? 'smooth' : 'auto',
        });
      };

      const updateParking = (currentIdx, { lockOverflow = true } = {}) => {
        if (!canLoop) return;
        const anchor = slides[currentIdx];
        if (!anchor) return;
        const prevProp = track.style.getPropertyValue('--current');
        const nextProp = String(currentIdx);
        if (prevProp === nextProp) return;

        const beforeLeft = anchor.offsetLeft;
        const prevSnap = track.style.scrollSnapType;
        const prevBehavior = track.style.scrollBehavior;
        track.style.scrollSnapType = 'none';
        track.style.scrollBehavior = 'auto';
        if (lockOverflow) {
          track.style.overflowX = 'hidden';
        }

        track.style.setProperty('--current', nextProp);
        const afterLeft = anchor.offsetLeft;
        const diff = afterLeft - beforeLeft;
        if (diff !== 0) {
          track.scrollBy({ left: diff, behavior: 'instant' });
        }

        track.style.scrollSnapType = prevSnap;
        track.style.scrollBehavior = prevBehavior;
        if (lockOverflow) {
          cancelAnimationFrame(unlockFrame);
          unlockFrame = requestAnimationFrame(() => {
            unlockFrame = requestAnimationFrame(() => {
              track.style.overflowX = '';
            });
          });
        }
      };

      const resetToDomOrderForMarkerTrip = (anchorIdx) => {
        if (!canLoop) return;
        if (!track.style.getPropertyValue('--current')) return;
        const anchor = slides[anchorIdx];
        if (!anchor) return;
        const beforeLeft = anchor.offsetLeft;
        const prevSnap = track.style.scrollSnapType;
        const prevBehavior = track.style.scrollBehavior;
        track.style.scrollSnapType = 'none';
        track.style.scrollBehavior = 'auto';
        track.style.removeProperty('--current');
        const afterLeft = anchor.offsetLeft;
        const diff = afterLeft - beforeLeft;
        if (diff !== 0) {
          track.scrollBy({ left: diff, behavior: 'instant' });
        }
        track.style.scrollSnapType = prevSnap;
        track.style.scrollBehavior = prevBehavior;
      };

      const stepByDirection = (dir) => {
        // If slides were temporarily un-parked for a marker trip, queue wrap click until settled
        if (canLoop && !track.style.getPropertyValue('--current')) {
          queuedDirection = dir;
          return;
        }
        const visual = getVisualSlides();
        const baseSlide =
          pendingTarget !== null ? slides[pendingTarget] : slides[getNearestSlideIndex()];
        const visualPos = visual.indexOf(baseSlide);
        if (visualPos === -1) return;
        const nextVisualPos = dir === 'next' ? visualPos + 1 : visualPos - 1;
        const targetSlide = visual[nextVisualPos];
        if (!targetSlide) return;

        const targetIndex = slides.indexOf(targetSlide);
        pendingTarget = targetIndex;
        pendingStartLeft = track.scrollLeft;
        syncIndicators(targetIndex);
        scrollToSlide(targetSlide);
      };

      const onSettle = (announce) => {
        // Ignore stale settle event at the exact scroll position where a new scroll was just requested
        if (
          pendingTarget !== null &&
          pendingStartLeft !== null &&
          Math.abs(track.scrollLeft - pendingStartLeft) < 2 &&
          getNearestSlideIndex() !== pendingTarget
        ) {
          return;
        }

        const currentIdx = getNearestSlideIndex();
        pendingTarget = null;
        pendingStartLeft = null;

        const hadQueued = queuedDirection !== null;
        updateParking(currentIdx, { lockOverflow: !hadQueued });
        syncIndicators(currentIdx);

        if (announce && currentIdx !== settledIndex && statusEl) {
          statusEl.textContent = `Slide ${currentIdx + 1} of ${slides.length}`;
        }
        settledIndex = currentIdx;

        if (hadQueued) {
          const replayDir = queuedDirection;
          queuedDirection = null;
          stepByDirection(replayDir);
        }
      };

      // Wire Previous / Next buttons
      if (prevSlideBtn) {
        prevSlideBtn.addEventListener('click', () => stepByDirection('previous'));
      }
      if (nextSlideBtn) {
        nextSlideBtn.addEventListener('click', () => stepByDirection('next'));
      }

      // Wire marker buttons (always scroll in sequence DOM order)
      markers.forEach((btn, idx) => {
        btn.addEventListener('click', () => {
          const currentIdx = getNearestSlideIndex();
          if (idx === currentIdx && pendingTarget === null) return;
          resetToDomOrderForMarkerTrip(currentIdx);
          pendingTarget = idx;
          pendingStartLeft = track.scrollLeft;
          syncIndicators(idx);
          scrollToSlide(slides[idx]);
        });
      });

      // Live rAF marker updates on manual scroll (skipped while scripted click is in flight)
      track.addEventListener(
        'scroll',
        () => {
          if (pendingTarget === null && scrollRaf === null) {
            scrollRaf = requestAnimationFrame(() => {
              scrollRaf = null;
              const nearest = getNearestSlideIndex();
              if (nearest !== liveIndex) {
                syncIndicators(nearest);
              }
            });
          }

          if (!supportsScrollEnd) {
            clearTimeout(fallbackSettleTimer);
            fallbackSettleTimer = setTimeout(() => onSettle(true), 120);
          }
        },
        { passive: true }
      );

      if (supportsScrollEnd) {
        track.addEventListener('scrollend', () => onSettle(true));
      }

      // Initial silent setup on load (status region remains empty until user scrolls)
      updateParking(0, { lockOverflow: false });
      syncIndicators(0);
      settledIndex = 0;
    }
  }

  /* 3. Full-Screen Story Chapter Choreography & Active Rail Sync */
  const screens = Array.from(document.querySelectorAll('[data-screen]'));
  const railLinks = Array.from(document.querySelectorAll('[data-rail-target]'));

  const setActiveRail = (id) => {
    if (!id || !railLinks.length) return;
    railLinks.forEach((link) => {
      if (link.getAttribute('data-rail-target') === id) {
        link.setAttribute('aria-current', 'true');
      } else {
        link.removeAttribute('aria-current');
      }
    });
  };

  if (screens.length && 'IntersectionObserver' in window) {
    if (prefersNoReducedMotion()) {
      document.documentElement.classList.add('has-story-motion');
    }

    const firstScreen = screens[0];
    if (firstScreen) {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          firstScreen.classList.add('is-active');
        });
      });
    }

    const revealObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const visiblePx = entry.intersectionRect.height;
          if (
            entry.isIntersecting &&
            (entry.intersectionRatio >= 0.15 || visiblePx >= 120)
          ) {
            entry.target.classList.add('is-active');
          } else if (!entry.isIntersecting && entry.intersectionRatio === 0) {
            entry.target.classList.remove('is-active');
          }
        }
      },
      { threshold: [0, 0.05, 0.15, 0.35] }
    );

    screens.forEach((screen) => revealObserver.observe(screen));

    const railObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.target.id) {
            setActiveRail(entry.target.id);
          }
        }
      },
      { rootMargin: '-40% 0px -45% 0px', threshold: 0 }
    );

    screens.forEach((screen) => {
      if (screen.id) railObserver.observe(screen);
    });
  } else {
    screens.forEach((screen) => screen.classList.add('is-active'));
  }

  /* 4. Native <dialog> Verified Donation Guidance */
  const donateDialog = document.getElementById('donate-dialog');
  const dialogProgramLabel = document.querySelector('[data-dialog-program]');
  const defaultProgramText = 'General Charitable Fund';

  let supportsDisplayTransition;
  function canTransitionDisplay() {
    if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
    if (
      !window.CSS?.supports?.('transition-behavior', 'allow-discrete') ||
      !document.body
    ) {
      return false;
    }
    const probe = document.createElement('div');
    probe.style.cssText =
      'transition: display 1s allow-discrete !important; display: block;';
    document.body.appendChild(probe);
    getComputedStyle(probe).display;
    probe.style.display = 'none';
    supportsDisplayTransition = getComputedStyle(probe).display === 'block';
    probe.remove();
    return supportsDisplayTransition;
  }

  function supportsTopLayerExit() {
    return window.CSS?.supports?.('overlay', 'auto') && canTransitionDisplay();
  }

  async function closeTopLayer(element) {
    if (!element || !element.open) return;
    if (!supportsTopLayerExit()) {
      element.setAttribute('data-closing', '');
      const animations = element.getAnimations({ subtree: true });
      if (animations.length > 0) {
        await Promise.race([
          Promise.allSettled(animations.map((a) => a.finished)),
          new Promise((resolve) => setTimeout(resolve, 600)),
        ]);
      }
      if (!element.hasAttribute('data-closing')) return;
      element.removeAttribute('data-closing');
    }
    element.close();
  }

  if (donateDialog) {
    document.querySelectorAll('[data-open-donate]').forEach((trigger) => {
      trigger.addEventListener('click', () => {
        const chosen = trigger.getAttribute('data-program');
        if (dialogProgramLabel) {
          dialogProgramLabel.textContent = chosen || defaultProgramText;
        }
        if (
          !('commandForElement' in HTMLButtonElement.prototype) &&
          !donateDialog.open
        ) {
          donateDialog.showModal();
        }
      });
    });

    document.querySelectorAll('[data-close-donate]').forEach((closeBtn) => {
      closeBtn.addEventListener('click', (event) => {
        if (!supportsTopLayerExit()) {
          event.preventDefault();
          closeTopLayer(donateDialog);
        } else if (
          !('commandForElement' in HTMLButtonElement.prototype) &&
          donateDialog.open
        ) {
          donateDialog.close();
        }
      });
    });

    donateDialog.addEventListener('cancel', (event) => {
      if (!supportsTopLayerExit()) {
        event.preventDefault();
        closeTopLayer(donateDialog);
      }
    });

    if (!('closedBy' in HTMLDialogElement.prototype)) {
      donateDialog.addEventListener('click', (event) => {
        if (event.target !== donateDialog) return;
        const rect = donateDialog.getBoundingClientRect();
        const isDialogContent =
          rect.top <= event.clientY &&
          event.clientY <= rect.top + rect.height &&
          rect.left <= event.clientX &&
          event.clientX <= rect.left + rect.width;
        if (isDialogContent) return;
        closeTopLayer(donateDialog);
      });
    }
  }

  /* 5. Copy Official Link Microinteraction */
  document.querySelectorAll('[data-copy-url]').forEach((btn) => {
    const label = btn.querySelector('.copy-btn__label');
    const originalText = label ? label.textContent : btn.textContent;
    let resetTimer = null;

    const resetCopyState = () => {
      delete btn.dataset.state;
      if (label) label.textContent = originalText;
    };

    btn.addEventListener('click', async () => {
      const url = btn.getAttribute('data-copy-url');
      if (!url) return;
      try {
        await navigator.clipboard.writeText(url);
        btn.dataset.state = 'copied';
        if (label) label.textContent = '✓ Copied link';
        clearTimeout(resetTimer);
        resetTimer = setTimeout(resetCopyState, 2500);
      } catch (_) {
        if (label) label.textContent = 'Copy unavailable';
        clearTimeout(resetTimer);
        resetTimer = setTimeout(resetCopyState, 2500);
      }
    });

    btn.addEventListener('mouseleave', () => {
      if (btn.dataset.state === 'copied') {
        clearTimeout(resetTimer);
        resetTimer = setTimeout(resetCopyState, 900);
      }
    });
  });

  /* 6. Charter Reflection Switcher (manual only) */
  const charterEntries = [
    {
      quote:
        '“True generosity does not place the giver above the recipient. When we hand over rice, medicine, or a child’s schoolbook, we receive the privilege of walking beside our neighbours in dignity.”',
      pillar: 'Principle I — Dāna (Unconditional Generosity)',
      source: 'Founding Stewardship Charter · Phật Đảnh Bảo Vương Trust',
    },
    {
      quote:
        '“Relief must arrive with stillness and respect. Before distributing a single parcel, our stewards listen to elders, local clinics, and village teachers so help reaches real needs.”',
      pillar: 'Principle II — Mettā (Presence Before Aid)',
      source: 'Community Field Protocol · Lương Sơn, Nha Trang',
    },
    {
      quote:
        '“Every offering is held in public trust. We refuse inflated figures and unverified intermediaries, choosing direct temple verification and transparent seasonal field logs.”',
      pillar: 'Principle III — Sacca (Accountable Stewardship)',
      source: 'Public Ledger Standard · Phật Đảnh Bảo Vương Trust',
    },
  ];

  let charterIndex = 0;
  const charterQuote = document.querySelector('[data-charter-quote]');
  const charterPillar = document.querySelector('[data-charter-pillar]');
  const charterSource = document.querySelector('[data-charter-source]');
  const charterCounter = document.querySelector('[data-charter-counter]');
  const prevBtn = document.querySelector('[data-charter-prev]');
  const nextBtn = document.querySelector('[data-charter-next]');

  const renderCharter = () => {
    const entry = charterEntries[charterIndex];
    if (charterQuote) charterQuote.textContent = entry.quote;
    if (charterPillar) charterPillar.textContent = entry.pillar;
    if (charterSource) charterSource.textContent = entry.source;
    if (charterCounter) {
      charterCounter.textContent = `${String(charterIndex + 1).padStart(2, '0')} / ${String(
        charterEntries.length
      ).padStart(2, '0')}`;
    }
  };

  if (prevBtn && nextBtn) {
    prevBtn.addEventListener('click', () => {
      charterIndex = (charterIndex - 1 + charterEntries.length) % charterEntries.length;
      renderCharter();
    });

    nextBtn.addEventListener('click', () => {
      charterIndex = (charterIndex + 1) % charterEntries.length;
      renderCharter();
    });
  }

  /* 7. 8-State Inquiry Form Validation */
  const inquiryForm = document.querySelector('[data-inquiry-form]');
  if (inquiryForm) {
    const submitBtn = inquiryForm.querySelector('[data-submit-btn]');
    const submitLabel = submitBtn?.querySelector('.btn__label');
    const statusBox = inquiryForm.querySelector('[data-form-status]');
    const fields = Array.from(inquiryForm.querySelectorAll('.field'));
    const touched = new WeakSet();

    const defaultHelpers = new Map();
    fields.forEach((field) => {
      const helper = field.querySelector('.field__helper');
      if (helper) defaultHelpers.set(field, helper.textContent);
    });

    const validateField = (field) => {
      const input = field.querySelector('input, select, textarea');
      const helper = field.querySelector('.field__helper');
      if (!input || !helper) return true;

      const value = input.value.trim();
      let errorMsg = '';

      if (input.hasAttribute('required') && !value) {
        if (input.name === 'name') {
          errorMsg = 'Full name is empty. We need a name to address our reply. Enter your name.';
        } else if (input.name === 'email') {
          errorMsg = 'Email address is empty. Stewards reply by email only. Enter your email address.';
        } else if (input.name === 'topic') {
          errorMsg = 'No pathway was chosen. Selecting one routes your note to the right steward. Choose a pathway.';
        }
      } else if (input.type === 'email' && value && !input.checkValidity()) {
        errorMsg = 'That email format looks incomplete. A valid address needs an @ and domain. Check and re-enter it.';
      }

      if (errorMsg) {
        field.dataset.state = 'error';
        input.setAttribute('aria-invalid', 'true');
        helper.textContent = errorMsg;
        return false;
      }

      input.removeAttribute('aria-invalid');
      helper.textContent = defaultHelpers.get(field) || '';
      if (value) {
        field.dataset.state = 'success';
      } else {
        delete field.dataset.state;
      }
      return true;
    };

    fields.forEach((field) => {
      const input = field.querySelector('input, select, textarea');
      if (!input) return;

      input.addEventListener('blur', () => {
        touched.add(input);
        validateField(field);
      });
      input.addEventListener('input', () => {
        if (touched.has(input)) validateField(field);
      });
      input.addEventListener('change', () => {
        if (touched.has(input)) validateField(field);
      });
    });

    inquiryForm.addEventListener('submit', (event) => {
      event.preventDefault();
      let allValid = true;
      let firstInvalid = null;

      fields.forEach((field) => {
        const input = field.querySelector('input, select, textarea');
        if (input) touched.add(input);
        const ok = validateField(field);
        if (!ok && allValid) {
          allValid = false;
          firstInvalid = input;
        }
      });

      if (!allValid) {
        if (statusBox) {
          statusBox.dataset.tone = 'error';
          statusBox.textContent =
            'Your note could not be sent yet. Please review the highlighted fields above.';
        }
        if (firstInvalid) firstInvalid.focus();
        return;
      }

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.dataset.state = 'loading';
        if (submitLabel) submitLabel.textContent = 'Preparing note…';
      }

      setTimeout(() => {
        if (submitBtn) {
          submitBtn.disabled = false;
          delete submitBtn.dataset.state;
          if (submitLabel) submitLabel.textContent = 'Send note to council';
        }
        if (statusBox) {
          statusBox.dataset.tone = 'success';
          statusBox.textContent =
            'Your note has been recorded locally for this preview. To reach the Trust directly today, message our verified Facebook page.';
        }
        inquiryForm.reset();
        fields.forEach((field) => {
          delete field.dataset.state;
          const helper = field.querySelector('.field__helper');
          if (helper) helper.textContent = defaultHelpers.get(field) || '';
        });
      }, 360);
    });
  }
})();
