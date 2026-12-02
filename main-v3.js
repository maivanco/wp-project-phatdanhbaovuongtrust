/* Phật Đảnh Bảo Vương Trust & Charity — Version 3 Full-Screen Chronicle
 * Full-screen chapter choreography (IntersectionObserver + quiet chapter rail),
 * Scroll-Driven reading progress fallback, Invoker Commands & <dialog> fallbacks,
 * manual Charter switcher, copy-to-clipboard, and 8-state inquiry form validation.
 */

(() => {
  'use strict';

  const prefersNoReducedMotion = () =>
    window.matchMedia('(prefers-reduced-motion: no-preference)').matches;

  /* ------------------------------------------------------------------------
     1. Conditional Invoker Commands API Polyfill (feature-detected)
     ------------------------------------------------------------------------ */
  if (!('commandForElement' in HTMLButtonElement.prototype)) {
    import('https://esm.run/invokers-polyfill').catch(() => { });
  }

  /* ------------------------------------------------------------------------
     2. Scroll Progress Fallback (only when native animation-timeline: scroll()
        is unavailable; respects prefers-reduced-motion)
     ------------------------------------------------------------------------ */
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

  /* ------------------------------------------------------------------------
     3. Full-Screen Story Chapter Choreography & Active Rail Sync
        Each full-screen section smoothly reveals its staged content on entry
        and resets only after leaving the viewport completely so scrolling
        through the story always feels alive and unmistakable.
     ------------------------------------------------------------------------ */
  const screens = Array.from(document.querySelectorAll('[data-screen]'));
  const railLinks = Array.from(document.querySelectorAll('[data-rail-target]'));

    const setActiveRail = (id) => {
      if (!id || !railLinks.length) return;
      railLinks.forEach((link) => {
        const match = link.getAttribute('data-rail-target') === id;
        if (match) {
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

      // Activate opening screen smoothly on initial frame
      const firstScreen = screens[0];
      if (firstScreen) {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            firstScreen.classList.add('is-active');
          });
        });
      }

      // Reveal observer: triggers cleanly as soon as a new full-screen chapter
      // enters view (works on both desktop 100dvh screens and taller mobile stacks),
      // and resets only after completely leaving the viewport.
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
        {
          threshold: [0, 0.05, 0.15, 0.35],
        }
      );

          screens.forEach((screen) => revealObserver.observe(screen));

          // Active chapter rail sync: highlights the section dominating viewport center
          const railObserver = new IntersectionObserver(
            (entries) => {
              for (const entry of entries) {
                  if (entry.isIntersecting && entry.target.id) {
                    setActiveRail(entry.target.id);
                  }
                }
              },
              {
                    rootMargin: '-40% 0px -45% 0px',
                      threshold: 0,
      }
    );

          screens.forEach((screen) => {
            if (screen.id) railObserver.observe(screen);
          });
        } else {
        screens.forEach((screen) => screen.classList.add('is-active'));
      }

  /* ------------------------------------------------------------------------
     4. Native <dialog> Verified Donation Guidance
     ------------------------------------------------------------------------ */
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

      /* ------------------------------------------------------------------------
         5. Copy Official Link Microinteraction (inline label swap, no toast)
         ------------------------------------------------------------------------ */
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

      /* ------------------------------------------------------------------------
         6. Charter Reflection Switcher (manual only, no auto-advance)
         ------------------------------------------------------------------------ */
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

      /* ------------------------------------------------------------------------
         7. 8-State Inquiry Form Validation (blur-touched pattern, 3-part errors)
         ------------------------------------------------------------------------ */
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
            if (touched.has(input)) {
              validateField(field);
            }
          });

          input.addEventListener('change', () => {
            if (touched.has(input)) {
              validateField(field);
            }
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
    }) ();
