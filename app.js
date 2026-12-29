/* ==========================================================================
   CS Dev Platform — Application Script
   Vanilla ES6+ · Zero dependencies
   Handles: theme persistence, mobile menu, instant search, progress tracking,
            JSON export/import, copy buttons, clear buttons, print trigger
   ========================================================================== */
(function () {
  'use strict';

  /* ------------------------------------------------------------------------
     Constants
     ------------------------------------------------------------------------ */
  var STORAGE_KEYS = {
    theme: 'csdev.theme',
    progress: 'csdev.progress'
  };

  var SEARCH_INDEX_URL = 'search-index.json';
  var SEARCH_DEBOUNCE_MS = 120;
  var SEARCH_MIN_CHARS = 1;
  var SEARCH_MAX_RESULTS = 12;

  var TOAST_DURATION_MS = 2600;
  var COPY_LABEL_RESET_MS = 1600;

  /* ------------------------------------------------------------------------
     Small helpers
     ------------------------------------------------------------------------ */
  function $(selector, root) {
    return (root || document).querySelector(selector);
  }

  function $$(selector, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(selector));
  }

  function closestFromEvent(event, selector) {
    var target = event.target;
    if (!target || !target.closest) return null;
    return target.closest(selector);
  }

  function storageGet(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (error) {
      return null;
    }
  }

  function storageSet(key, value) {
    try {
      window.localStorage.setItem(key, value);
      return true;
    } catch (error) {
      return false;
    }
  }

  function debounce(fn, wait) {
    var timer = null;
    return function () {
      var args = arguments;
      var context = this;
      window.clearTimeout(timer);
      timer = window.setTimeout(function () {
        fn.apply(context, args);
      }, wait);
    };
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (character) {
      return {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
      }[character];
    });
  }

  /* ------------------------------------------------------------------------
     Theme (Dark / Light)
     ------------------------------------------------------------------------ */
  var themeListeners = [];

  function getPreferredTheme() {
    var stored = storageGet(STORAGE_KEYS.theme);
    if (stored === 'dark' || stored === 'light') {
      return stored;
    }
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
    return 'light';
  }

  function getCurrentTheme() {
    return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  }

  function applyTheme(theme, persist) {
    var value = theme === 'dark' ? 'dark' : 'light';

    document.documentElement.setAttribute('data-theme', value);

    if (persist) {
      storageSet(STORAGE_KEYS.theme, value);
    }

    $$('[data-theme-toggle]').forEach(function (button) {
      button.setAttribute('aria-pressed', value === 'dark' ? 'true' : 'false');
      button.setAttribute('aria-label', value === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');

      var label = button.querySelector('[data-theme-label]');
      if (label) {
        label.textContent = value === 'dark' ? 'Light' : 'Dark';
      }

      var icon = button.querySelector('[data-theme-icon]');
      if (icon) {
        icon.textContent = value === 'dark' ? '☀' : '☾';
      }
    });

    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', value === 'dark' ? '#000000' : '#ffffff');
    }

    themeListeners.forEach(function (listener) {
      try {
        listener(value);
      } catch (error) {
        /* noop */
      }
    });
  }

  function toggleTheme() {
    applyTheme(getCurrentTheme() === 'dark' ? 'light' : 'dark', true);
  }

  function initTheme() {
    applyTheme(getPreferredTheme(), false);

    $$('[data-theme-toggle]').forEach(function (button) {
      button.addEventListener('click', function (event) {
        event.preventDefault();
        toggleTheme();
      });
    });

    if (window.matchMedia) {
      var mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      var handleSystemChange = function () {
        if (!storageGet(STORAGE_KEYS.theme)) {
          applyTheme(getPreferredTheme(), false);
        }
      };

      if (mediaQuery.addEventListener) {
        mediaQuery.addEventListener('change', handleSystemChange);
      } else if (mediaQuery.addListener) {
        mediaQuery.addListener(handleSystemChange);
      }
    }
  }

  /* ------------------------------------------------------------------------
     Mobile menu
     ------------------------------------------------------------------------ */
  function initMobileMenu() {
    var toggles = $$('[data-menu-toggle]');
    if (!toggles.length) return;

    var nav = $('[data-mobile-nav]');
    if (!nav) return;

    var isOpen = false;

    function setOpen(next) {
      isOpen = !!next;
      nav.classList.toggle('is-open', isOpen);
      document.body.classList.toggle('menu-open', isOpen);

      toggles.forEach(function (toggle) {
        toggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
        toggle.setAttribute('aria-label', isOpen ? 'Close menu' : 'Open menu');
      });
    }

    toggles.forEach(function (toggle) {
      toggle.addEventListener('click', function (event) {
        event.preventDefault();
        setOpen(!isOpen);
      });
    });

    nav.addEventListener('click', function (event) {
      var link = closestFromEvent(event, 'a');
      if (link) {
        setOpen(false);
      }
    });

    document.addEventListener('click', function (event) {
      if (!isOpen) return;
      if (nav.contains(event.target)) return;

      var clickedToggle = toggles.some(function (toggle) {
        return toggle.contains(event.target);
      });
      if (clickedToggle) return;

      setOpen(false);
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && isOpen) {
        setOpen(false);
      }
    });

    if (window.matchMedia) {
      var desktopQuery = window.matchMedia('(min-width: 960px)');
      var handleDesktop = function () {
        if (desktopQuery.matches) {
          setOpen(false);
        }
      };

      if (desktopQuery.addEventListener) {
        desktopQuery.addEventListener('change', handleDesktop);
      } else if (desktopQuery.addListener) {
        desktopQuery.addListener(handleDesktop);
      }
    }

    setOpen(false);
  }

  /* ------------------------------------------------------------------------
     Instant search
     ------------------------------------------------------------------------ */
  var searchIndexPromise = null;
  var searchIndexData = null;

  function normalizeSearchItem(raw) {
    if (!raw || typeof raw !== 'object') return null;

    var title = typeof raw.title === 'string' ? raw.title.trim() : '';
    var url = typeof raw.url === 'string' ? raw.url.trim() : '';
    if (!title || !url) return null;

    var description = typeof raw.description === 'string' ? raw.description.trim() : '';
    var category = typeof raw.category === 'string' ? raw.category.trim() : '';
    var tags = Array.isArray(raw.tags)
      ? raw.tags.filter(function (tag) {
          return typeof tag === 'string';
        })
      : [];

    var haystack = [title, description, category]
      .concat(tags)
      .join(' ')
      .toLowerCase();

    return {
      title: title,
      url: url,
      description: description,
      category: category,
      tags: tags,
      titleLower: title.toLowerCase(),
      searchText: haystack
    };
  }

  function loadSearchIndex() {
    if (searchIndexData) {
      return Promise.resolve(searchIndexData);
    }

    if (searchIndexPromise) {
      return searchIndexPromise;
    }

    searchIndexPromise = fetch(SEARCH_INDEX_URL, { cache: 'force-cache' })
      .then(function (response) {
        if (!response.ok) {
          throw new Error('Search index request failed with status ' + response.status);
        }
        return response.json();
      })
      .then(function (payload) {
        var items = [];
        if (Array.isArray(payload)) {
          items = payload;
        } else if (payload && Array.isArray(payload.items)) {
          items = payload.items;
        }

        searchIndexData = items.map(normalizeSearchItem).filter(Boolean);
        return searchIndexData;
      })
      .catch(function (error) {
        searchIndexPromise = null;
        throw error;
      });

    return searchIndexPromise;
  }

  function scoreSearchItem(item, terms) {
    var score = 0;

    for (var index = 0; index < terms.length; index += 1) {
      var term = terms[index];
      if (!term) continue;

      if (item.titleLower.indexOf(term) !== -1) {
        score += 12;
      } else if (item.searchText.indexOf(term) !== -1) {
        score += 4;
      } else {
        return -1;
      }
    }

    return score;
  }

  function runSearch(query) {
    if (!searchIndexData) return [];

    var normalized = query.toLowerCase().trim();
    if (!normalized) return [];

    var terms = normalized.split(/\s+/).filter(Boolean);
    if (!terms.length) return [];

    var matches = [];

    for (var index = 0; index < searchIndexData.length; index += 1) {
      var item = searchIndexData[index];
      var score = scoreSearchItem(item, terms);
      if (score >= 0) {
        matches.push({ item: item, score: score });
      }
    }

    matches.sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      return a.item.title.localeCompare(b.item.title);
    });

    return matches.slice(0, SEARCH_MAX_RESULTS).map(function (match) {
      return match.item;
    });
  }

  function initSearchWidgets() {
    var roots = $$('[data-search]');
    if (!roots.length) return;

    roots.forEach(function (root) {
      var input = $('[data-search-input]', root);
      var resultsElement = $('[data-search-results]', root);
      if (!input || !resultsElement) return;

      var state = {
        open: false,
        activeIndex: -1,
        items: []
      };

      function setExpanded(value) {
        input.setAttribute('aria-expanded', value ? 'true' : 'false');
      }

      function close() {
        state.open = false;
        state.activeIndex = -1;
        state.items = [];
        resultsElement.classList.remove('is-open');
        resultsElement.innerHTML = '';
        setExpanded(false);
      }

      function openWith(html) {
        resultsElement.innerHTML = html;
        resultsElement.classList.add('is-open');
        state.open = true;
        setExpanded(true);
      }

      function renderStatus(message) {
        state.items = [];
        state.activeIndex = -1;
        openWith('<div class="search-status">' + escapeHtml(message) + '</div>');
      }

      function renderResults(items, query) {
        state.items = items;
        state.activeIndex = -1;

        if (!items.length) {
          renderStatus('No results for "' + query + '"');
          return;
        }

        var html = items
          .map(function (item, index) {
            var meta = item.category
              ? '<span class="search-result__meta">' + escapeHtml(item.category) + '</span>'
              : '';
            var description = item.description
              ? '<span class="search-result__desc">' + escapeHtml(item.description) + '</span>'
              : '';

            return (
              '<a class="search-result" role="option" href="' +
              escapeHtml(item.url) +
              '" data-search-result-index="' +
              index +
              '">' +
              '<span class="search-result__title">' +
              escapeHtml(item.title) +
              '</span>' +
              meta +
              description +
              '</a>'
            );
          })
          .join('');

        openWith(html);
      }

      function setActive(index) {
        var nodes = $$('.search-result', resultsElement);
        if (!nodes.length) return;

        var next = index;
        if (next < 0) next = nodes.length - 1;
        if (next >= nodes.length) next = 0;

        state.activeIndex = next;

        nodes.forEach(function (node, nodeIndex) {
          node.classList.toggle('is-active', nodeIndex === next);
        });

        var activeNode = nodes[next];
        if (activeNode && activeNode.scrollIntoView) {
          activeNode.scrollIntoView({ block: 'nearest' });
        }
      }

      var performSearch = debounce(function (query) {
        if (!query || query.trim().length < SEARCH_MIN_CHARS) {
          close();
          return;
        }

        renderStatus('Searching…');

        loadSearchIndex()
          .then(function () {
            if (input.value !== query) return;
            renderResults(runSearch(query), query);
          })
          .catch(function () {
            if (input.value !== query) return;
            renderStatus('Search is unavailable right now.');
          });
      }, SEARCH_DEBOUNCE_MS);

      input.addEventListener('focus', function () {
        loadSearchIndex().catch(function () {
          /* noop — the error is surfaced on input */
        });
      });

      input.addEventListener('input', function () {
        var value = input.value;

        if (!value.trim()) {
          close();
          return;
        }

        performSearch(value);
      });

      input.addEventListener('keydown', function (event) {
        if (event.key === 'ArrowDown') {
          if (state.open) {
            event.preventDefault();
            setActive(state.activeIndex + 1);
          }
        } else if (event.key === 'ArrowUp') {
          if (state.open) {
            event.preventDefault();
            setActive(state.activeIndex - 1);
          }
        } else if (event.key === 'Enter') {
          if (state.open && state.items.length) {
            event.preventDefault();
            var index = state.activeIndex >= 0 ? state.activeIndex : 0;
            var item = state.items[index];
            if (item) {
              window.location.href = item.url;
            }
          }
        } else if (event.key === 'Escape') {
          if (state.open) {
            event.preventDefault();
            close();
            input.blur();
          }
        }
      });

      document.addEventListener('click', function (event) {
        if (!state.open) return;
        if (root.contains(event.target)) return;
        close();
      });

      document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape' && state.open) {
          close();
        }
      });
    });
  }

  /* ------------------------------------------------------------------------
     Progress tracking (localStorage)
     ------------------------------------------------------------------------ */
  function sanitizeCompletedMap(map) {
    var clean = {};

    Object.keys(map).forEach(function (key) {
      if (typeof key !== 'string' || !key) return;

      var value = map[key];
      clean[key] = typeof value === 'string' && value ? value : new Date().toISOString();
    });

    return clean;
  }

  function readProgress() {
    var raw = storageGet(STORAGE_KEYS.progress);
    if (!raw) {
      return { version: 1, completed: {} };
    }

    try {
      var parsed = JSON.parse(raw);

      if (parsed && typeof parsed === 'object') {
        if (
          parsed.completed &&
          typeof parsed.completed === 'object' &&
          !Array.isArray(parsed.completed)
        ) {
          return {
            version: 1,
            completed: sanitizeCompletedMap(parsed.completed),
            updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null
          };
        }

        if (Array.isArray(parsed)) {
          var reduced = parsed.reduce(function (accumulator, id) {
            if (typeof id === 'string' && id) {
              accumulator[id] = new Date().toISOString();
            }
            return accumulator;
          }, {});

          return {
            version: 1,
            completed: sanitizeCompletedMap(reduced),
            updatedAt: null
          };
        }
      }
    } catch (error) {
      /* corrupted data — fall through to a clean state */
    }

    return { version: 1, completed: {} };
  }

  function writeProgress(progress) {
    progress.version = 1;
    progress.updatedAt = new Date().toISOString();

    storageSet(STORAGE_KEYS.progress, JSON.stringify(progress));

    document.dispatchEvent(
      new CustomEvent('csdev:progresschange', { detail: progress })
    );
  }

  function toggleCompleted(id) {
    var progress = readProgress();

    if (progress.completed[id]) {
      delete progress.completed[id];
    } else {
      progress.completed[id] = new Date().toISOString();
    }

    writeProgress(progress);

    return !!progress.completed[id];
  }

  function syncProgressUI() {
    var progress = readProgress();
    var completedCount = Object.keys(progress.completed).length;
    var totalButtons = $$('[data-progress-id]').length;

    $$('[data-progress-id]').forEach(function (button) {
      var id = button.getAttribute('data-progress-id');
      if (!id) return;

      var done = !!progress.completed[id];

      button.classList.toggle('is-complete', done);
      button.setAttribute('aria-pressed', done ? 'true' : 'false');

      var label = button.querySelector('[data-progress-label]');
      if (label) {
        var defaultLabel = button.getAttribute('data-label-default') || 'Mark as Completed';
        var doneLabel = button.getAttribute('data-label-done') || 'Completed';
        label.textContent = done ? doneLabel : defaultLabel;
      }
    });

    $$('[data-progress-count]').forEach(function (element) {
      element.textContent = String(completedCount);
    });

    $$('[data-progress-total]').forEach(function (element) {
      element.textContent = String(totalButtons);
    });
  }

  function initProgress() {
    document.addEventListener('click', function (event) {
      var button = closestFromEvent(event, '[data-progress-id]');
      if (!button) return;

      event.preventDefault();

      var id = button.getAttribute('data-progress-id');
      if (!id) return;

      var nowDone = toggleCompleted(id);
      syncProgressUI();

      showToast(nowDone ? 'Marked as completed.' : 'Progress updated.');
    });

    syncProgressUI();
  }

  /* ------------------------------------------------------------------------
     Progress export / import (JSON)
     ------------------------------------------------------------------------ */
  function buildProgressExport() {
    var progress = readProgress();

    return {
      app: 'cs-dev-platform',
      version: 1,
      exportedAt: new Date().toISOString(),
      completed: progress.completed
    };
  }

  function exportProgress() {
    var payload = buildProgressExport();
    var json = JSON.stringify(payload, null, 2);

    var blob = new Blob([json], { type: 'application/json' });
    var url = URL.createObjectURL(blob);

    var link = document.createElement('a');
    var stamp = new Date().toISOString().slice(0, 10);

    link.href = url;
    link.download = 'csdev-progress-' + stamp + '.json';

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    window.setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1000);

    showToast('Progress exported.');
  }

  function extractCompletedFromImport(parsed) {
    if (!parsed || typeof parsed !== 'object') return null;

    if (
      parsed.completed &&
      typeof parsed.completed === 'object' &&
      !Array.isArray(parsed.completed)
    ) {
      return parsed.completed;
    }

    if (parsed.progress && typeof parsed.progress === 'object') {
      var inner = parsed.progress;

      if (
        inner.completed &&
        typeof inner.completed === 'object' &&
        !Array.isArray(inner.completed)
      ) {
        return inner.completed;
      }
    }

    if (Array.isArray(parsed)) {
      return parsed.reduce(function (accumulator, id) {
        if (typeof id === 'string' && id) {
          accumulator[id] = new Date().toISOString();
        }
        return accumulator;
      }, {});
    }

    return null;
  }

  function importProgressFromText(text) {
    var parsed;

    try {
      parsed = JSON.parse(text);
    } catch (error) {
      throw new Error('The selected file is not valid JSON.');
    }

    var incoming = extractCompletedFromImport(parsed);
    if (!incoming) {
      throw new Error('No progress data was found in that file.');
    }

    var cleanIncoming = sanitizeCompletedMap(incoming);
    var current = readProgress();
    var merged = {};

    Object.keys(current.completed).forEach(function (key) {
      merged[key] = current.completed[key];
    });

    Object.keys(cleanIncoming).forEach(function (key) {
      merged[key] = cleanIncoming[key];
    });

    writeProgress({ version: 1, completed: merged });
    syncProgressUI();

    return Object.keys(cleanIncoming).length;
  }

  function initProgressTransfer() {
    $$('[data-export-progress]').forEach(function (button) {
      button.addEventListener('click', function (event) {
        event.preventDefault();
        exportProgress();
      });
    });

    var input = $('[data-import-input]');
    if (!input) return;

    $$('[data-import-progress]').forEach(function (button) {
      button.addEventListener('click', function (event) {
        event.preventDefault();
        input.click();
      });
    });

    input.addEventListener('change', function () {
      var file = input.files && input.files[0];
      if (!file) return;

      var reader = new FileReader();

      reader.onload = function () {
        try {
          var count = importProgressFromText(String(reader.result || ''));
          showToast(
            'Imported ' + count + ' completed item' + (count === 1 ? '' : 's') + '.'
          );
        } catch (error) {
          showToast(error.message || 'Import failed.', true);
        } finally {
          input.value = '';
        }
      };

      reader.onerror = function () {
        showToast('Could not read the selected file.', true);
        input.value = '';
      };

      reader.readAsText(file);
    });
  }

  /* ------------------------------------------------------------------------
     Toast notifications
     ------------------------------------------------------------------------ */
  var toastContainer = null;

  function ensureToastContainer() {
    if (toastContainer) return toastContainer;

    toastContainer = document.createElement('div');
    toastContainer.className = 'toast-container';
    toastContainer.setAttribute('aria-live', 'polite');
    toastContainer.setAttribute('aria-atomic', 'true');

    document.body.appendChild(toastContainer);

    return toastContainer;
  }

  function showToast(message, isError) {
    var container = ensureToastContainer();

    var toast = document.createElement('div');
    toast.className = 'toast' + (isError ? ' toast--error' : '');
    toast.textContent = message;

    container.appendChild(toast);

    window.setTimeout(function () {
      toast.classList.add('toast--leaving');

      window.setTimeout(function () {
        if (toast.parentNode) {
          toast.parentNode.removeChild(toast);
        }
      }, 220);
    }, TOAST_DURATION_MS);
  }

  /* ------------------------------------------------------------------------
     Copy buttons
     ------------------------------------------------------------------------ */
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }

    return new Promise(function (resolve, reject) {
      var textarea = document.createElement('textarea');

      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.top = '-1000px';
      textarea.style.opacity = '0';

      document.body.appendChild(textarea);
      textarea.select();

      try {
        var successful = document.execCommand('copy');
        document.body.removeChild(textarea);

        if (successful) {
          resolve();
        } else {
          reject(new Error('Copy command failed.'));
        }
      } catch (error) {
        document.body.removeChild(textarea);
        reject(error);
      }
    });
  }

  function resolveCopyTarget(button) {
    var selector =
      button.getAttribute('data-copy-selector') || button.getAttribute('data-copy');

    if (selector && selector !== 'true') {
      var node = document.querySelector(selector);
      if (node) {
        return node.innerText != null ? node.innerText : node.textContent;
      }
    }

    var scope = button.closest
      ? button.closest('.code-block, .copy-scope')
      : null;

    if (scope) {
      var code =
        scope.querySelector('pre code') ||
        scope.querySelector('pre') ||
        scope.querySelector('code');

      if (code) {
        return code.innerText != null ? code.innerText : code.textContent;
      }
    }

    return null;
  }

  function initCopyButtons() {
    document.addEventListener('click', function (event) {
      var button = closestFromEvent(event, '[data-copy], [data-copy-selector]');
      if (!button) return;

      event.preventDefault();

      var text = resolveCopyTarget(button);
      if (text == null) return;

      var labelElement = button.querySelector('[data-copy-label]');
      var originalLabel = labelElement
        ? labelElement.textContent
        : button.textContent;

      copyText(text)
        .then(function () {
          var copiedLabel = button.getAttribute('data-copied-label') || 'Copied!';

          button.classList.add('is-copied');

          if (labelElement) {
            labelElement.textContent = copiedLabel;
          } else {
            button.textContent = copiedLabel;
          }

          window.setTimeout(function () {
            button.classList.remove('is-copied');

            if (labelElement) {
              labelElement.textContent = originalLabel;
            } else {
              button.textContent = originalLabel;
            }
          }, COPY_LABEL_RESET_MS);
        })
        .catch(function () {
          showToast('Copy failed. Please select the text manually.', true);
        });
    });
  }

  /* ------------------------------------------------------------------------
     Clear buttons (tool templates)
     ------------------------------------------------------------------------ */
  function initClearButtons() {
    document.addEventListener('click', function (event) {
      var button = closestFromEvent(event, '[data-clear]');
      if (!button) return;

      event.preventDefault();

      var selector = button.getAttribute('data-clear');

      if (!selector || selector === 'true') {
        var scope = button.closest
          ? button.closest('.copy-scope, .tool-panel, form')
          : null;

        var field = scope ? scope.querySelector('textarea, input[type="text"]') : null;

        if (field) {
          field.value = '';
          field.dispatchEvent(new Event('input', { bubbles: true }));
          field.focus();
        }

        return;
      }

      $$(selector).forEach(function (target) {
        if (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT') {
          target.value = '';
          target.dispatchEvent(new Event('input', { bubbles: true }));
        } else {
          target.textContent = '';
        }
      });
    });
  }

  /* ------------------------------------------------------------------------
     Print / Export as PDF
     ------------------------------------------------------------------------ */
  function initPrintButtons() {
    $$('[data-print-page]').forEach(function (button) {
      button.addEventListener('click', function (event) {
        event.preventDefault();
        window.print();
      });
    });
  }

  /* ------------------------------------------------------------------------
     Cross-tab sync
     ------------------------------------------------------------------------ */
  function initStorageSync() {
    window.addEventListener('storage', function (event) {
      if (event.key === STORAGE_KEYS.progress) {
        syncProgressUI();
      }

      if (event.key === STORAGE_KEYS.theme) {
        applyTheme(getPreferredTheme(), false);
      }
    });
  }

  /* ------------------------------------------------------------------------
     Bootstrap
     ------------------------------------------------------------------------ */
  function init() {
    initTheme();
    initMobileMenu();
    initSearchWidgets();
    initProgress();
    initProgressTransfer();
    initCopyButtons();
    initClearButtons();
    initPrintButtons();
    initStorageSync();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();