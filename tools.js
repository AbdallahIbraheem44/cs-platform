/* ==========================================================================
   CS Dev Platform — Phase 1 Interactive Tools
   Vanilla ES6+ · Zero dependencies
   Reads ?tool=<id> from the URL, defaults to json_formatter, renders the
   matching UI into #tool-root and its SEO content into #tool-seo.
   ========================================================================== */
(function () {
  'use strict';

  /* ========================================================================
     Utilities
     ======================================================================== */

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

  function qs(selector, root) {
    return (root || document).querySelector(selector);
  }

  function qsa(selector, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(selector));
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

  function copyToClipboard(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(
        function () { return true; },
        function () { return false; }
      );
    }
    return new Promise(function (resolve) {
      var textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.top = '-1000px';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        var ok = document.execCommand('copy');
        document.body.removeChild(textarea);
        resolve(ok);
      } catch (error) {
        document.body.removeChild(textarea);
        resolve(false);
      }
    });
  }

  function flashCopyButton(button, originalLabel) {
    if (!button) return;
    var original = originalLabel || button.textContent;
    button.textContent = 'Copied!';
    button.classList.add('is-copied');
    window.setTimeout(function () {
      button.textContent = original;
      button.classList.remove('is-copied');
    }, 1600);
  }

  function arrayBufferToHex(buffer) {
    var bytes = new Uint8Array(buffer);
    var hex = '';
    for (var i = 0; i < bytes.length; i++) {
      hex += bytes[i].toString(16).padStart(2, '0');
    }
    return hex;
  }

  function encodeBase64Utf8(text) {
    var bytes = new TextEncoder().encode(text);
    var binary = '';
    for (var i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  function decodeBase64Utf8(b64) {
    var binary = atob(b64);
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  }

  function base64UrlDecode(input) {
    var normalized = input.replace(/-/g, '+').replace(/_/g, '/');
    var pad = normalized.length % 4;
    if (pad === 2) {
      normalized += '==';
    } else if (pad === 3) {
      normalized += '=';
    } else if (pad === 1) {
      throw new Error('Invalid base64url length.');
    }
    return decodeBase64Utf8(normalized);
  }

  function generateUuidV4() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    var bytes = new Uint8Array(16);
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      crypto.getRandomValues(bytes);
    } else {
      for (var i = 0; i < 16; i++) {
        bytes[i] = Math.floor(Math.random() * 256);
      }
    }
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    var hex = '';
    for (var j = 0; j < 16; j++) {
      hex += bytes[j].toString(16).padStart(2, '0');
    }
    return (
      hex.slice(0, 8) + '-' +
      hex.slice(8, 12) + '-' +
      hex.slice(12, 16) + '-' +
      hex.slice(16, 20) + '-' +
      hex.slice(20, 32)
    );
  }

  /* ========================================================================
     Tool Registry
     ======================================================================== */

  var TOOLS = {

    /* --------------------------------------------------------------------
       JSON Formatter
       -------------------------------------------------------------------- */
    json_formatter: {
      title: 'JSON Formatter, Validator & Minifier',
      description: 'Beautify, validate, and minify JSON payloads instantly — right in your browser. Choose your indentation, spot syntax errors immediately, and copy the result with a single click.',
      badge: 'JSON · Format · Validate',
      render: renderJsonFormatter,
      seo: seoJsonFormatter
    },

    /* --------------------------------------------------------------------
       Base64
       -------------------------------------------------------------------- */
    base64: {
      title: 'Base64 Encoder / Decoder',
      description: 'Encode and decode Base64 strings with full UTF-8 support. Perfect for data URLs, API payloads, and binary-safe text transport.',
      badge: 'Base64 · Encode · Decode',
      render: renderBase64,
      seo: seoBase64
    },

    /* --------------------------------------------------------------------
       Regex Tester
       -------------------------------------------------------------------- */
    regex_tester: {
      title: 'Regex Tester',
      description: 'Test JavaScript regular expressions with live highlighting, match counts, and match groups. Supports the g, i, and m flags.',
      badge: 'Regex · Match · Flags',
      render: renderRegexTester,
      seo: seoRegexTester
    },

    /* --------------------------------------------------------------------
       UUID Generator
       -------------------------------------------------------------------- */
    uuid_generator: {
      title: 'UUID Generator',
      description: 'Generate cryptographically random v4 UUIDs in bulk. Uses the browser\u2019s built-in crypto.randomUUID() — no network round-trips, no tracking.',
      badge: 'UUID · v4 · Bulk',
      render: renderUuidGenerator,
      seo: seoUuidGenerator
    },

    /* --------------------------------------------------------------------
       Hash Generator
       -------------------------------------------------------------------- */
    hash_generator: {
      title: 'SHA-256 & SHA-1 Hash Generator',
      description: 'Compute SHA-256 and SHA-1 digests from any text using the browser\u2019s native Web Crypto API. Every hash is computed locally in your tab.',
      badge: 'Hash · SHA-256 · SHA-1',
      render: renderHashGenerator,
      seo: seoHashGenerator
    },

    /* --------------------------------------------------------------------
       Timestamp Converter
       -------------------------------------------------------------------- */
    timestamp_converter: {
      title: 'Unix Timestamp Converter',
      description: 'Convert Unix timestamps to ISO, UTC, and local dates — and convert dates back to Unix seconds with millisecond precision.',
      badge: 'Unix · ISO · Local',
      render: renderTimestampConverter,
      seo: seoTimestampConverter
    },

    /* --------------------------------------------------------------------
       URL Encoder
       -------------------------------------------------------------------- */
    url_encoder: {
      title: 'URL Encoder / Decoder',
      description: 'Encode and decode URI components safely for query strings, path segments, and redirect URLs using native encodeURIComponent and decodeURIComponent.',
      badge: 'URL · URI · Percent',
      render: renderUrlEncoder,
      seo: seoUrlEncoder
    },

    /* --------------------------------------------------------------------
       JWT Decoder
       -------------------------------------------------------------------- */
    jwt_decoder: {
      title: 'JWT Decoder',
      description: 'Decode JSON Web Token headers and payloads locally, inspect standard claims, and check whether the token has expired. Nothing is uploaded.',
      badge: 'JWT · Decode · Inspect',
      render: renderJwtDecoder,
      seo: seoJwtDecoder
    }
  };

  /* ========================================================================
     Tool 1 — JSON Formatter
     ======================================================================== */

  function renderJsonFormatter(root) {
    root.innerHTML = [
      '<div class="tool-layout">',
      '  <section class="tool-panel" aria-labelledby="json-input-label">',
      '    <div class="tool-panel__header">',
      '      <h2 class="tool-panel__title" id="json-input-label">Input</h2>',
      '      <div class="tool-actions">',
      '        <button class="btn btn-ghost btn-sm" type="button" id="json-clear">Clear</button>',
      '      </div>',
      '    </div>',
      '    <div class="tool-panel__body">',
      '      <label class="sr-only" for="json-input">JSON input</label>',
      '      <textarea id="json-input" class="tool-textarea" spellcheck="false" autocapitalize="off" autocomplete="off" placeholder=\'{"name":"CS Dev Platform","features":["tools","guides","resources"],"free":true}\'></textarea>',
      '    </div>',
      '  </section>',
      '  <section class="tool-panel" aria-labelledby="json-output-label">',
      '    <div class="tool-panel__header">',
      '      <h2 class="tool-panel__title" id="json-output-label">Output</h2>',
      '      <div class="tool-actions">',
      '        <button class="btn btn-ghost btn-sm" type="button" id="json-copy">Copy</button>',
      '      </div>',
      '    </div>',
      '    <div class="tool-panel__body">',
      '      <div class="tool-output" id="json-output" aria-live="polite" role="status"></div>',
      '    </div>',
      '  </section>',
      '</div>',
      '<div class="tool-toolbar">',
      '  <label for="json-indent">Indent:</label>',
      '  <select id="json-indent" aria-label="Indentation">',
      '    <option value="2" selected>2 spaces</option>',
      '    <option value="4">4 spaces</option>',
      '    <option value="8">8 spaces</option>',
      '    <option value="tab">Tab</option>',
      '  </select>',
      '  <button class="btn btn-primary" type="button" id="json-format">Format</button>',
      '  <button class="btn btn-secondary" type="button" id="json-minify">Minify</button>',
      '  <button class="btn btn-secondary" type="button" id="json-validate">Validate</button>',
      '</div>'
    ].join('\n');

    var input = qs('#json-input', root);
    var output = qs('#json-output', root);
    var indentSelect = qs('#json-indent', root);
    var formatBtn = qs('#json-format', root);
    var minifyBtn = qs('#json-minify', root);
    var validateBtn = qs('#json-validate', root);
    var copyBtn = qs('#json-copy', root);
    var clearBtn = qs('#json-clear', root);

    function setOutput(text) {
      output.textContent = text;
    }

    function getIndent() {
      var value = indentSelect.value;
      if (value === 'tab') return '\t';
      return parseInt(value, 10) || 2;
    }

    function parseInput() {
      var raw = input.value.trim();
      if (!raw) {
        return { ok: false, error: 'Enter some JSON in the input panel first.' };
      }
      try {
        return { ok: true, data: JSON.parse(raw) };
      } catch (error) {
        return { ok: false, error: error.message };
      }
    }

    formatBtn.addEventListener('click', function () {
      var result = parseInput();
      if (!result.ok) {
        setOutput('Invalid JSON: ' + result.error);
        return;
      }
      setOutput(JSON.stringify(result.data, null, getIndent()));
    });

    minifyBtn.addEventListener('click', function () {
      var result = parseInput();
      if (!result.ok) {
        setOutput('Invalid JSON: ' + result.error);
        return;
      }
      var minified = JSON.stringify(result.data);
      setOutput(minified + '\n\n(' + minified.length + ' characters)');
    });

    validateBtn.addEventListener('click', function () {
      var result = parseInput();
      if (!result.ok) {
        setOutput('Invalid JSON: ' + result.error);
        return;
      }
      var data = result.data;
      var summary;
      if (Array.isArray(data)) {
        summary = 'Valid JSON — array with ' + data.length + ' item' + (data.length === 1 ? '' : 's') + '.';
      } else if (data && typeof data === 'object') {
        var keys = Object.keys(data).length;
        summary = 'Valid JSON — object with ' + keys + ' top-level key' + (keys === 1 ? '' : 's') + '.';
      } else {
        summary = 'Valid JSON — primitive value (' + typeof data + ').';
      }
      setOutput(summary);
    });

    copyBtn.addEventListener('click', function () {
      var text = output.textContent;
      if (!text) return;
      copyToClipboard(text).then(function (ok) {
        if (ok) flashCopyButton(copyBtn, 'Copy');
      });
    });

    clearBtn.addEventListener('click', function () {
      input.value = '';
      output.textContent = '';
      input.focus();
    });
  }

  /* ========================================================================
     Tool 2 — Base64 Encoder / Decoder
     ======================================================================== */

  function renderBase64(root) {
    root.innerHTML = [
      '<div class="tool-toolbar">',
      '  <button class="btn btn-primary" type="button" id="b64-mode-encode">Encode</button>',
      '  <button class="btn btn-secondary" type="button" id="b64-mode-decode">Decode</button>',
      '</div>',
      '<div class="tool-layout">',
      '  <section class="tool-panel" aria-labelledby="b64-input-label">',
      '    <div class="tool-panel__header">',
      '      <h2 class="tool-panel__title" id="b64-input-label">Input</h2>',
      '      <div class="tool-actions">',
      '        <button class="btn btn-ghost btn-sm" type="button" id="b64-clear">Clear</button>',
      '      </div>',
      '    </div>',
      '    <div class="tool-panel__body">',
      '      <label class="sr-only" for="b64-input">Base64 input</label>',
      '      <textarea id="b64-input" class="tool-textarea" spellcheck="false" autocapitalize="off" autocomplete="off" placeholder="Enter text to encode, or Base64 to decode…"></textarea>',
      '    </div>',
      '  </section>',
      '  <section class="tool-panel" aria-labelledby="b64-output-label">',
      '    <div class="tool-panel__header">',
      '      <h2 class="tool-panel__title" id="b64-output-label">Output</h2>',
      '      <div class="tool-actions">',
      '        <button class="btn btn-ghost btn-sm" type="button" id="b64-copy">Copy</button>',
      '      </div>',
      '    </div>',
      '    <div class="tool-panel__body">',
      '      <div class="tool-output" id="b64-output" aria-live="polite" role="status"></div>',
      '    </div>',
      '  </section>',
      '</div>',
      '<div class="tool-toolbar">',
      '  <button class="btn btn-primary" type="button" id="b64-run">Convert</button>',
      '</div>'
    ].join('\n');

    var input = qs('#b64-input', root);
    var output = qs('#b64-output', root);
    var encodeBtn = qs('#b64-mode-encode', root);
    var decodeBtn = qs('#b64-mode-decode', root);
    var runBtn = qs('#b64-run', root);
    var copyBtn = qs('#b64-copy', root);
    var clearBtn = qs('#b64-clear', root);

    var mode = 'encode';

    function setMode(next) {
      mode = next;
      encodeBtn.className = 'btn ' + (mode === 'encode' ? 'btn-primary' : 'btn-secondary');
      decodeBtn.className = 'btn ' + (mode === 'decode' ? 'btn-primary' : 'btn-secondary');
      runBtn.textContent = mode === 'encode' ? 'Encode' : 'Decode';
    }

    function setOutput(text) {
      output.textContent = text;
    }

    function run() {
      var raw = input.value;
      if (!raw) {
        setOutput('Enter some text first.');
        return;
      }
      if (mode === 'encode') {
        try {
          setOutput(encodeBase64Utf8(raw));
        } catch (error) {
          setOutput('Encode failed: ' + error.message);
        }
      } else {
        try {
          var cleaned = raw.replace(/\s+/g, '');
          setOutput(decodeBase64Utf8(cleaned));
        } catch (error) {
          setOutput('Decode failed: ' + error.message);
        }
      }
    }

    encodeBtn.addEventListener('click', function () { setMode('encode'); });
    decodeBtn.addEventListener('click', function () { setMode('decode'); });
    runBtn.addEventListener('click', run);

    copyBtn.addEventListener('click', function () {
      var text = output.textContent;
      if (!text) return;
      copyToClipboard(text).then(function (ok) {
        if (ok) flashCopyButton(copyBtn, 'Copy');
      });
    });

    clearBtn.addEventListener('click', function () {
      input.value = '';
      output.textContent = '';
      input.focus();
    });

    setMode('encode');
  }

  /* ========================================================================
     Tool 3 — Regex Tester
     ======================================================================== */

  function renderRegexTester(root) {
    root.innerHTML = [
      '<div class="tool-panel" style="margin-bottom: 24px;">',
      '  <div class="tool-panel__header">',
      '    <h2 class="tool-panel__title">Pattern &amp; Flags</h2>',
      '  </div>',
      '  <div class="tool-panel__body">',
      '    <label class="sr-only" for="re-pattern">Regular expression pattern</label>',
      '    <input type="text" id="re-pattern" class="tool-textarea" style="min-height:auto; padding:10px 12px; border:1px solid var(--color-border); border-radius:var(--radius-md); background:var(--color-surface);" spellcheck="false" autocomplete="off" placeholder="e.g. \\d+" value="">',
      '    <div class="cluster" style="margin-top: 12px;">',
      '      <label><input type="checkbox" id="re-g" checked> global (g)</label>',
      '      <label><input type="checkbox" id="re-i"> ignore case (i)</label>',
      '      <label><input type="checkbox" id="re-m"> multiline (m)</label>',
      '      <label><input type="checkbox" id="re-s"> dotAll (s)</label>',
      '      <label><input type="checkbox" id="re-u"> unicode (u)</label>',
      '    </div>',
      '  </div>',
      '</div>',
      '<div class="tool-layout">',
      '  <section class="tool-panel" aria-labelledby="re-test-label">',
      '    <div class="tool-panel__header">',
      '      <h2 class="tool-panel__title" id="re-test-label">Test String</h2>',
      '      <div class="tool-actions">',
      '        <button class="btn btn-ghost btn-sm" type="button" id="re-clear">Clear</button>',
      '      </div>',
      '    </div>',
      '    <div class="tool-panel__body">',
      '      <label class="sr-only" for="re-test">Test string</label>',
      '      <textarea id="re-test" class="tool-textarea" spellcheck="false" placeholder="Paste the text you want to test against…"></textarea>',
      '    </div>',
      '  </section>',
      '  <section class="tool-panel" aria-labelledby="re-results-label">',
      '    <div class="tool-panel__header">',
      '      <h2 class="tool-panel__title" id="re-results-label">Results</h2>',
      '      <div class="tool-actions">',
      '        <span class="badge" id="re-count">0 matches</span>',
      '      </div>',
      '    </div>',
      '    <div class="tool-panel__body">',
      '      <div class="tool-output" id="re-highlight" style="min-height: 120px; margin-bottom: 16px;"></div>',
      '      <div id="re-matches" style="font-family: var(--font-mono); font-size: 0.8125rem;"></div>',
      '    </div>',
      '  </section>',
      '</div>'
    ].join('\n');

    var patternInput = qs('#re-pattern', root);
    var testInput = qs('#re-test', root);
    var flagG = qs('#re-g', root);
    var flagI = qs('#re-i', root);
    var flagM = qs('#re-m', root);
    var flagS = qs('#re-s', root);
    var flagU = qs('#re-u', root);
    var countEl = qs('#re-count', root);
    var highlightEl = qs('#re-highlight', root);
    var matchesEl = qs('#re-matches', root);
    var clearBtn = qs('#re-clear', root);

    function buildFlags() {
      var flags = '';
      if (flagG.checked) flags += 'g';
      if (flagI.checked) flags += 'i';
      if (flagM.checked) flags += 'm';
      if (flagS.checked) flags += 's';
      if (flagU.checked) flags += 'u';
      return flags;
    }

    function highlightMatches(text, regex) {
      var result = [];
      var lastIndex = 0;
      var match;
      var guard = 0;
      var re = new RegExp(regex.source, regex.flags.indexOf('g') !== -1 ? regex.flags : regex.flags + 'g');
      re.lastIndex = 0;

      while ((match = re.exec(text)) !== null) {
        guard++;
        if (guard > 10000) break;

        if (match[0] === '') {
          re.lastIndex++;
          if (re.lastIndex > text.length) break;
          continue;
        }

        result.push(escapeHtml(text.slice(lastIndex, match.index)));
        result.push('<mark style="background: var(--color-accent-soft); color: var(--color-accent); padding: 1px 3px; border-radius: 3px;">' + escapeHtml(match[0]) + '</mark>');
        lastIndex = match.index + match[0].length;
      }
      result.push(escapeHtml(text.slice(lastIndex)));
      return result.join('');
    }

    function run() {
      var pattern = patternInput.value;
      var text = testInput.value;
      var flags = buildFlags();

      if (!pattern) {
        countEl.textContent = '0 matches';
        highlightEl.textContent = 'Enter a regular expression pattern to begin.';
        matchesEl.textContent = '';
        return;
      }

      var regex;
      try {
        regex = new RegExp(pattern, flags);
      } catch (error) {
        countEl.textContent = 'Invalid';
        highlightEl.textContent = 'Invalid regex: ' + error.message;
        matchesEl.textContent = '';
        return;
      }

      if (!text) {
        countEl.textContent = '0 matches';
        highlightEl.textContent = 'Enter a test string above.';
        matchesEl.textContent = '';
        return;
      }

      // Collect matches for the list.
      var allMatches = [];
      var listRe = new RegExp(regex.source, regex.flags.indexOf('g') !== -1 ? regex.flags : regex.flags + 'g');
      var m;
      var listGuard = 0;
      while ((m = listRe.exec(text)) !== null) {
        listGuard++;
        if (listGuard > 10000) break;
        allMatches.push({
          index: m.index,
          value: m[0],
          groups: m.slice(1)
        });
        if (m[0] === '') {
          listRe.lastIndex++;
          if (listRe.lastIndex > text.length) break;
        }
      }

      countEl.textContent = allMatches.length + ' match' + (allMatches.length === 1 ? '' : 'es');
      highlightEl.innerHTML = highlightMatches(text, regex);

      if (!allMatches.length) {
        matchesEl.textContent = '';
        return;
      }

      var listHtml = allMatches.map(function (match, i) {
        var groupsText = '';
        if (match.groups.length) {
          groupsText = ' · groups: ' + match.groups.map(function (g, gi) {
            return '$' + (gi + 1) + '=' + (g === undefined ? 'undefined' : JSON.stringify(g));
          }).join(', ');
        }
        return '<div style="padding:6px 0; border-bottom:1px solid var(--color-border);">' +
          '<span style="color: var(--color-text-tertiary);">#' + (i + 1) + '</span> ' +
          'at index <strong>' + match.index + '</strong> · ' +
          '<code>' + escapeHtml(JSON.stringify(match.value)) + '</code>' +
          '<span style="color: var(--color-text-tertiary);">' + escapeHtml(groupsText) + '</span>' +
          '</div>';
      }).join('');

      matchesEl.innerHTML = listHtml;
    }

    var debouncedRun = debounce(run, 120);

    patternInput.addEventListener('input', debouncedRun);
    testInput.addEventListener('input', debouncedRun);
    [flagG, flagI, flagM, flagS, flagU].forEach(function (checkbox) {
      checkbox.addEventListener('change', debouncedRun);
    });

    clearBtn.addEventListener('click', function () {
      testInput.value = '';
      run();
      testInput.focus();
    });

    run();
  }

  /* ========================================================================
     Tool 4 — UUID Generator
     ======================================================================== */

  function renderUuidGenerator(root) {
    root.innerHTML = [
      '<div class="tool-toolbar">',
      '  <label for="uuid-count">Count (1–50):</label>',
      '  <input type="number" id="uuid-count" value="5" min="1" max="50" style="width: 80px; padding: 8px 10px; border:1px solid var(--color-border); border-radius: var(--radius-md); background: var(--color-surface);" aria-label="Number of UUIDs to generate">',
      '  <button class="btn btn-primary" type="button" id="uuid-generate">Generate</button>',
      '</div>',
      '<section class="tool-panel" aria-labelledby="uuid-output-label">',
      '  <div class="tool-panel__header">',
      '    <h2 class="tool-panel__title" id="uuid-output-label">Output</h2>',
      '    <div class="tool-actions">',
      '      <button class="btn btn-ghost btn-sm" type="button" id="uuid-copy">Copy All</button>',
      '    </div>',
      '  </div>',
      '  <div class="tool-panel__body">',
      '    <div class="tool-output" id="uuid-output" aria-live="polite" role="status" style="min-height: 120px;"></div>',
      '  </div>',
      '</section>'
    ].join('\n');

    var countInput = qs('#uuid-count', root);
    var generateBtn = qs('#uuid-generate', root);
    var outputEl = qs('#uuid-output', root);
    var copyBtn = qs('#uuid-copy', root);

    function generate() {
      var count = parseInt(countInput.value, 10);
      if (isNaN(count) || count < 1) count = 1;
      if (count > 50) count = 50;
      countInput.value = String(count);

      var lines = [];
      for (var i = 0; i < count; i++) {
        lines.push(generateUuidV4());
      }
      outputEl.textContent = lines.join('\n');
    }

    generateBtn.addEventListener('click', generate);

    copyBtn.addEventListener('click', function () {
      var text = outputEl.textContent;
      if (!text) return;
      copyToClipboard(text).then(function (ok) {
        if (ok) flashCopyButton(copyBtn, 'Copy All');
      });
    });

    generate();
  }

  /* ========================================================================
     Tool 5 — Hash Generator
     ======================================================================== */

  function renderHashGenerator(root) {
    root.innerHTML = [
      '<div class="tool-panel" aria-labelledby="hash-input-label" style="margin-bottom: 24px;">',
      '  <div class="tool-panel__header">',
      '    <h2 class="tool-panel__title" id="hash-input-label">Input</h2>',
      '    <div class="tool-actions">',
      '      <button class="btn btn-ghost btn-sm" type="button" id="hash-clear">Clear</button>',
      '    </div>',
      '  </div>',
      '  <div class="tool-panel__body">',
      '    <label class="sr-only" for="hash-input">Text to hash</label>',
      '    <textarea id="hash-input" class="tool-textarea" spellcheck="false" autocapitalize="off" autocomplete="off" placeholder="Enter text to hash…" style="min-height: 160px;"></textarea>',
      '  </div>',
      '</div>',
      '<div class="tool-toolbar">',
      '  <label for="hash-algo">Algorithm:</label>',
      '  <select id="hash-algo" aria-label="Hash algorithm">',
      '    <option value="SHA-256" selected>SHA-256</option>',
      '    <option value="SHA-1">SHA-1</option>',
      '  </select>',
      '  <button class="btn btn-primary" type="button" id="hash-run">Hash</button>',
      '</div>',
      '<section class="tool-panel" aria-labelledby="hash-output-label">',
      '  <div class="tool-panel__header">',
      '    <h2 class="tool-panel__title" id="hash-output-label">Output</h2>',
      '    <div class="tool-actions">',
      '      <button class="btn btn-ghost btn-sm" type="button" id="hash-copy">Copy</button>',
      '    </div>',
      '  </div>',
      '  <div class="tool-panel__body">',
      '    <div class="tool-output" id="hash-output" aria-live="polite" role="status" style="min-height: 80px;"></div>',
      '  </div>',
      '</section>'
    ].join('\n');

    var inputEl = qs('#hash-input', root);
    var algoSelect = qs('#hash-algo', root);
    var runBtn = qs('#hash-run', root);
    var outputEl = qs('#hash-output', root);
    var copyBtn = qs('#hash-copy', root);
    var clearBtn = qs('#hash-clear', root);

    function run() {
      var text = inputEl.value;
      if (!text) {
        outputEl.textContent = 'Enter some text first.';
        return;
      }
      if (!window.crypto || !window.crypto.subtle) {
        outputEl.textContent = 'Your browser does not support the Web Crypto API. Please use a modern browser over HTTPS.';
        return;
      }

      var algo = algoSelect.value;
      var bytes = new TextEncoder().encode(text);

      outputEl.textContent = 'Hashing…';

      crypto.subtle.digest(algo, bytes).then(function (buffer) {
        outputEl.textContent = arrayBufferToHex(buffer);
      }).catch(function (error) {
        outputEl.textContent = 'Hash failed: ' + error.message;
      });
    }

    runBtn.addEventListener('click', run);

    copyBtn.addEventListener('click', function () {
      var text = outputEl.textContent;
      if (!text) return;
      copyToClipboard(text).then(function (ok) {
        if (ok) flashCopyButton(copyBtn, 'Copy');
      });
    });

    clearBtn.addEventListener('click', function () {
      inputEl.value = '';
      outputEl.textContent = '';
      inputEl.focus();
    });
  }

  /* ========================================================================
     Tool 6 — Unix Timestamp Converter
     ======================================================================== */

  function renderTimestampConverter(root) {
    root.innerHTML = [
      '<div class="tool-toolbar">',
      '  <button class="btn btn-primary" type="button" id="ts-mode-unix">Unix → Date</button>',
      '  <button class="btn btn-secondary" type="button" id="ts-mode-date">Date → Unix</button>',
      '</div>',
      '<section class="tool-panel" id="ts-panel-unix" aria-labelledby="ts-unix-label" style="margin-bottom: 24px;">',
      '  <div class="tool-panel__header">',
      '    <h2 class="tool-panel__title" id="ts-unix-label">Unix Timestamp (seconds)</h2>',
      '  </div>',
      '  <div class="tool-panel__body">',
      '    <label class="sr-only" for="ts-unix-input">Unix timestamp in seconds</label>',
      '    <input type="number" id="ts-unix-input" placeholder="e.g. 1700000000" style="width:100%; padding:12px; border:1px solid var(--color-border); border-radius:var(--radius-md); background:var(--color-surface); font-family:var(--font-mono);" aria-label="Unix timestamp">',
      '    <div class="tool-toolbar" style="margin-bottom:0;">',
      '      <button class="btn btn-primary" type="button" id="ts-convert-unix">Convert</button>',
      '      <button class="btn btn-secondary" type="button" id="ts-now-unix">Now</button>',
      '    </div>',
      '  </div>',
      '</section>',
      '<section class="tool-panel" id="ts-panel-date" aria-labelledby="ts-date-label" style="margin-bottom: 24px;" hidden>',
      '  <div class="tool-panel__header">',
      '    <h2 class="tool-panel__title" id="ts-date-label">Date / Time</h2>',
      '  </div>',
      '  <div class="tool-panel__body">',
      '    <label class="sr-only" for="ts-date-input">Date and time</label>',
      '    <input type="datetime-local" id="ts-date-input" step="1" style="width:100%; padding:12px; border:1px solid var(--color-border); border-radius:var(--radius-md); background:var(--color-surface);" aria-label="Date and time">',
      '    <div class="tool-toolbar" style="margin-bottom:0;">',
      '      <button class="btn btn-primary" type="button" id="ts-convert-date">Convert</button>',
      '      <button class="btn btn-secondary" type="button" id="ts-now-date">Now</button>',
      '    </div>',
      '  </div>',
      '</section>',
      '<section class="tool-panel" aria-labelledby="ts-output-label">',
      '  <div class="tool-panel__header">',
      '    <h2 class="tool-panel__title" id="ts-output-label">Result</h2>',
      '  </div>',
      '  <div class="tool-panel__body">',
      '    <div id="ts-output" style="font-family: var(--font-mono); font-size: 0.875rem; line-height: 1.7;" aria-live="polite" role="status"></div>',
      '  </div>',
      '</section>'
    ].join('\n');

    var unixModeBtn = qs('#ts-mode-unix', root);
    var dateModeBtn = qs('#ts-mode-date', root);
    var unixPanel = qs('#ts-panel-unix', root);
    var datePanel = qs('#ts-panel-date', root);
    var unixInput = qs('#ts-unix-input', root);
    var dateInput = qs('#ts-date-input', root);
    var convertUnixBtn = qs('#ts-convert-unix', root);
    var convertDateBtn = qs('#ts-convert-date', root);
    var nowUnixBtn = qs('#ts-now-unix', root);
    var nowDateBtn = qs('#ts-now-date', root);
    var outputEl = qs('#ts-output', root);

    function setMode(mode) {
      if (mode === 'unix') {
        unixModeBtn.className = 'btn btn-primary';
        dateModeBtn.className = 'btn btn-secondary';
        unixPanel.hidden = false;
        datePanel.hidden = true;
      } else {
        unixModeBtn.className = 'btn btn-secondary';
        dateModeBtn.className = 'btn btn-primary';
        unixPanel.hidden = true;
        datePanel.hidden = false;
      }
      outputEl.innerHTML = '';
    }

    function renderOutput(rows) {
      outputEl.innerHTML = rows.map(function (row) {
        return '<div><span style="color: var(--color-text-tertiary);">' + escapeHtml(row.label) + ':</span> ' + escapeHtml(row.value) + '</div>';
      }).join('');
    }

    function convertUnix() {
      var raw = unixInput.value.trim();
      if (!raw) {
        outputEl.textContent = 'Enter a Unix timestamp first.';
        return;
      }
      var seconds = Number(raw);
      if (!isFinite(seconds)) {
        outputEl.textContent = 'Invalid number.';
        return;
      }
      var date = new Date(seconds * 1000);
      if (isNaN(date.getTime())) {
        outputEl.textContent = 'Timestamp out of range.';
        return;
      }
      var now = Date.now();
      var diffSeconds = Math.round((date.getTime() - now) / 1000);
      var relative;
      if (Math.abs(diffSeconds) < 60) {
        relative = diffSeconds >= 0 ? 'in ' + diffSeconds + ' seconds' : Math.abs(diffSeconds) + ' seconds ago';
      } else if (Math.abs(diffSeconds) < 3600) {
        var mins = Math.round(diffSeconds / 60);
        relative = mins >= 0 ? 'in ' + mins + ' minute' + (mins === 1 ? '' : 's') : Math.abs(mins) + ' minute' + (Math.abs(mins) === 1 ? '' : 's') + ' ago';
      } else if (Math.abs(diffSeconds) < 86400) {
        var hours = Math.round(diffSeconds / 3600);
        relative = hours >= 0 ? 'in ' + hours + ' hour' + (hours === 1 ? '' : 's') : Math.abs(hours) + ' hour' + (Math.abs(hours) === 1 ? '' : 's') + ' ago';
      } else {
        var days = Math.round(diffSeconds / 86400);
        relative = days >= 0 ? 'in ' + days + ' day' + (days === 1 ? '' : 's') : Math.abs(days) + ' day' + (Math.abs(days) === 1 ? '' : 's') + ' ago';
      }

      renderOutput([
        { label: 'Unix seconds', value: String(seconds) },
        { label: 'Unix milliseconds', value: String(date.getTime()) },
        { label: 'ISO 8601 (UTC)', value: date.toISOString() },
        { label: 'UTC string', value: date.toUTCString() },
        { label: 'Local string', value: date.toString() },
        { label: 'Relative', value: relative }
      ]);
    }

    function convertDate() {
      var value = dateInput.value;
      if (!value) {
        outputEl.textContent = 'Pick a date and time first.';
        return;
      }
      var date = new Date(value);
      if (isNaN(date.getTime())) {
        outputEl.textContent = 'Invalid date.';
        return;
      }
      renderOutput([
        { label: 'Unix seconds', value: String(Math.floor(date.getTime() / 1000)) },
        { label: 'Unix milliseconds', value: String(date.getTime()) },
        { label: 'ISO 8601 (UTC)', value: date.toISOString() },
        { label: 'UTC string', value: date.toUTCString() },
        { label: 'Local string', value: date.toString() }
      ]);
    }

    function setNowUnix() {
      unixInput.value = String(Math.floor(Date.now() / 1000));
      convertUnix();
    }

    function setNowDate() {
      var now = new Date();
      var pad = function (n) { return String(n).padStart(2, '0'); };
      var value =
        now.getFullYear() + '-' +
        pad(now.getMonth() + 1) + '-' +
        pad(now.getDate()) + 'T' +
        pad(now.getHours()) + ':' +
        pad(now.getMinutes()) + ':' +
        pad(now.getSeconds());
      dateInput.value = value;
      convertDate();
    }

    unixModeBtn.addEventListener('click', function () { setMode('unix'); });
    dateModeBtn.addEventListener('click', function () { setMode('date'); });
    convertUnixBtn.addEventListener('click', convertUnix);
    convertDateBtn.addEventListener('click', convertDate);
    nowUnixBtn.addEventListener('click', setNowUnix);
    nowDateBtn.addEventListener('click', setNowDate);

    unixInput.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') convertUnix();
    });
    dateInput.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') convertDate();
    });

    setMode('unix');
  }

  /* ========================================================================
     Tool 7 — URL Encoder / Decoder
     ======================================================================== */

  function renderUrlEncoder(root) {
    root.innerHTML = [
      '<div class="tool-toolbar">',
      '  <button class="btn btn-primary" type="button" id="url-mode-encode">Encode</button>',
      '  <button class="btn btn-secondary" type="button" id="url-mode-decode">Decode</button>',
      '</div>',
      '<div class="tool-layout">',
      '  <section class="tool-panel" aria-labelledby="url-input-label">',
      '    <div class="tool-panel__header">',
      '      <h2 class="tool-panel__title" id="url-input-label">Input</h2>',
      '      <div class="tool-actions">',
      '        <button class="btn btn-ghost btn-sm" type="button" id="url-clear">Clear</button>',
      '      </div>',
      '    </div>',
      '    <div class="tool-panel__body">',
      '      <label class="sr-only" for="url-input">URL or text to encode/decode</label>',
      '      <textarea id="url-input" class="tool-textarea" spellcheck="false" autocapitalize="off" autocomplete="off" placeholder="Enter a URL, query string, or path segment…"></textarea>',
      '    </div>',
      '  </section>',
      '  <section class="tool-panel" aria-labelledby="url-output-label">',
      '    <div class="tool-panel__header">',
      '      <h2 class="tool-panel__title" id="url-output-label">Output</h2>',
      '      <div class="tool-actions">',
      '        <button class="btn btn-ghost btn-sm" type="button" id="url-copy">Copy</button>',
      '      </div>',
      '    </div>',
      '    <div class="tool-panel__body">',
      '      <div class="tool-output" id="url-output" aria-live="polite" role="status"></div>',
      '    </div>',
      '  </section>',
      '</div>',
      '<div class="tool-toolbar">',
      '  <button class="btn btn-primary" type="button" id="url-run">Convert</button>',
      '</div>'
    ].join('\n');

    var input = qs('#url-input', root);
    var output = qs('#url-output', root);
    var encodeBtn = qs('#url-mode-encode', root);
    var decodeBtn = qs('#url-mode-decode', root);
    var runBtn = qs('#url-run', root);
    var copyBtn = qs('#url-copy', root);
    var clearBtn = qs('#url-clear', root);

    var mode = 'encode';

    function setMode(next) {
      mode = next;
      encodeBtn.className = 'btn ' + (mode === 'encode' ? 'btn-primary' : 'btn-secondary');
      decodeBtn.className = 'btn ' + (mode === 'decode' ? 'btn-primary' : 'btn-secondary');
      runBtn.textContent = mode === 'encode' ? 'Encode' : 'Decode';
    }

    function run() {
      var raw = input.value;
      if (!raw) {
        output.textContent = 'Enter some text first.';
        return;
      }
      if (mode === 'encode') {
        try {
          output.textContent = encodeURIComponent(raw);
        } catch (error) {
          output.textContent = 'Encode failed: ' + error.message;
        }
      } else {
        try {
          output.textContent = decodeURIComponent(raw);
        } catch (error) {
          output.textContent = 'Decode failed: ' + error.message;
        }
      }
    }

    encodeBtn.addEventListener('click', function () { setMode('encode'); });
    decodeBtn.addEventListener('click', function () { setMode('decode'); });
    runBtn.addEventListener('click', run);

    copyBtn.addEventListener('click', function () {
      var text = output.textContent;
      if (!text) return;
      copyToClipboard(text).then(function (ok) {
        if (ok) flashCopyButton(copyBtn, 'Copy');
      });
    });

    clearBtn.addEventListener('click', function () {
      input.value = '';
      output.textContent = '';
      input.focus();
    });

    setMode('encode');
  }

  /* ========================================================================
     Tool 8 — JWT Decoder
     ======================================================================== */

  function renderJwtDecoder(root) {
    root.innerHTML = [
      '<section class="tool-panel" aria-labelledby="jwt-input-label" style="margin-bottom: 24px;">',
      '  <div class="tool-panel__header">',
      '    <h2 class="tool-panel__title" id="jwt-input-label">JWT Token</h2>',
      '    <div class="tool-actions">',
      '      <button class="btn btn-ghost btn-sm" type="button" id="jwt-clear">Clear</button>',
      '    </div>',
      '  </div>',
      '  <div class="tool-panel__body">',
      '    <label class="sr-only" for="jwt-input">JSON Web Token</label>',
      '    <textarea id="jwt-input" class="tool-textarea" spellcheck="false" autocapitalize="off" autocomplete="off" placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c" style="min-height: 140px;"></textarea>',
      '  </div>',
      '</section>',
      '<div class="tool-toolbar">',
      '  <button class="btn btn-primary" type="button" id="jwt-run">Decode</button>',
      '</div>',
      '<div id="jwt-status" style="margin-bottom: 16px;"></div>',
      '<div class="tool-layout">',
      '  <section class="tool-panel" aria-labelledby="jwt-header-label">',
      '    <div class="tool-panel__header">',
      '      <h2 class="tool-panel__title" id="jwt-header-label">Header</h2>',
      '      <div class="tool-actions">',
      '        <button class="btn btn-ghost btn-sm" type="button" id="jwt-copy-header">Copy</button>',
      '      </div>',
      '    </div>',
      '    <div class="tool-panel__body">',
      '      <pre class="tool-output" id="jwt-header" style="min-height: 120px; margin: 0;"></pre>',
      '    </div>',
      '  </section>',
      '  <section class="tool-panel" aria-labelledby="jwt-payload-label">',
      '    <div class="tool-panel__header">',
      '      <h2 class="tool-panel__title" id="jwt-payload-label">Payload</h2>',
      '      <div class="tool-actions">',
      '        <button class="btn btn-ghost btn-sm" type="button" id="jwt-copy-payload">Copy</button>',
      '      </div>',
      '    </div>',
      '    <div class="tool-panel__body">',
      '      <pre class="tool-output" id="jwt-payload" style="min-height: 120px; margin: 0;"></pre>',
      '    </div>',
      '  </section>',
      '</div>',
      '<section class="tool-panel" aria-labelledby="jwt-info-label" style="margin-top: 24px;">',
      '  <div class="tool-panel__header">',
      '    <h2 class="tool-panel__title" id="jwt-info-label">Token Info</h2>',
      '  </div>',
      '  <div class="tool-panel__body">',
      '    <div id="jwt-info" style="font-family: var(--font-mono); font-size: 0.875rem; line-height: 1.7;"></div>',
      '  </div>',
      '</section>'
    ].join('\n');

    var inputEl = qs('#jwt-input', root);
    var runBtn = qs('#jwt-run', root);
    var clearBtn = qs('#jwt-clear', root);
    var statusEl = qs('#jwt-status', root);
    var headerEl = qs('#jwt-header', root);
    var payloadEl = qs('#jwt-payload', root);
    var infoEl = qs('#jwt-info', root);
    var copyHeaderBtn = qs('#jwt-copy-header', root);
    var copyPayloadBtn = qs('#jwt-copy-payload', root);

    function formatDate(seconds) {
      var d = new Date(seconds * 1000);
      if (isNaN(d.getTime())) return 'Invalid date';
      return d.toISOString() + ' (' + d.toUTCString() + ')';
    }

    function setStatus(message, kind) {
      if (!message) {
        statusEl.innerHTML = '';
        return;
      }
      var background =
        kind === 'error' ? 'var(--color-danger)' :
        kind === 'warn' ? 'var(--color-warning)' :
        kind === 'ok' ? 'var(--color-success)' :
        'var(--color-accent)';
      statusEl.innerHTML =
        '<div style="padding:12px 14px; border-radius: var(--radius-md); background:' + background + '; color:#fff; font-size: 0.875rem;">' +
        escapeHtml(message) +
        '</div>';
    }

    function clearAll() {
      headerEl.textContent = '';
      payloadEl.textContent = '';
      infoEl.innerHTML = '';
      setStatus('');
    }

    function decode() {
      clearAll();

      var token = inputEl.value.trim();
      if (!token) {
        setStatus('Paste a JWT first.', 'error');
        return;
      }

      var parts = token.split('.');
      if (parts.length !== 3) {
        setStatus('Invalid JWT — expected 3 dot-separated parts (header.payload.signature), got ' + parts.length + '.', 'error');
        return;
      }

      var headerJson, payloadJson;
      try {
        headerJson = base64UrlDecode(parts[0]);
        payloadJson = base64UrlDecode(parts[1]);
      } catch (error) {
        setStatus('Could not decode token segments: ' + error.message, 'error');
        return;
      }

      var header, payload;
      try {
        header = JSON.parse(headerJson);
      } catch (error) {
        setStatus('Header is not valid JSON: ' + error.message, 'error');
        return;
      }
      try {
        payload = JSON.parse(payloadJson);
      } catch (error) {
        setStatus('Payload is not valid JSON: ' + error.message, 'error');
        return;
      }

      headerEl.textContent = JSON.stringify(header, null, 2);
      payloadEl.textContent = JSON.stringify(payload, null, 2);

      var rows = [];

      if (typeof header.alg === 'string') {
        rows.push({ label: 'Algorithm (alg)', value: header.alg });
      }
      if (typeof header.typ === 'string') {
        rows.push({ label: 'Type (typ)', value: header.typ });
      }

      if (typeof payload.iss === 'string') {
        rows.push({ label: 'Issuer (iss)', value: payload.iss });
      }
      if (typeof payload.sub === 'string') {
        rows.push({ label: 'Subject (sub)', value: payload.sub });
      }
      if (typeof payload.aud === 'string' || Array.isArray(payload.aud)) {
        rows.push({ label: 'Audience (aud)', value: Array.isArray(payload.aud) ? payload.aud.join(', ') : payload.aud });
      }
      if (typeof payload.iat === 'number') {
        rows.push({ label: 'Issued at (iat)', value: formatDate(payload.iat) });
      }
      if (typeof payload.nbf === 'number') {
        rows.push({ label: 'Not before (nbf)', value: formatDate(payload.nbf) });
      }
      if (typeof payload.exp === 'number') {
        rows.push({ label: 'Expires (exp)', value: formatDate(payload.exp) });
      }
      if (typeof payload.jti === 'string') {
        rows.push({ label: 'JWT ID (jti)', value: payload.jti });
      }

      infoEl.innerHTML = rows.length
        ? rows.map(function (row) {
            return '<div><span style="color: var(--color-text-tertiary);">' + escapeHtml(row.label) + ':</span> ' + escapeHtml(row.value) + '</div>';
          }).join('')
        : '<div style="color: var(--color-text-tertiary);">No standard claims were found in the payload.</div>';

      var nowSeconds = Math.floor(Date.now() / 1000);

      if (typeof payload.exp === 'number') {
        if (payload.exp < nowSeconds) {
          var diff = nowSeconds - payload.exp;
          setStatus('Token expired ' + diff + ' second' + (diff === 1 ? '' : 's') + ' ago.', 'error');
        } else {
          var remaining = payload.exp - nowSeconds;
          var label = remaining < 60
            ? remaining + ' second' + (remaining === 1 ? '' : 's')
            : remaining < 3600
              ? Math.round(remaining / 60) + ' minute' + (Math.round(remaining / 60) === 1 ? '' : 's')
              : Math.round(remaining / 3600) + ' hour' + (Math.round(remaining / 3600) === 1 ? '' : 's');
          setStatus('Token is valid. Expires in ' + label + '.', 'ok');
        }
      } else {
        setStatus('Token has no "exp" claim — expiration status cannot be determined.', 'warn');
      }
    }

    runBtn.addEventListener('click', decode);

    clearBtn.addEventListener('click', function () {
      inputEl.value = '';
      clearAll();
      inputEl.focus();
    });

    copyHeaderBtn.addEventListener('click', function () {
      var text = headerEl.textContent;
      if (!text) return;
      copyToClipboard(text).then(function (ok) {
        if (ok) flashCopyButton(copyHeaderBtn, 'Copy');
      });
    });

    copyPayloadBtn.addEventListener('click', function () {
      var text = payloadEl.textContent;
      if (!text) return;
      copyToClipboard(text).then(function (ok) {
        if (ok) flashCopyButton(copyPayloadBtn, 'Copy');
      });
    });

    inputEl.addEventListener('keydown', function (event) {
      if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
        decode();
      }
    });
  }

  /* ========================================================================
     SEO Content — one function per tool
     ======================================================================== */

  function seoJsonFormatter() {
    return [
      '<div class="prose">',
      '  <h2>About the JSON Formatter</h2>',
      '  <p>The JSON Formatter is a free, browser-based utility that beautifies, validates, and minifies JSON payloads. It runs entirely in your browser using the native <code>JSON.parse</code> and <code>JSON.stringify</code> APIs — no upload, no server, no signup, and no tracking.</p>',
      '',
      '  <h3>How to use it</h3>',
      '  <ol>',
      '    <li>Paste your JSON into the <strong>Input</strong> panel.</li>',
      '    <li>Choose an indentation level (2 spaces, 4 spaces, 8 spaces, or a tab).</li>',
      '    <li>Click <strong>Format</strong> to pretty-print the payload.</li>',
      '    <li>Click <strong>Minify</strong> to strip all whitespace for a compact payload.</li>',
      '    <li>Click <strong>Validate</strong> to confirm the payload is syntactically valid.</li>',
      '    <li>Use <strong>Copy</strong> on the output panel to copy the result to your clipboard.</li>',
      '  </ol>',
      '',
      '  <h3>Why validate JSON?</h3>',
      '  <p>A single stray comma or unescaped quote can silently break an API request, a config file, or a build pipeline. Validating JSON before shipping it catches these errors early — before they surface as cryptic runtime failures in production. This tool uses the same parser your JavaScript runtime uses, so a pass here means it will pass everywhere.</p>',
      '',
      '  <h3>Indentation options</h3>',
      '  <p>Two-space indentation is the de-facto standard in JavaScript and JSON ecosystems. Four spaces is common in Python and Go projects. Eight spaces and tab indentation are occasionally required by legacy tools and configuration files. This formatter supports all four so the output can be pasted directly into any project.</p>',
      '',
      '  <h3>Is my data safe?</h3>',
      '  <p>Yes. The JSON Formatter is a <strong>pure client-side</strong> tool. Your input never leaves your browser tab, is never sent to a server, and is never logged. You can even disable your network connection and the tool will keep working.</p>',
      '',
      '  <h3>Frequently asked questions</h3>',
      '  <h4>Is there a size limit?</h4>',
      '  <p>There is no hard size limit. Multi-megabyte payloads work fine, though very large files (tens of megabytes) may take a moment to parse on lower-powered devices.</p>',
      '  <h4>Does it preserve key order?</h4>',
      '  <p>Yes. The formatter preserves the original key order of every object. (JavaScript engines follow insertion order for non-integer string keys, which covers almost every real-world JSON payload.)</p>',
      '  <h4>Can I use it offline?</h4>',
      '  <p>Yes. The entire tool is a static HTML page with vanilla JavaScript. Once loaded, it works offline with no network requests.</p>',
      '  <h4>Does it support JSON5 or comments?</h4>',
      '  <p>No. This tool validates against the strict JSON specification (RFC 8259). Trailing commas and comments are not valid JSON and will be reported as errors.</p>',
      '  <h4>Does it escape HTML or special characters?</h4>',
      '  <p>No. The formatter is not an HTML sanitizer. Strings inside the JSON are preserved exactly as they appear. If you need to escape HTML, run the output through a dedicated escaping tool after formatting.</p>',
      '</div>'
    ].join('\n');
  }

  function seoBase64() {
    return [
      '<div class="prose">',
      '  <h2>About the Base64 Encoder / Decoder</h2>',
      '  <p>Base64 is a binary-to-text encoding that represents arbitrary bytes as an ASCII string. It is used everywhere: data URLs, email attachments (MIME), Basic Auth headers, JWT segments, and API payloads. This tool encodes and decodes Base64 strings with full UTF-8 support — meaning accented characters, emoji, and CJK text are all handled correctly.</p>',
      '',
      '  <h3>How to use it</h3>',
      '  <ol>',
      '    <li>Choose <strong>Encode</strong> or <strong>Decode</strong> in the toolbar.</li>',
      '    <li>Paste your text into the <strong>Input</strong> panel.</li>',
      '    <li>Click <strong>Convert</strong>.</li>',
      '    <li>Use <strong>Copy</strong> on the output panel to copy the result.</li>',
      '  </ol>',
      '',
      '  <h3>UTF-8 support</h3>',
      '  <p>Naive Base64 implementations (using <code>btoa()</code> alone) break on any character outside Latin-1. This tool first encodes the input string to UTF-8 bytes using <code>TextEncoder</code>, then Base64-encodes those bytes. Decoding reverses the process. The result is correct handling for every character you can type.</p>',
      '',
      '  <h3>Common use cases</h3>',
      '  <ul>',
      '    <li><strong>Data URLs</strong> — embedding images and fonts as <code>data:image/png;base64,…</code>.</li>',
      '    <li><strong>HTTP Basic Auth</strong> — <code>Authorization: Basic base64(user:pass)</code>.</li>',
      '    <li><strong>Email attachments</strong> — MIME Base64 is the standard way to embed binary attachments.</li>',
      '    <li><strong>API payloads</strong> — some APIs accept Base64 for binary content instead of multipart uploads.</li>',
      '    <li><strong>JWTs</strong> — the header and payload segments of a JWT are Base64url-encoded JSON.</li>',
      '  </ul>',
      '',
      '  <h3>Is my data safe?</h3>',
      '  <p>Yes. The encoder and decoder run entirely in your browser. Nothing is uploaded, logged, or transmitted anywhere. You can safely encode secrets, test payloads, or private text.</p>',
      '',
      '  <h3>Frequently asked questions</h3>',
      '  <h4>What is the difference between Base64 and Base64url?</h4>',
      '  <p>Base64url replaces <code>+</code> with <code>-</code> and <code>/</code> with <code>_</code>, and it omits the <code>=</code> padding. It is safer for URLs and filenames. This tool uses standard Base64. If you need Base64url, replace those characters after encoding.</p>',
      '  <h4>Why does my decoded output look like garbled text?</h4>',
      '  <p>If the Base64 string encodes binary data (an image, a ZIP, etc.), decoding to text will produce garbled characters. The tool always assumes UTF-8 text input.</p>',
      '  <h4>Is Base64 encryption?</h4>',
      '  <p>No. Base64 is an encoding, not encryption. Anyone can decode it. Never use Base64 to protect sensitive data — use real encryption instead.</p>',
      '  <h4>Can I encode very large files?</h4>',
      '  <p>Yes, up to the memory limits of your browser tab. Multi-megabyte files work fine, though very large inputs (tens of megabytes) may be slow.</p>',
      '</div>'
    ].join('\n');
  }

  function seoRegexTester() {
    return [
      '<div class="prose">',
      '  <h2>About the Regex Tester</h2>',
      '  <p>The Regex Tester lets you test JavaScript regular expressions with live highlighting, match counts, and match groups — all in your browser using the native <code>RegExp</code> engine. Because it uses the same regex implementation as the JavaScript runtime, whatever works here will work in your code.</p>',
      '',
      '  <h3>How to use it</h3>',
      '  <ol>',
      '    <li>Enter your regular expression pattern in the <strong>Pattern</strong> field.</li>',
      '    <li>Toggle the flags you need: <code>g</code>, <code>i</code>, <code>m</code>, <code>s</code>, or <code>u</code>.</li>',
      '    <li>Paste your test string into the <strong>Test String</strong> panel.</li>',
      '    <li>Matches are highlighted live and listed with their index and captured groups.</li>',
      '  </ol>',
      '',
      '  <h3>Flags explained</h3>',
      '  <ul>',
      '    <li><strong>g</strong> (global) — find all matches, not just the first.</li>',
      '    <li><strong>i</strong> (ignore case) — case-insensitive matching.</li>',
      '    <li><strong>m</strong> (multiline) — <code>^</code> and <code>$</code> match line breaks.</li>',
      '    <li><strong>s</strong> (dotAll) — <code>.</code> matches newlines too.</li>',
      '    <li><strong>u</strong> (unicode) — enable full Unicode mode (required for <code>\\p{…}</code> classes).</li>',
      '  </ul>',
      '',
      '  <h3>Common patterns to try</h3>',
      '  <ul>',
      '    <li>Email-ish: <code>[\\w.-]+@[\\w.-]+\\.\\w+</code></li>',
      '    <li>URLs: <code>https?://[^\\s]+</code></li>',
      '    <li>Hex colors: <code>#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})</code></li>',
      '    <li>ISO dates: <code>\\d{4}-\\d{2}-\\d{2}</code></li>',
      '    <li>Numbers: <code>-?\\d+(?:\\.\\d+)?</code></li>',
      '  </ul>',
      '',
      '  <h3>Is my data safe?</h3>',
      '  <p>Yes. The regex engine runs entirely in your browser. Neither the pattern nor the test string leaves your tab.</p>',
      '',
      '  <h3>Frequently asked questions</h3>',
      '  <h4>Why does my regex hang the page?</h4>',
      '  <p>Some patterns (like nested quantifiers) can cause catastrophic backtracking. This tool has a guard of 10,000 matches to prevent infinite loops, but if a pattern is expensive, consider simplifying it or using a better algorithm.</p>',
      '  <h4>Why isn\u2019t my match highlighted?</h4>',
      '  <p>If the <code>g</code> flag is off, only the first match is found and this tool still highlights it. If you see no highlights at all, check for typos in the pattern or test string.</p>',
      '  <h4>Does it support lookbehind?</h4>',
      '  <p>Yes, as long as your browser does. Lookbehind <code>(?&lt;=…)</code> has been supported in all major browsers since 2020.</p>',
      '  <h4>Why are groups shown as undefined?</h4>',
      '  <p>Optional groups that did not participate in the match appear as <code>undefined</code>. This is standard JavaScript regex behavior.</p>',
      '</div>'
    ].join('\n');
  }

  function seoUuidGenerator() {
    return [
      '<div class="prose">',
      '  <h2>About the UUID Generator</h2>',
      '  <p>This tool generates cryptographically random <strong>version 4 UUIDs</strong> using the browser\u2019s built-in <code>crypto.randomUUID()</code> API. UUIDs are 128-bit identifiers used throughout software for database keys, request IDs, session tokens, and file names.</p>',
      '',
      '  <h3>How to use it</h3>',
      '  <ol>',
      '    <li>Choose how many UUIDs to generate (1 to 50).</li>',
      '    <li>Click <strong>Generate</strong>.</li>',
      '    <li>Each UUID appears on its own line.</li>',
      '    <li>Use <strong>Copy All</strong> to copy the whole batch.</li>',
      '  </ol>',
      '',
      '  <h3>Why version 4?</h3>',
      '  <p>Version 4 UUIDs are purely random — 122 of the 128 bits are random, and the remaining 6 encode the version and variant. This makes collisions astronomically unlikely: the probability of generating the same v4 UUID twice is roughly 1 in 2.7 × 10<sup>18</sup>. That is why v4 is the default choice for most distributed systems.</p>',
      '',
      '  <h3>Cryptographic randomness</h3>',
      '  <p>The tool relies on <code>crypto.randomUUID()</code>, which uses the browser\u2019s cryptographically secure pseudo-random number generator (CSPRNG). It is not the same as <code>Math.random()</code>. Use <code>crypto.randomUUID()</code> in your own code whenever you need unpredictable IDs.</p>',
      '',
      '  <h3>Is my data safe?</h3>',
      '  <p>Yes. Every UUID is generated locally in your browser tab. Nothing is sent to a server, nothing is logged, and nothing is stored.</p>',
      '',
      '  <h3>Frequently asked questions</h3>',
      '  <h4>Is <code>crypto.randomUUID()</code> supported in all browsers?</h4>',
      '  <p>Yes in all modern browsers (Chrome 92+, Firefox 95+, Safari 15.4+, Edge 92+). This tool includes a fallback that uses <code>crypto.getRandomValues</code> for older browsers, but the primary path is always the native API.</p>',
      '  <h4>Are v4 UUIDs sortable?</h4>',
      '  <p>No. Version 4 UUIDs are random and therefore not sortable. If you need sortable IDs, use v7 (time-ordered) or ULIDs.</p>',
      '  <h4>Can I use these as database primary keys?</h4>',
      '  <p>Yes. UUIDs are standard as primary keys in PostgreSQL, MySQL, SQLite, and most NoSQL databases. Be aware that random v4 UUIDs can cause B-tree index fragmentation in some databases; if write throughput matters, consider UUID v7 or ULIDs.</p>',
      '  <h4>Why is the count limited to 50?</h4>',
      '  <p>The limit is a safety guard against accidental memory pressure in the browser tab. If you need thousands of UUIDs, run the generator multiple times or generate them programmatically with <code>crypto.randomUUID()</code>.</p>',
      '</div>'
    ].join('\n');
  }

  function seoHashGenerator() {
    return [
      '<div class="prose">',
      '  <h2>About the Hash Generator</h2>',
      '  <p>This tool computes cryptographic hash digests of any text using the browser\u2019s native <strong>Web Crypto API</strong>. It supports SHA-256 and SHA-1 — the two most common hash algorithms you will encounter in development and cryptography work.</p>',
      '',
      '  <h3>How to use it</h3>',
      '  <ol>',
      '    <li>Paste or type your text into the <strong>Input</strong> panel.</li>',
      '    <li>Choose <strong>SHA-256</strong> or <strong>SHA-1</strong> from the algorithm dropdown.</li>',
      '    <li>Click <strong>Hash</strong>.</li>',
      '    <li>The lowercase hexadecimal digest appears in the output panel.</li>',
      '  </ol>',
      '',
      '  <h3>SHA-256 vs. SHA-1</h3>',
      '  <p><strong>SHA-256</strong> produces a 256-bit (64-character hex) digest and is the current industry standard for cryptographic hashing. It is used in TLS certificates, blockchain systems, file integrity checks, and password hashing (as part of schemes like bcrypt or PBKDF2).</p>',
      '  <p><strong>SHA-1</strong> produces a 160-bit (40-character hex) digest. It has been cryptographically broken since 2017 (practical collisions exist) and should not be used for new security-sensitive work. It is still commonly used for checksums and legacy systems, which is why this tool supports it.</p>',
      '',
      '  <h3>What is hashing used for?</h3>',
      '  <ul>',
      '    <li><strong>File integrity</strong> — verifying that a downloaded file has not been tampered with.</li>',
      '    <li><strong>Deduplication</strong> — using a hash as a cheap fingerprint to detect identical content.</li>',
      '    <li><strong>Password storage</strong> — storing password hashes (usually with a salt) instead of plaintext.</li>',
      '    <li><strong>Content addressing</strong> — naming files by their hash (Git, IPFS, content delivery networks).</li>',
      '    <li><strong>Digital signatures</strong> — hashing a document before signing it.</li>',
      '  </ul>',
      '',
      '  <h3>Is my data safe?</h3>',
      '  <p>Yes. Hashing happens entirely in your browser. Your text is never transmitted to any server. This is also true of the hashes themselves — they are computed locally and never stored.</p>',
      '',
      '  <h3>Frequently asked questions</h3>',
      '  <h4>Is this the same hash as <code>sha256sum</code>?</h4>',
      '  <p>Yes. The output is the same hex-encoded digest produced by command-line tools like <code>sha256sum</code> on Linux or <code>shasum -a 256</code> on macOS, provided you hash the same exact bytes (including newlines and encoding).</p>',
      '  <h4>Does it support MD5?</h4>',
      '  <p>No. MD5 is cryptographically broken and not exposed by the Web Crypto API. If you need MD5, use a dedicated tool — but never for security-sensitive purposes.</p>',
      '  <h4>Can I hash a file?</h4>',
      '  <p>Not directly with this tool — it hashes text input. To hash a file, read it in your browser (e.g., with a <code>FileReader</code>), convert it to bytes, and pass the bytes to <code>crypto.subtle.digest()</code>.</p>',
      '  <h4>Why does the same text always produce the same hash?</h4>',
      '  <p>Hashing is deterministic — the same input always produces the same output. This is what makes hashes useful for integrity checks. It also means hashes are not encryption: you cannot reverse a hash to recover the input, but you can guess.</p>',
      '</div>'
    ].join('\n');
  }

  function seoTimestampConverter() {
    return [
      '<div class="prose">',
      '  <h2>About the Unix Timestamp Converter</h2>',
      '  <p>The Unix timestamp (also called epoch time) is the number of seconds since midnight UTC on January 1, 1970. It is the universal way to represent time in software — every programming language, operating system, and database supports it. This tool converts between Unix timestamps and human-readable dates.</p>',
      '',
      '  <h3>How to use it</h3>',
      '  <ol>',
      '    <li>Choose <strong>Unix → Date</strong> or <strong>Date → Unix</strong> from the toolbar.</li>',
      '    <li>For Unix → Date: enter a Unix timestamp in seconds (e.g. <code>1700000000</code>) and click <strong>Convert</strong>.</li>',
      '    <li>For Date → Unix: pick a date and time and click <strong>Convert</strong>.</li>',
      '    <li>Use the <strong>Now</strong> button to insert the current timestamp.</li>',
      '  </ol>',
      '',
      '  <h3>ISO 8601 vs. UTC vs. Local</h3>',
      '  <p>When you convert a Unix timestamp, this tool displays the result in three formats:</p>',
      '  <ul>',
      '    <li><strong>ISO 8601</strong> — <code>2025-01-15T12:30:00.000Z</code>. This is the format used by JavaScript, JSON APIs, and most modern databases. The trailing <code>Z</code> means UTC.</li>',
      '    <li><strong>UTC string</strong> — <code>Wed, 15 Jan 2025 12:30:00 GMT</code>. A human-readable, timezone-stable representation.</li>',
      '    <li><strong>Local string</strong> — the date rendered in your browser\u2019s local timezone. Useful for users but should never be persisted to a database.</li>',
      '  </ul>',
      '',
      '  <h3>Seconds vs. milliseconds</h3>',
      '  <p>Unix timestamps are traditionally in <strong>seconds</strong>, but JavaScript\u2019s <code>Date.now()</code> returns <strong>milliseconds</strong>. This is one of the most common sources of bugs in date handling. This tool accepts seconds and displays both seconds and milliseconds in the output so you can compare against the values your code is producing.</p>',
      '',
      '  <h3>Is my data safe?</h3>',
      '  <p>Yes. All conversion happens locally. No timestamps are sent anywhere, and no history is stored.</p>',
      '',
      '  <h3>Frequently asked questions</h3>',
      '  <h4>Why does my timestamp say 1970?</h4>',
      '  <p>A timestamp of <code>0</code> means the Unix epoch itself — January 1, 1970, 00:00:00 UTC. A timestamp of <code>1</code> is one second later. Negative timestamps (if your input allows it) correspond to dates before 1970.</p>',
      '  <h4>What is the year 2038 problem?</h4>',
      '  <p>On 32-bit systems, timestamps were often stored in a signed 32-bit integer, which overflows on January 19, 2038. Modern 64-bit systems and browsers have no such limit — this tool supports any date JavaScript can represent (over ±275,000 years).</p>',
      '  <h4>How do timezones affect Unix timestamps?</h4>',
      '  <p>They don\u2019t. A Unix timestamp is always in UTC. Only the human-readable display changes based on your timezone. This is why timestamps are the correct way to store time in databases.</p>',
      '  <h4>Can I convert negative timestamps?</h4>',
      '  <p>Yes. Negative timestamps represent dates before 1970. Enter them like any other number.</p>',
      '</div>'
    ].join('\n');
  }

  function seoUrlEncoder() {
    return [
      '<div class="prose">',
      '  <h2>About the URL Encoder / Decoder</h2>',
      '  <p>URLs have a limited character set. Spaces, ampersands, question marks, and non-ASCII characters must be percent-encoded to travel safely through HTTP. This tool uses the browser\u2019s native <code>encodeURIComponent</code> and <code>decodeURIComponent</code> functions to do exactly that.</p>',
      '',
      '  <h3>How to use it</h3>',
      '  <ol>',
      '    <li>Choose <strong>Encode</strong> or <strong>Decode</strong> from the toolbar.</li>',
      '    <li>Paste your text into the <strong>Input</strong> panel.</li>',
      '    <li>Click <strong>Convert</strong>.</li>',
      '    <li>Copy the result from the output panel.</li>',
      '  </ol>',
      '',
      '  <h3>encodeURIComponent vs. encodeURI</h3>',
      '  <p>JavaScript provides two encoding functions:</p>',
      '  <ul>',
      '    <li><code>encodeURIComponent</code> — encodes everything that is not unreserved in a URI component. Use this for query string values, path segments, and any individual piece of a URL.</li>',
      '    <li><code>encodeURI</code> — leaves reserved characters like <code>:</code>, <code>/</code>, <code>?</code>, <code>&amp;</code>, and <code>#</code> intact. Use this only to encode a complete URL, never a component.</li>',
      '  </ul>',
      '  <p>This tool uses <code>encodeURIComponent</code> because it is the correct choice for the individual values that make up a URL.</p>',
      '',
      '  <h3>Common use cases</h3>',
      '  <ul>',
      '    <li><strong>Query strings</strong> — <code>?q=caf%C3%A9&amp;lang=fr</code></li>',
      '    <li><strong>Path segments</strong> — <code>/users/John%20Doe</code></li>',
      '    <li><strong>Redirect URLs</strong> — <code>?next=https%3A%2F%2Fexample.com</code></li>',
      '    <li><strong>Form data</strong> — <code>application/x-www-form-urlencoded</code></li>',
      '    <li><strong>OAuth callbacks</strong> — the <code>redirect_uri</code> parameter must be percent-encoded.</li>',
      '  </ul>',
      '',
      '  <h3>Is my data safe?</h3>',
      '  <p>Yes. Encoding and decoding are performed locally by your browser. Nothing is sent anywhere.</p>',
      '',
      '  <h3>Frequently asked questions</h3>',
      '  <h4>Why did my <code>+</code> become <code>%2B</code>?</h4>',
      '  <p><code>encodeURIComponent</code> encodes <code>+</code> as <code>%2B</code> because <code>+</code> is a reserved character. In form-encoded data (application/x-www-form-urlencoded), <code>+</code> is a substitute for space — that is a different encoding convention. This tool uses URI encoding, where spaces become <code>%20</code>, not <code>+</code>.</p>',
      '  <h4>Why did my space become <code>%20</code>?</h4>',
      '  <p>That is correct URI encoding. If you need form encoding (where space becomes <code>+</code>), use <code>URLSearchParams</code> instead.</p>',
      '  <h4>Does decoding fail on invalid input?</h4>',
      '  <p>Yes. <code>decodeURIComponent</code> throws a <code>URIError</code> if the input contains a malformed percent-escape (like <code>%ZZ</code>). This tool catches that error and displays a clear message.</p>',
      '  <h4>Should I encode a full URL or just a component?</h4>',
      '  <p>Encode the individual components (query values, path segments), not the whole URL. If you encode the whole URL with <code>encodeURIComponent</code>, the protocol and slashes will be encoded too, breaking the URL.</p>',
      '</div>'
    ].join('\n');
  }

  function seoJwtDecoder() {
    return [
      '<div class="prose">',
      '  <h2>About the JWT Decoder</h2>',
      '  <p>A JSON Web Token (JWT) is a compact, URL-safe way to represent claims between two parties. It is the dominant authentication mechanism on the modern web. This tool decodes the three segments of a JWT — header, payload, and signature — and displays the contents in a human-readable format.</p>',
      '',
      '  <h3>How to use it</h3>',
      '  <ol>',
      '    <li>Paste the full JWT into the <strong>JWT Token</strong> field.</li>',
      '    <li>Click <strong>Decode</strong>.</li>',
      '    <li>The header and payload are displayed as formatted JSON.</li>',
      '    <li>Standard claims (iss, sub, aud, iat, nbf, exp, jti) are extracted and listed.</li>',
      '    <li>Expiration status is shown at the top: valid, expired, or no exp claim.</li>',
      '  </ol>',
      '',
      '  <h3>JWT structure</h3>',
      '  <p>A JWT is three Base64url-encoded segments separated by dots:</p>',
      '  <pre><code>eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c</code></pre>',
      '  <ul>',
      '    <li><strong>Header</strong> — a JSON object describing the token type and signing algorithm.</li>',
      '    <li><strong>Payload</strong> — a JSON object containing the claims you want to assert (user ID, roles, expiry, etc.).</li>',
      '    <li><strong>Signature</strong> — a cryptographic signature created by signing the header and payload with a secret or private key. This tool does not verify signatures — see the FAQ.</li>',
      '  </ul>',
      '',
      '  <h3>Standard claims</h3>',
      '  <ul>',
      '    <li><code>iss</code> — issuer of the token.</li>',
      '    <li><code>sub</code> — subject (usually the user ID).</li>',
      '    <li><code>aud</code> — audience (who the token is intended for).</li>',
      '    <li><code>exp</code> — expiration time (Unix seconds).</li>',
      '    <li><code>nbf</code> — not before (Unix seconds).</li>',
      '    <li><code>iat</code> — issued at (Unix seconds).</li>',
      '    <li><code>jti</code> — unique identifier for the token.</li>',
      '  </ul>',
      '',
      '  <h3>Is my data safe?</h3>',
      '  <p>Yes. Decoding happens entirely in your browser. Your token is never transmitted, logged, or stored. You can safely inspect tokens from development or production without touching a server.</p>',
      '',
      '  <h3>Frequently asked questions</h3>',
      '  <h4>Does this tool verify the signature?</h4>',
      '  <p>No. This is a <strong>decoder</strong>, not a validator. Verifying a signature requires the signing key, which you should never paste into a web tool. Always verify JWTs on your server using the secret key or public key.</p>',
      '  <h4>Why does it say my token is invalid?</h4>',
      '  <p>If the tool reports "invalid JWT", the token either does not have exactly 3 dot-separated parts, or one of the segments is not valid Base64url. Common causes: leading/trailing whitespace, a partial copy, or a token from a non-standard library.</p>',
      '  <h4>Why is my token expired?</h4>',
      '  <p>The <code>exp</code> claim is in Unix seconds. If <code>exp</code> is less than the current time, the token is expired. The tool shows how long ago it expired.</p>',
      '  <h4>What does "no exp claim" mean?</h4>',
      '  <p>The token has no expiration — it is valid until its signature is invalidated by other means. This is generally a security risk and modern authentication systems always include an <code>exp</code> claim.</p>',
      '  <h4>Can I decode tokens with non-UTF-8 payloads?</h4>',
      '  <p>JWTs are defined as UTF-8 encoded JSON. This tool uses <code>TextDecoder</code>, which assumes UTF-8. If your payload contains non-UTF-8 binary data, decoding will not work correctly.</p>',
      '</div>'
    ].join('\n');
  }

  /* ========================================================================
     Init
     ======================================================================== */

  function init() {
    var params = new URLSearchParams(window.location.search);
    var toolId = (params.get('tool') || 'json_formatter').toLowerCase().trim();
    var tool = TOOLS[toolId] || TOOLS.json_formatter;

    // Update document metadata
    document.title = tool.title + ' — CS Dev Platform';
    var metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      metaDesc.setAttribute('content', tool.description);
    }

    // Update page header
    var badgeEl = document.getElementById('tool-badge');
    if (badgeEl) badgeEl.textContent = tool.badge;

    var titleEl = document.getElementById('tool-title');
    if (titleEl) titleEl.textContent = tool.title;

    var descEl = document.getElementById('tool-description');
    if (descEl) descEl.textContent = tool.description;

    // Render tool UI
    var rootEl = document.getElementById('tool-root');
    if (rootEl) {
      rootEl.innerHTML = '';
      try {
        tool.render(rootEl);
      } catch (error) {
        rootEl.innerHTML =
          '<div class="tool-panel" style="padding:20px;">' +
          '<h2 class="tool-panel__title" style="margin-bottom:8px;">Tool failed to load</h2>' +
          '<p style="color:var(--color-text-secondary);">' +
          escapeHtml(error.message) +
          '</p></div>';
      }
    }

    // Render SEO section
    var seoEl = document.getElementById('tool-seo');
    if (seoEl) {
      try {
        seoEl.innerHTML = tool.seo();
      } catch (error) {
        seoEl.innerHTML = '';
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();