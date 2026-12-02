/* Phật Đảnh Bảo Vương Trust & Charity — Homepage Interactions
 * Progressive native Popover navbar, Hero vow tabs, Charter switcher,
 * Native <dialog> with closedby & Invoker Command fallbacks, and 8-state form validation.
 */

(() => {
  'use strict';

  /* 1. Conditional Popover API polyfill (only when native support is absent) */
  if (!Object.hasOwn(HTMLElement.prototype, 'popover')) {
    import('https://unpkg.com/@oddbird/popover-polyfill@latest/dist/popover.min.js').catch(() => {});
  }

  /* 2. Responsive Navbar — measures inline fit via ResizeObserver */
  const header = document.querySelector('[data-header]');
  const headerInner = document.querySelector('[data-header-inner]');
  const menuTrigger = document.querySelector('[data-menu-trigger]');
  const siteMenu = document.querySelector('[data-site-menu]');

  if (header && headerInner && menuTrigger && siteMenu) {
    let lastHeaderWidth = 0;

    const syncNavLayout = () => {
      const currentWidth = header.clientWidth;
      const isWideNow = header.classList.contains('is-wide');

      // While collapsed, only re-measure when the header grows to avoid thrashing
      if (!isWideNow && currentWidth <= lastHeaderWidth && lastHeaderWidth > 0) {
        return;
      }
      lastHeaderWidth = currentWidth;

      const wasPopoverOpen = !isWideNow && siteMenu.matches(':popover-open');

      header.classList.add('is-measuring', 'is-wide');
      siteMenu.removeAttribute('popover');
      const fitsInline = headerInner.scrollWidth <= headerInner.clientWidth + 1;

      if (fitsInline) {
        header.classList.add('is-wide');
        menuTrigger.setAttribute('aria-expanded', 'false');
      } else {
        header.classList.remove('is-wide');
        siteMenu.setAttribute('popover', 'auto');
        if (wasPopoverOpen && typeof siteMenu.showPopover === 'function') {
          try {
            siteMenu.showPopover();
          } catch (_) {
            // Ignore if top-layer state changed mid-resize
          }
        }
      }

      requestAnimationFrame(() => {
        header.classList.remove('is-measuring');
      });
    };

    siteMenu.addEventListener('toggle', (event) => {
      menuTrigger.setAttribute('aria-expanded', event.newState === 'open' ? 'true' : 'false');
    });

    // Close collapsed mobile popover after navigating to an in-page section
    siteMenu.addEventListener('click', (event) => {
      if (header.classList.contains('is-wide')) return;
      const target = event.target.closest('a, button');
      if (target && typeof siteMenu.hidePopover === 'function' && siteMenu.matches(':popover-open')) {
        siteMenu.hidePopover();
      }
    });

    const ro = new ResizeObserver(syncNavLayout);
    ro.observe(header);
    ro.observe(siteMenu);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(syncNavLayout);
    }
    syncNavLayout();
  }

  /* 3. Hero Guiding Vows Tablist (Manual keyboard-accessible switcher) */
  const vowCopy = [
    'Every parcel of rice, folded blanket, and medical stipend is prepared at the sanctuary and delivered directly to families in Khánh Hòa.',
    'Before each academic term, notebooks, textbooks, and study stipends reach children in highland and coastal communities so learning stays uninterrupted.',
    'When seasonal storms isolate mountain villages, volunteer convoys depart from Lương Sơn carrying dry grain, clean water, and shelter supplies.'
  ];

  const vowTabs = Array.from(document.querySelectorAll('[data-vow-index]'));
  const vowPanel = document.getElementById('panel-vow');

  if (vowTabs.length && vowPanel) {
    const activateVow = (index, moveFocus = false) => {
      vowTabs.forEach((tab, idx) => {
        const selected = idx === index;
        tab.setAttribute('aria-selected', String(selected));
        tab.tabIndex = selected ? 0 : -1;
        if (selected) {
          vowPanel.setAttribute('aria-labelledby', tab.id);
          vowPanel.textContent = vowCopy[index];
          if (moveFocus) tab.focus();
        }
      });
    };

    vowTabs.forEach((tab, idx) => {
      tab.addEventListener('click', () => activateVow(idx));
      tab.addEventListener('keydown', (event) => {
        if (event.key === 'ArrowRight') {
          event.preventDefault();
          activateVow((idx + 1) % vowTabs.length, true);
        } else if (event.key === 'ArrowLeft') {
          event.preventDefault();
          activateVow((idx - 1 + vowTabs.length) % vowTabs.length, true);
        } else if (event.key === 'Home') {
          event.preventDefault();
          activateVow(0, true);
        } else if (event.key === 'End') {
          event.preventDefault();
          activateVow(vowTabs.length - 1, true);
        }
      });
    });
  }

  /* 4. Charter Reflections Switcher (Manual prev/next, no auto-advance) */
  const charterEntries = [
    {
      quote: '“True generosity does not place the giver above the recipient. When we hand over rice, medicine, or a child’s schoolbook, we receive the privilege of walking beside our neighbours in dignity.”',
      pillar: 'Principle I — Dāna (Unconditional Generosity)',
      source: 'Founding Stewardship Charter · Phật Đảnh Bảo Vương Trust'
    },
    {
      quote: '“Relief must arrive with stillness and respect. Before distributing a single parcel, our stewards listen to elders, local clinics, and village teachers so help reaches real needs.”',
      pillar: 'Principle II — Mettā (Presence Before Aid)',
      source: 'Community Field Protocol · Lương Sơn, Nha Trang'
    },
    {
      quote: '“Every offering is held in public trust. We refuse inflated figures and unverified intermediaries, choosing direct temple verification and transparent seasonal field logs.”',
      pillar: 'Principle III — Sacca (Accountable Stewardship)',
      source: 'Public Ledger Standard · Phật Đảnh Bảo Vương Trust'
    }
  ];

  let charterIndex = 0;
  const charterQuote = document.querySelector('[data-charter-quote]');
  const charterPillar = document.querySelector('[data-charter-pillar]');
  const charterSource = document.querySelector('[data-charter-source]');
  const charterCounter = document.querySelector('[data-charter-counter]');
  const prevCharterBtn = document.querySelector('[data-charter-prev]');
  const nextCharterBtn = document.querySelector('[data-charter-next]');

  const renderCharter = () => {
    const entry = charterEntries[charterIndex];
    if (charterQuote) charterQuote.textContent = entry.quote;
    if (charterPillar) charterPillar.textContent = entry.pillar;
    if (charterSource) charterSource.textContent = entry.source;
    if (charterCounter) {
      charterCounter.textContent = `${String(charterIndex + 1).padStart(2, '0')} / ${String(charterEntries.length).padStart(2, '0')}`;
    }
  };

  if (prevCharterBtn && nextCharterBtn) {
    prevCharterBtn.addEventListener('click', () => {
      charterIndex = (charterIndex - 1 + charterEntries.length) % charterEntries.length;
      renderCharter();
    });
    nextCharterBtn.addEventListener('click', () => {
      charterIndex = (charterIndex + 1) % charterEntries.length;
      renderCharter();
    });
  }

  /* 5. Native <dialog> Donate Verification Modal + Fallbacks */
  const donateDialog = document.getElementById('donate-dialog');
  const dialogProgramLabel = document.querySelector('[data-dialog-program]');
  const donateTriggers = document.querySelectorAll('[data-open-donate]');

  if (donateDialog) {
    const supportsInvokerCommands = 'commandForElement' in HTMLButtonElement.prototype;

    donateTriggers.forEach((btn) => {
      btn.addEventListener('click', () => {
        if (dialogProgramLabel) {
          dialogProgramLabel.textContent = btn.dataset.program || 'General Charitable Fund';
        }
        if (!supportsInvokerCommands && !donateDialog.open) {
          donateDialog.showModal();
        }
      });
    });

    donateDialog.addEventListener('close', () => {
      donateDialog.returnValue = '';
    });

    // Mandatory Safari fallback for closedby="any" light dismiss
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const isOutsideDialog = (event) => {
        const rect = donateDialog.getBoundingClientRect();
        return (
          event.clientX < rect.left ||
          event.clientX > rect.right ||
          event.clientY < rect.top ||
          event.clientY > rect.bottom
        );
      };

      let pressedOutside = false;
      donateDialog.addEventListener('pointerdown', (event) => {
        pressedOutside = isOutsideDialog(event);
      });
      donateDialog.addEventListener('pointerup', (event) => {
        if (pressedOutside && isOutsideDialog(event)) {
          donateDialog.close();
        }
        pressedOutside = false;
      });
    }
  }

  /* 6. Copy-to-clipboard microinteraction (label swaps inline, zero toast) */
  document.querySelectorAll('[data-copy-url]').forEach((button) => {
    let resetTimer = null;

    const resetCopyState = () => {
      delete button.dataset.state;
      if (resetTimer) {
        clearTimeout(resetTimer);
        resetTimer = null;
      }
    };

    button.addEventListener('click', async () => {
      const url = button.dataset.copyUrl;
      if (!url) return;
      try {
        await navigator.clipboard.writeText(url);
        button.dataset.state = 'copied';
        if (resetTimer) clearTimeout(resetTimer);
        resetTimer = setTimeout(resetCopyState, 2500);
      } catch (_) {
        // Fallback selection prompt if clipboard permission denied
        window.prompt('Copy official Trust URL:', url);
      }
    });

    button.addEventListener('mouseleave', () => {
      if (button.dataset.state === 'copied') {
        resetCopyState();
      }
    });
  });

  /* 7. Inquiry Form — 8-State Touched-on-Blur Validation */
  const form = document.querySelector('[data-inquiry-form]');
  const submitBtn = document.querySelector('[data-submit-btn]');
  const formStatus = document.querySelector('[data-form-status]');

  if (form && submitBtn && formStatus) {
    const validators = {
      name: (val) => {
        if (!val.trim()) return 'Name is missing. We need a name to address our reply—enter your full name.';
        if (val.trim().length < 2) return 'Name is too short. Enter at least two characters.';
        return '';
      },
      email: (val) => {
        if (!val.trim()) return 'Email address is missing. Add an email so our stewards can reply.';
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim())) {
          return 'Email address looks incomplete. Include an @ sign and domain, such as name@domain.org.';
        }
        return '';
      },
      topic: (val) => {
        if (!val) return 'Pathway not selected. Choose how you wish to connect so we can route your note.';
        return '';
      }
    };

    const defaultHelpers = new Map();
    const fields = Array.from(form.querySelectorAll('.field'));

    fields.forEach((fieldEl) => {
      const helper = fieldEl.querySelector('.field__helper');
      const control = fieldEl.querySelector('input, select, textarea');
      if (control && helper) {
        defaultHelpers.set(control.name, helper.textContent);
      }
    });

    const validateControl = (control) => {
      const rule = validators[control.name];
      if (!rule) return true;

      const fieldEl = control.closest('.field');
      const helper = fieldEl ? fieldEl.querySelector('.field__helper') : null;
      const errorMsg = rule(control.value);

      if (errorMsg) {
        fieldEl.dataset.state = 'error';
        control.setAttribute('aria-invalid', 'true');
        delete control.dataset.state;
        if (helper) helper.textContent = errorMsg;
        return false;
      }

      fieldEl.dataset.state = 'valid';
      control.removeAttribute('aria-invalid');
      control.dataset.state = 'valid';
      if (helper) helper.textContent = defaultHelpers.get(control.name) || '';
      return true;
    };

    fields.forEach((fieldEl) => {
      const control = fieldEl.querySelector('input, select, textarea');
      if (!control || !validators[control.name]) return;

      control.addEventListener('blur', () => {
        control.dataset.touched = 'true';
        validateControl(control);
      });

      const liveEvent = control.tagName === 'SELECT' ? 'change' : 'input';
      control.addEventListener(liveEvent, () => {
        if (control.dataset.touched === 'true') {
          validateControl(control);
        }
      });
    });

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      formStatus.textContent = '';
      delete formStatus.dataset.tone;

      const controls = Array.from(form.querySelectorAll('input, select, textarea')).filter(
        (el) => Boolean(validators[el.name])
      );

      let firstInvalid = null;
      controls.forEach((control) => {
        control.dataset.touched = 'true';
        const ok = validateControl(control);
        if (!ok && !firstInvalid) firstInvalid = control;
      });

      if (firstInvalid) {
        formStatus.dataset.tone = 'error';
        formStatus.textContent = 'Check the highlighted fields above before sending your inquiry.';
        firstInvalid.focus();
        return;
      }

      // Minimum 350ms visible loading duration to prevent flash
      submitBtn.disabled = true;
      submitBtn.dataset.state = 'loading';
      submitBtn.setAttribute('aria-busy', 'true');

      setTimeout(() => {
        submitBtn.disabled = false;
        delete submitBtn.dataset.state;
        submitBtn.removeAttribute('aria-busy');

        const chosenTopic = form.querySelector('#donor-topic');
        const topicLabel = chosenTopic && chosenTopic.selectedOptions[0]
          ? chosenTopic.selectedOptions[0].textContent
          : 'your inquiry';

        form.reset();
        fields.forEach((fieldEl) => {
          delete fieldEl.dataset.state;
          const ctrl = fieldEl.querySelector('input, select, textarea');
          const helper = fieldEl.querySelector('.field__helper');
          if (ctrl) {
            delete ctrl.dataset.touched;
            delete ctrl.dataset.state;
            ctrl.removeAttribute('aria-invalid');
            if (helper) helper.textContent = defaultHelpers.get(ctrl.name) || '';
          }
        });

        formStatus.dataset.tone = 'success';
        formStatus.textContent = `Draft prepared for “${topicLabel}”. Because this static site does not transmit personal data to a server, message our official Facebook page directly for immediate verification.`;
      }, 420);
    });
  }
})();
