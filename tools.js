/* ==========================================================================
   CS Dev Platform — Phase 1 Interactive Tools (14 tools)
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

  /* Cryptographically secure random integer in [0, max) */
  function secureRandomInt(max) {
    if (max <= 0) return 0;
    if (max === 1) return 0;
    var array = new Uint32Array(1);
    var limit = Math.floor(4294967296 / max) * max;
    var value;
    do {
      crypto.getRandomValues(array);
      value = array[0];
    } while (value >= limit);
    return value % max;
  }

  /* Longest Common Subsequence diff for line-by-line comparison */
  function lcsDiff(a, b) {
    var m = a.length;
    var n = b.length;
    var dp = [];
    for (var i = 0; i <= m; i++) {
      dp.push(new Array(n + 1).fill(0));
    }
    for (var ii = 1; ii <= m; ii++) {
      for (var jj = 1; jj <= n; jj++) {
        if (a[ii - 1] === b[jj - 1]) {
          dp[ii][jj] = dp[ii - 1][jj - 1] + 1;
        } else {
          dp[ii][jj] = Math.max(dp[ii - 1][jj], dp[ii][jj - 1]);
        }
      }
    }
    var result = [];
    var x = m;
    var y = n;
    while (x > 0 && y > 0) {
      if (a[x - 1] === b[y - 1]) {
        result.unshift({ type: 'unchanged', value: a[x - 1] });
        x--;
        y--;
      } else if (dp[x - 1][y] >= dp[x][y - 1]) {
        result.unshift({ type: 'removed', value: a[x - 1] });
        x--;
      } else {
        result.unshift({ type: 'added', value: b[y - 1] });
        y--;
      }
    }
    while (x > 0) {
      result.unshift({ type: 'removed', value: a[x - 1] });
      x--;
    }
    while (y > 0) {
      result.unshift({ type: 'added', value: b[y - 1] });
      y--;
    }
    return result;
  }

  /* Minimal inline markdown parser */
  function parseInlineMarkdown(text) {
    var codeSpans = [];
    var work = String(text).replace(/`([^`]+)`/g, function (match, code) {
      var idx = codeSpans.length;
      codeSpans.push(code);
      return '\u0000CODE' + idx + '\u0000';
    });

    work = escapeHtml(work);

    work = work.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    work = work.replace(/__([^_]+)__/g, '<strong>$1</strong>');
    work = work.replace(/\*([^*]+)\*/g, '<em>$1</em>');
    work = work.replace(/_([^_]+)_/g, '<em>$1</em>');
    work = work.replace(/~~([^~]+)~~/g, '<del>$1</del>');
    work = work.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1">');
    work = work.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');

    work = work.replace(/\u0000CODE(\d+)\u0000/g, function (match, idx) {
      return '<code>' + escapeHtml(codeSpans[parseInt(idx, 10)]) + '</code>';
    });

    return work;
  }

  /* Block-level markdown parser */
  function parseMarkdown(md) {
    var lines = String(md).split('\n');
    var html = [];
    var i = 0;

    while (i < lines.length) {
      var line = lines[i];

      if (/^```/.test(line)) {
        var lang = line.slice(3).trim();
        var codeLines = [];
        i++;
        while (i < lines.length && !/^```/.test(lines[i])) {
          codeLines.push(lines[i]);
          i++;
        }
        i++;
        var langClass = lang ? ' class="language-' + escapeHtml(lang) + '"' : '';
        html.push('<pre><code' + langClass + '>' + escapeHtml(codeLines.join('\n')) + '</code></pre>');
        continue;
      }

      var headingMatch = line.match(/^(#{1,6})\s+(.+)$/);
      if (headingMatch) {
        var level = headingMatch[1].length;
        html.push('<h' + level + '>' + parseInlineMarkdown(headingMatch[2]) + '</h' + level + '>');
        i++;
        continue;
      }

      if (/^(\*{3,}|-{3,}|_{3,})$/.test(line.trim())) {
        html.push('<hr>');
        i++;
        continue;
      }

      if (/^>\s?/.test(line)) {
        var quoteLines = [];
        while (i < lines.length && /^>\s?/.test(lines[i])) {
          quoteLines.push(lines[i].replace(/^>\s?/, ''));
          i++;
        }
        html.push('<blockquote>' + parseInlineMarkdown(quoteLines.join(' ')) + '</blockquote>');
        continue;
      }

      if (/^\s*[-*+]\s+/.test(line)) {
        var uItems = [];
        while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
          uItems.push(lines[i].replace(/^\s*[-*+]\s+/, ''));
          i++;
        }
        html.push('<ul>' + uItems.map(function (item) {
          return '<li>' + parseInlineMarkdown(item) + '</li>';
        }).join('') + '</ul>');
        continue;
      }

      if (/^\s*\d+\.\s+/.test(line)) {
        var oItems = [];
        while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
          oItems.push(lines[i].replace(/^\s*\d+\.\s+/, ''));
          i++;
        }
        html.push('<ol>' + oItems.map(function (item) {
          return '<li>' + parseInlineMarkdown(item) + '</li>';
        }).join('') + '</ol>');
        continue;
      }

      if (line.trim() === '') {
        i++;
        continue;
      }

      var paraLines = [];
      while (i < lines.length) {
        var current = lines[i];
        if (
          current.trim() === '' ||
          /^(#{1,6})\s+/.test(current) ||
          /^```/.test(current) ||
          /^>\s?/.test(current) ||
          /^\s*[-*+]\s+/.test(current) ||
          /^\s*\d+\.\s+/.test(current) ||
          /^(\*{3,}|-{3,}|_{3,})$/.test(current.trim())
        ) {
          break;
        }
        paraLines.push(current);
        i++;
      }
      if (paraLines.length) {
        html.push('<p>' + parseInlineMarkdown(paraLines.join(' ')) + '</p>');
      }
    }

    return html.join('\n');
  }

  /* Color conversion helpers */
  function hexToRgb(hex) {
    if (!hex) return null;
    var cleaned = String(hex).replace('#', '').trim();
    if (cleaned.length === 3) {
      cleaned = cleaned.split('').map(function (c) { return c + c; }).join('');
    }
    if (cleaned.length !== 6) return null;
    if (!/^[0-9a-fA-F]{6}$/.test(cleaned)) return null;
    var r = parseInt(cleaned.slice(0, 2), 16);
    var g = parseInt(cleaned.slice(2, 4), 16);
    var b = parseInt(cleaned.slice(4, 6), 16);
    return { r: r, g: g, b: b };
  }

  function rgbToHex(r, g, b) {
    var toHex = function (v) {
      var clamped = Math.max(0, Math.min(255, Math.round(v)));
      return clamped.toString(16).padStart(2, '0');
    };
    return '#' + toHex(r) + toHex(g) + toHex(b);
  }

  function rgbToHsl(r, g, b) {
    var rn = r / 255;
    var gn = g / 255;
    var bn = b / 255;
    var max = Math.max(rn, gn, bn);
    var min = Math.min(rn, gn, bn);
    var h = 0;
    var s = 0;
    var l = (max + min) / 2;

    if (max !== min) {
      var d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case rn: h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6; break;
        case gn: h = ((bn - rn) / d + 2) / 6; break;
        case bn: h = ((rn - gn) / d + 4) / 6; break;
      }
    }

    return {
      h: Math.round(h * 360),
      s: Math.round(s * 100),
      l: Math.round(l * 100)
    };
  }

  function hslToRgb(h, s, l) {
    var hn = (((h % 360) + 360) % 360) / 360;
    var sn = s / 100;
    var ln = l / 100;
    var r, g, b;

    if (sn === 0) {
      r = g = b = ln;
    } else {
      var hue2rgb = function (p, q, t) {
        if (t < 0) t += 1;
        if (t > 1) t -= 1;
        if (t < 1 / 6) return p + (q - p) * 6 * t;
        if (t < 1 / 2) return q;
        if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
        return p;
      };
      var q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn;
      var p = 2 * ln - q;
      r = hue2rgb(p, q, hn + 1 / 3);
      g = hue2rgb(p, q, hn);
      b = hue2rgb(p, q, hn - 1 / 3);
    }

    return {
      r: Math.round(r * 255),
      g: Math.round(g * 255),
      b: Math.round(b * 255)
    };
  }

  /* Number base conversion using BigInt for large values */
  function convertBase(value, fromBase, toBase) {
    if (!value) return '';
    var working = String(value).trim();
    if (!working) return '';

    var sign = '';
    if (working[0] === '-') {
      sign = '-';
      working = working.slice(1);
    }

    var validators = {
      2: /^[01]+$/,
      8: /^[0-7]+$/,
      10: /^\d+$/,
      16: /^[0-9a-fA-F]+$/
    };

    if (!validators[fromBase] || !validators[fromBase].test(working)) {
      return null;
    }

    try {
      var prefix = fromBase === 16 ? '0x' : fromBase === 8 ? '0o' : fromBase === 2 ? '0b' : '';
      var big = BigInt(prefix + working);
      return sign + big.toString(toBase).toUpperCase();
    } catch (error) {
      return null;
    }
  }

  /* ========================================================================
     Tool Registry
     ======================================================================== */

  var TOOLS = {

    json_formatter: {
      title: 'JSON Formatter, Validator & Minifier',
      description: 'Beautify, validate, and minify JSON payloads instantly — right in your browser. Choose your indentation, spot syntax errors immediately, and copy the result with a single click.',
      badge: 'JSON · Format · Validate',
      render: renderJsonFormatter,
      seo: seoJsonFormatter
    },

    base64: {
      title: 'Base64 Encoder / Decoder',
      description: 'Encode and decode Base64 strings with full UTF-8 support. Perfect for data URLs, API payloads, and binary-safe text transport.',
      badge: 'Base64 · Encode · Decode',
      render: renderBase64,
      seo: seoBase64
    },

    regex_tester: {
      title: 'Regex Tester',
      description: 'Test JavaScript regular expressions with live highlighting, match counts, and match groups. Supports the g, i, m, s, and u flags.',
      badge: 'Regex · Match · Flags',
      render: renderRegexTester,
      seo: seoRegexTester
    },

    uuid_generator: {
      title: 'UUID Generator',
      description: 'Generate cryptographically random v4 UUIDs in bulk. Uses the browser\u2019s built-in crypto.randomUUID() — no network round-trips, no tracking.',
      badge: 'UUID · v4 · Bulk',
      render: renderUuidGenerator,
      seo: seoUuidGenerator
    },

    hash_generator: {
      title: 'SHA-256 & SHA-1 Hash Generator',
      description: 'Compute SHA-256 and SHA-1 digests from any text using the browser\u2019s native Web Crypto API. Every hash is computed locally in your tab.',
      badge: 'Hash · SHA-256 · SHA-1',
      render: renderHashGenerator,
      seo: seoHashGenerator
    },

    timestamp_converter: {
      title: 'Unix Timestamp Converter',
      description: 'Convert Unix timestamps to ISO, UTC, and local dates — and convert dates back to Unix seconds with millisecond precision.',
      badge: 'Unix · ISO · Local',
      render: renderTimestampConverter,
      seo: seoTimestampConverter
    },

    url_encoder: {
      title: 'URL Encoder / Decoder',
      description: 'Encode and decode URI components safely for query strings, path segments, and redirect URLs using native encodeURIComponent and decodeURIComponent.',
      badge: 'URL · URI · Percent',
      render: renderUrlEncoder,
      seo: seoUrlEncoder
    },

    jwt_decoder: {
      title: 'JWT Decoder',
      description: 'Decode JSON Web Token headers and payloads locally, inspect standard claims, and check whether the token has expired. Nothing is uploaded.',
      badge: 'JWT · Decode · Inspect',
      render: renderJwtDecoder,
      seo: seoJwtDecoder
    },

    password_generator: {
      title: 'Secure Password Generator',
      description: 'Generate cryptographically secure passwords using the browser\u2019s native crypto.getRandomValues() API. Choose length, character sets, and generate strong passwords in bulk.',
      badge: 'Password · Crypto · Secure',
      render: renderPasswordGenerator,
      seo: seoPasswordGenerator
    },

    color_converter: {
      title: 'Color Converter (HEX / RGB / HSL)',
      description: 'Convert colors between HEX, RGB, and HSL formats with a live preview, native color picker sync, and one-click copy for each format.',
      badge: 'Color · HEX · RGB · HSL',
      render: renderColorConverter,
      seo: seoColorConverter
    },

    text_diff: {
      title: 'Text & Code Diff Checker',
      description: 'Compare two texts or code files line-by-line and highlight added, removed, and unchanged lines. Runs entirely in your browser.',
      badge: 'Diff · Compare · Lines',
      render: renderTextDiff,
      seo: seoTextDiff
    },

    markdown_preview: {
      title: 'Markdown Preview & HTML Converter',
      description: 'Write Markdown and see live HTML output — headings, lists, links, code blocks, and more. Copy the rendered HTML with one click.',
      badge: 'Markdown · Preview · HTML',
      render: renderMarkdownPreview,
      seo: seoMarkdownPreview
    },

    word_counter: {
      title: 'Word, Character & Reading Time Counter',
      description: 'Count words, characters, sentences, paragraphs, and lines in real time — plus estimated reading time at 200 words per minute.',
      badge: 'Words · Characters · Time',
      render: renderWordCounter,
      seo: seoWordCounter
    },

    base_converter: {
      title: 'Number Base Converter',
      description: 'Convert numbers between binary, octal, decimal, and hexadecimal bases live. Handles arbitrarily large values using BigInt.',
      badge: 'Binary · Octal · Decimal · Hex',
      render: renderBaseConverter,
      seo: seoBaseConverter
    },

         subnet_calculator: {
      title: 'IPv4 Subnet & CIDR Calculator',
      description: 'Calculate network address, broadcast address, subnet mask, wildcard mask, usable host range, and total host count from any IPv4 address and CIDR prefix.',
      badge: 'IPv4 · Subnet · CIDR',
      render: renderSubnetCalculator,
      seo: seoSubnetCalculator
    },

    sql_formatter: {
      title: 'SQL Query Formatter & Minifier',
      description: 'Format SQL queries with uppercase keywords and clean indentation, or minify them into a compact single-line statement for logs and scripts.',
      badge: 'SQL · Format · Minify',
      render: renderSqlFormatter,
      seo: seoSqlFormatter
    },

    csv_to_json: {
      title: 'CSV ↔ JSON Converter',
      description: 'Convert between CSV and JSON bidirectionally. Supports comma, semicolon, and tab delimiters, quoted fields, and a header-row toggle.',
      badge: 'CSV · JSON · Convert',
      render: renderCsvToJson,
      seo: seoCsvToJson
    },

    code_minifier: {
      title: 'CSS & JavaScript Minifier',
      description: 'Safely strip comments and unnecessary whitespace from CSS or JavaScript — see exactly how many bytes you save before deploying.',
      badge: 'CSS · JS · Minify',
      render: renderCodeMinifier,
      seo: seoCodeMinifier
    },

    cron_explainer: {
      title: 'Cron Expression Parser & Explainer',
      description: 'Parse standard 5-field cron expressions into clear human-readable English, validate field ranges, and try common presets with one click.',
      badge: 'Cron · Parse · Explain',
      render: renderCronExplainer,
      seo: seoCronExplainer
    },

    lorem_generator: {
      title: 'Lorem Ipsum Generator',
      description: 'Generate paragraphs, sentences, or words of Lorem Ipsum placeholder text, with optional classic opening and one-click copy.',
      badge: 'Lorem · Ipsum · Dummy',
      render: renderLoremGenerator,
      seo: seoLoremGenerator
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
      var flags = regex.flags.indexOf('g') !== -1 ? regex.flags : regex.flags + 'g';
      var re = new RegExp(regex.source, flags);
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

      var allMatches = [];
      var listFlags = regex.flags.indexOf('g') !== -1 ? regex.flags : regex.flags + 'g';
      var listRe = new RegExp(regex.source, listFlags);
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
     Tool 9 — Secure Password Generator
     ======================================================================== */

  function renderPasswordGenerator(root) {
    root.innerHTML = [
      '<div class="tool-toolbar">',
      '  <label for="pw_length">Length: <strong id="pw_length_label">16</strong></label>',
      '  <input type="range" id="pw_length" min="8" max="64" value="16" style="flex: 1; max-width: 400px; accent-color: var(--color-accent);" aria-label="Password length">',
      '</div>',
      '<div class="cluster" style="gap: 20px; margin-bottom: 20px;">',
      '  <label><input type="checkbox" id="pw_uppercase" checked> Uppercase (A-Z)</label>',
      '  <label><input type="checkbox" id="pw_lowercase" checked> Lowercase (a-z)</label>',
      '  <label><input type="checkbox" id="pw_numbers" checked> Numbers (0-9)</label>',
      '  <label><input type="checkbox" id="pw_symbols" checked> Symbols (!@#$…)</label>',
      '</div>',
      '<section class="tool-panel" aria-labelledby="pw_output_label">',
      '  <div class="tool-panel__header">',
      '    <h2 class="tool-panel__title" id="pw_output_label">Generated Password</h2>',
      '    <div class="tool-actions">',
      '      <button class="btn btn-ghost btn-sm" type="button" id="pw_copy">Copy</button>',
      '    </div>',
      '  </div>',
      '  <div class="tool-panel__body">',
      '    <div id="pw_output" aria-live="polite" role="status" style="font-family: var(--font-mono); font-size: 1.125rem; padding: 16px; background: var(--color-bg-subtle); border-radius: var(--radius-md); min-height: 60px; word-break: break-all; line-height: 1.6; letter-spacing: 0.02em;"></div>',
      '  </div>',
      '</section>',
      '<div class="tool-toolbar">',
      '  <button class="btn btn-primary" type="button" id="pw_generate">Generate New Password</button>',
      '</div>'
    ].join('\n');

    var lengthInput = qs('#pw_length', root);
    var lengthLabel = qs('#pw_length_label', root);
    var upperBox = qs('#pw_uppercase', root);
    var lowerBox = qs('#pw_lowercase', root);
    var numberBox = qs('#pw_numbers', root);
    var symbolBox = qs('#pw_symbols', root);
    var outputEl = qs('#pw_output', root);
    var generateBtn = qs('#pw_generate', root);
    var copyBtn = qs('#pw_copy', root);

    var SETS = {
      uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
      lowercase: 'abcdefghijklmnopqrstuvwxyz',
      numbers: '0123456789',
      symbols: '!@#$%^&*()_+-=[]{}|;:,.<>?/~'
    };

    function generate() {
      var length = parseInt(lengthInput.value, 10);
      if (isNaN(length) || length < 8) length = 8;
      if (length > 64) length = 64;

      var pools = [];
      var allChars = '';
      if (upperBox.checked) {
        pools.push(SETS.uppercase);
        allChars += SETS.uppercase;
      }
      if (lowerBox.checked) {
        pools.push(SETS.lowercase);
        allChars += SETS.lowercase;
      }
      if (numberBox.checked) {
        pools.push(SETS.numbers);
        allChars += SETS.numbers;
      }
      if (symbolBox.checked) {
        pools.push(SETS.symbols);
        allChars += SETS.symbols;
      }

      if (!pools.length) {
        outputEl.textContent = 'Select at least one character set.';
        return;
      }

      if (!crypto || typeof crypto.getRandomValues !== 'function') {
        outputEl.textContent = 'Your browser does not support crypto.getRandomValues.';
        return;
      }

      var chars = [];
      // Guarantee at least one from each selected pool
      for (var p = 0; p < pools.length && chars.length < length; p++) {
        chars.push(pools[p][secureRandomInt(pools[p].length)]);
      }

      // Fill the rest randomly
      while (chars.length < length) {
        chars.push(allChars[secureRandomInt(allChars.length)]);
      }

      // Fisher-Yates shuffle
      for (var i = chars.length - 1; i > 0; i--) {
        var j = secureRandomInt(i + 1);
        var tmp = chars[i];
        chars[i] = chars[j];
        chars[j] = tmp;
      }

      outputEl.textContent = chars.slice(0, length).join('');
    }

    lengthInput.addEventListener('input', function () {
      lengthLabel.textContent = lengthInput.value;
      generate();
    });

    [upperBox, lowerBox, numberBox, symbolBox].forEach(function (box) {
      box.addEventListener('change', generate);
    });

    generateBtn.addEventListener('click', generate);

    copyBtn.addEventListener('click', function () {
      var text = outputEl.textContent;
      if (!text) return;
      copyToClipboard(text).then(function (ok) {
        if (ok) flashCopyButton(copyBtn, 'Copy');
      });
    });

    lengthLabel.textContent = lengthInput.value;
    generate();
  }

  /* ========================================================================
     Tool 10 — Color Converter (HEX / RGB / HSL)
     ======================================================================== */

  function renderColorConverter(root) {
    root.innerHTML = [
      '<div class="tool-layout">',
      '  <section class="tool-panel" aria-labelledby="color_preview_label">',
      '    <div class="tool-panel__header">',
      '      <h2 class="tool-panel__title" id="color_preview_label">Color Preview</h2>',
      '    </div>',
      '    <div class="tool-panel__body">',
      '      <div id="color_preview" style="height: 200px; border-radius: var(--radius-md); display: flex; align-items: center; justify-content: center; font-family: var(--font-mono); font-size: 1.25rem; font-weight: 700; color: #fff; text-shadow: 0 1px 3px rgba(0,0,0,0.6); margin-bottom: 16px; background: #5E6AD2;">#5E6AD2</div>',
      '      <label for="color_picker" style="display: block; font-size: 0.875rem; color: var(--color-text-secondary); margin-bottom: 8px;">Native Color Picker</label>',
      '      <input type="color" id="color_picker" value="#5e6ad2" style="width: 100%; height: 48px; border: 1px solid var(--color-border); border-radius: var(--radius-md); cursor: pointer; background: transparent;">',
      '    </div>',
      '  </section>',
      '  <section class="tool-panel" aria-labelledby="color_formats_label">',
      '    <div class="tool-panel__header">',
      '      <h2 class="tool-panel__title" id="color_formats_label">Formats</h2>',
      '    </div>',
      '    <div class="tool-panel__body" style="display: flex; flex-direction: column; gap: 20px;">',
      '      <div>',
      '        <label for="color_hex" style="display: block; font-size: 0.875rem; color: var(--color-text-secondary); margin-bottom: 8px;">HEX</label>',
      '        <div style="display: flex; gap: 8px;">',
      '          <input type="text" id="color_hex" value="#5E6AD2" spellcheck="false" autocomplete="off" style="flex: 1; padding: 10px 12px; border: 1px solid var(--color-border); border-radius: var(--radius-md); background: var(--color-surface); font-family: var(--font-mono);">',
      '          <button class="btn btn-secondary btn-sm" type="button" id="color_copy_hex">Copy</button>',
      '        </div>',
      '      </div>',
      '      <div>',
      '        <label for="color_rgb" style="display: block; font-size: 0.875rem; color: var(--color-text-secondary); margin-bottom: 8px;">RGB</label>',
      '        <div style="display: flex; gap: 8px;">',
      '          <input type="text" id="color_rgb" value="rgb(94, 106, 210)" spellcheck="false" autocomplete="off" style="flex: 1; padding: 10px 12px; border: 1px solid var(--color-border); border-radius: var(--radius-md); background: var(--color-surface); font-family: var(--font-mono);">',
      '          <button class="btn btn-secondary btn-sm" type="button" id="color_copy_rgb">Copy</button>',
      '        </div>',
      '      </div>',
      '      <div>',
      '        <label for="color_hsl" style="display: block; font-size: 0.875rem; color: var(--color-text-secondary); margin-bottom: 8px;">HSL</label>',
      '        <div style="display: flex; gap: 8px;">',
      '          <input type="text" id="color_hsl" value="hsl(233, 58%, 60%)" spellcheck="false" autocomplete="off" style="flex: 1; padding: 10px 12px; border: 1px solid var(--color-border); border-radius: var(--radius-md); background: var(--color-surface); font-family: var(--font-mono);">',
      '          <button class="btn btn-secondary btn-sm" type="button" id="color_copy_hsl">Copy</button>',
      '        </div>',
      '      </div>',
      '    </div>',
      '  </section>',
      '</div>'
    ].join('\n');

    var preview = qs('#color_preview', root);
    var picker = qs('#color_picker', root);
    var hexInput = qs('#color_hex', root);
    var rgbInput = qs('#color_rgb', root);
    var hslInput = qs('#color_hsl', root);
    var copyHexBtn = qs('#color_copy_hex', root);
    var copyRgbBtn = qs('#color_copy_rgb', root);
    var copyHslBtn = qs('#color_copy_hsl', root);

    var updatingFrom = null;

    function updateAll(r, g, b) {
      var hex = rgbToHex(r, g, b);
      var hsl = rgbToHsl(r, g, b);

      if (updatingFrom !== 'hex') hexInput.value = hex.toUpperCase();
      if (updatingFrom !== 'rgb') rgbInput.value = 'rgb(' + r + ', ' + g + ', ' + b + ')';
      if (updatingFrom !== 'hsl') hslInput.value = 'hsl(' + hsl.h + ', ' + hsl.s + '%, ' + hsl.l + '%)';
      if (updatingFrom !== 'picker') picker.value = hex;

      preview.style.backgroundColor = hex;
      preview.textContent = hex.toUpperCase();
    }

    function parseRgbString(value) {
      var match = value.match(/(\d{1,3})\D+(\d{1,3})\D+(\d{1,3})/);
      if (!match) return null;
      var r = parseInt(match[1], 10);
      var g = parseInt(match[2], 10);
      var b = parseInt(match[3], 10);
      if (r > 255 || g > 255 || b > 255) return null;
      return { r: r, g: g, b: b };
    }

    function parseHslString(value) {
      var match = value.match(/(\d+)\D+(\d+)\D+(\d+)/);
      if (!match) return null;
      var h = parseInt(match[1], 10);
      var s = parseInt(match[2], 10);
      var l = parseInt(match[3], 10);
      if (s < 0 || s > 100 || l < 0 || l > 100) return null;
      return { h: h, s: s, l: l };
    }

    picker.addEventListener('input', function () {
      updatingFrom = 'picker';
      var rgb = hexToRgb(picker.value);
      if (rgb) updateAll(rgb.r, rgb.g, rgb.b);
      updatingFrom = null;
    });

    hexInput.addEventListener('input', function () {
      updatingFrom = 'hex';
      var rgb = hexToRgb(hexInput.value);
      if (rgb) updateAll(rgb.r, rgb.g, rgb.b);
      updatingFrom = null;
    });

    rgbInput.addEventListener('input', function () {
      updatingFrom = 'rgb';
      var rgb = parseRgbString(rgbInput.value);
      if (rgb) updateAll(rgb.r, rgb.g, rgb.b);
      updatingFrom = null;
    });

    hslInput.addEventListener('input', function () {
      updatingFrom = 'hsl';
      var hsl = parseHslString(hslInput.value);
      if (hsl) {
        var rgb = hslToRgb(hsl.h, hsl.s, hsl.l);
        updateAll(rgb.r, rgb.g, rgb.b);
      }
      updatingFrom = null;
    });

    copyHexBtn.addEventListener('click', function () {
      copyToClipboard(hexInput.value).then(function (ok) {
        if (ok) flashCopyButton(copyHexBtn, 'Copy');
      });
    });

    copyRgbBtn.addEventListener('click', function () {
      copyToClipboard(rgbInput.value).then(function (ok) {
        if (ok) flashCopyButton(copyRgbBtn, 'Copy');
      });
    });

    copyHslBtn.addEventListener('click', function () {
      copyToClipboard(hslInput.value).then(function (ok) {
        if (ok) flashCopyButton(copyHslBtn, 'Copy');
      });
    });

    // Initialize from picker value
    updatingFrom = 'picker';
    var initial = hexToRgb(picker.value);
    if (initial) updateAll(initial.r, initial.g, initial.b);
    updatingFrom = null;
  }

  /* ========================================================================
     Tool 11 — Text & Code Diff Checker
     ======================================================================== */

  function renderTextDiff(root) {
    root.innerHTML = [
      '<div class="tool-layout">',
      '  <section class="tool-panel" aria-labelledby="diff_original_label">',
      '    <div class="tool-panel__header">',
      '      <h2 class="tool-panel__title" id="diff_original_label">Original</h2>',
      '      <div class="tool-actions">',
      '        <button class="btn btn-ghost btn-sm" type="button" id="diff_clear_original">Clear</button>',
      '      </div>',
      '    </div>',
      '    <div class="tool-panel__body">',
      '      <label class="sr-only" for="diff_original">Original text</label>',
      '      <textarea id="diff_original" class="tool-textarea" spellcheck="false" autocapitalize="off" autocomplete="off" placeholder="Paste the original text or code here…"></textarea>',
      '    </div>',
      '  </section>',
      '  <section class="tool-panel" aria-labelledby="diff_modified_label">',
      '    <div class="tool-panel__header">',
      '      <h2 class="tool-panel__title" id="diff_modified_label">Modified</h2>',
      '      <div class="tool-actions">',
      '        <button class="btn btn-ghost btn-sm" type="button" id="diff_clear_modified">Clear</button>',
      '      </div>',
      '    </div>',
      '    <div class="tool-panel__body">',
      '      <label class="sr-only" for="diff_modified">Modified text</label>',
      '      <textarea id="diff_modified" class="tool-textarea" spellcheck="false" autocapitalize="off" autocomplete="off" placeholder="Paste the modified text or code here…"></textarea>',
      '    </div>',
      '  </section>',
      '</div>',
      '<div class="tool-toolbar">',
      '  <button class="btn btn-primary" type="button" id="diff_compare">Compare</button>',
      '  <button class="btn btn-secondary" type="button" id="diff_swap">Swap</button>',
      '</div>',
      '<section class="tool-panel" aria-labelledby="diff_output_label">',
      '  <div class="tool-panel__header">',
      '    <h2 class="tool-panel__title" id="diff_output_label">Diff</h2>',
      '    <div class="tool-actions">',
      '      <span class="badge" id="diff_summary">0 changes</span>',
      '    </div>',
      '  </div>',
      '  <div class="tool-panel__body">',
      '    <div id="diff_output" style="font-family: var(--font-mono); font-size: 0.875rem; line-height: 1.6; overflow-x: auto; min-height: 120px;"></div>',
      '  </div>',
      '</section>'
    ].join('\n');

    var originalInput = qs('#diff_original', root);
    var modifiedInput = qs('#diff_modified', root);
    var compareBtn = qs('#diff_compare', root);
    var swapBtn = qs('#diff_swap', root);
    var clearOriginalBtn = qs('#diff_clear_original', root);
    var clearModifiedBtn = qs('#diff_clear_modified', root);
    var outputEl = qs('#diff_output', root);
    var summaryEl = qs('#diff_summary', root);

    function renderDiff(diff) {
      if (!diff.length) {
        return '<div style="color: var(--color-text-tertiary);">Both inputs are empty.</div>';
      }

      var added = 0;
      var removed = 0;
      for (var i = 0; i < diff.length; i++) {
        if (diff[i].type === 'added') added++;
        else if (diff[i].type === 'removed') removed++;
      }

      if (added === 0 && removed === 0) {
        summaryEl.textContent = 'No differences';
        return '<div style="color: var(--color-success);">Texts are identical — ' + diff.length + ' line' + (diff.length === 1 ? '' : 's') + ' matched.</div>';
      }

      summaryEl.textContent = '+' + added + ' / −' + removed;

      return diff.map(function (item) {
        if (item.type === 'added') {
          return '<div style="background: rgba(22, 163, 74, 0.12); color: var(--color-success); padding: 2px 10px; border-left: 3px solid var(--color-success);"><span style="opacity:0.6;">+</span> ' + escapeHtml(item.value) + '</div>';
        } else if (item.type === 'removed') {
          return '<div style="background: rgba(220, 38, 38, 0.12); color: var(--color-danger); padding: 2px 10px; border-left: 3px solid var(--color-danger); text-decoration: line-through; opacity: 0.85;"><span style="opacity:0.6;">−</span> ' + escapeHtml(item.value) + '</div>';
        } else {
          return '<div style="padding: 2px 10px; color: var(--color-text-secondary); border-left: 3px solid transparent;"><span style="opacity:0.5;">&nbsp;</span> ' + escapeHtml(item.value) + '</div>';
        }
      }).join('');
    }

    function compare() {
      var originalLines = originalInput.value === '' ? [] : originalInput.value.split('\n');
      var modifiedLines = modifiedInput.value === '' ? [] : modifiedInput.value.split('\n');

      if (originalLines.length > 1000 || modifiedLines.length > 1000) {
        summaryEl.textContent = 'Too large';
        outputEl.innerHTML = '<div style="color: var(--color-warning);">Input is too large. Please limit to 1000 lines per side.</div>';
        return;
      }

      var diff = lcsDiff(originalLines, modifiedLines);
      outputEl.innerHTML = renderDiff(diff);
    }

    compareBtn.addEventListener('click', compare);

    swapBtn.addEventListener('click', function () {
      var tmp = originalInput.value;
      originalInput.value = modifiedInput.value;
      modifiedInput.value = tmp;
      compare();
    });

    clearOriginalBtn.addEventListener('click', function () {
      originalInput.value = '';
      originalInput.focus();
    });

    clearModifiedBtn.addEventListener('click', function () {
      modifiedInput.value = '';
      modifiedInput.focus();
    });

    var debouncedCompare = debounce(compare, 300);
    originalInput.addEventListener('input', debouncedCompare);
    modifiedInput.addEventListener('input', debouncedCompare);

    compare();
  }

  /* ========================================================================
     Tool 12 — Markdown Preview
     ======================================================================== */

  function renderMarkdownPreview(root) {
    root.innerHTML = [
      '<div class="tool-layout">',
      '  <section class="tool-panel" aria-labelledby="md_input_label">',
      '    <div class="tool-panel__header">',
      '      <h2 class="tool-panel__title" id="md_input_label">Markdown</h2>',
      '      <div class="tool-actions">',
      '        <button class="btn btn-ghost btn-sm" type="button" id="md_clear">Clear</button>',
      '      </div>',
      '    </div>',
      '    <div class="tool-panel__body">',
      '      <label class="sr-only" for="md_input">Markdown input</label>',
      '      <textarea id="md_input" class="tool-textarea" spellcheck="false" autocapitalize="off" autocomplete="off" placeholder="# Hello World&#10;&#10;This is **bold** and *italic* text.&#10;&#10;- List item 1&#10;- List item 2&#10;&#10;[Link](https://example.com)&#10;&#10;```js&#10;console.log(\'hi\');&#10;```"></textarea>',
      '    </div>',
      '  </section>',
      '  <section class="tool-panel" aria-labelledby="md_preview_label">',
      '    <div class="tool-panel__header">',
      '      <h2 class="tool-panel__title" id="md_preview_label">Preview</h2>',
      '      <div class="tool-actions">',
      '        <button class="btn btn-secondary btn-sm" type="button" id="md_tab_preview">Preview</button>',
      '        <button class="btn btn-secondary btn-sm" type="button" id="md_tab_html">HTML</button>',
      '        <button class="btn btn-ghost btn-sm" type="button" id="md_copy_html">Copy HTML</button>',
      '      </div>',
      '    </div>',
      '    <div class="tool-panel__body">',
      '      <div id="md_preview" class="prose" style="min-height: 300px; overflow: auto;"></div>',
      '      <pre id="md_html" style="display: none; min-height: 300px; overflow: auto; font-family: var(--font-mono); font-size: 0.8125rem; margin: 0; white-space: pre-wrap; word-break: break-word; color: var(--color-text);"></pre>',
      '    </div>',
      '  </section>',
      '</div>'
    ].join('\n');

    var inputEl = qs('#md_input', root);
    var previewEl = qs('#md_preview', root);
    var htmlEl = qs('#md_html', root);
    var tabPreviewBtn = qs('#md_tab_preview', root);
    var tabHtmlBtn = qs('#md_tab_html', root);
    var copyHtmlBtn = qs('#md_copy_html', root);
    var clearBtn = qs('#md_clear', root);

    var currentHtml = '';
    var currentMode = 'preview';

    function setTab(mode) {
      currentMode = mode;
      if (mode === 'preview') {
        previewEl.style.display = 'block';
        htmlEl.style.display = 'none';
        tabPreviewBtn.className = 'btn btn-primary btn-sm';
        tabHtmlBtn.className = 'btn btn-secondary btn-sm';
      } else {
        previewEl.style.display = 'none';
        htmlEl.style.display = 'block';
        tabPreviewBtn.className = 'btn btn-secondary btn-sm';
        tabHtmlBtn.className = 'btn btn-primary btn-sm';
      }
    }

    function render() {
      var markdown = inputEl.value;
      if (!markdown.trim()) {
        previewEl.innerHTML = '<p style="color: var(--color-text-tertiary);">Start typing markdown above to see the preview.</p>';
        htmlEl.textContent = '';
        currentHtml = '';
        return;
      }

      var html = parseMarkdown(markdown);
      currentHtml = html;
      previewEl.innerHTML = html;
      htmlEl.textContent = html;
    }

    tabPreviewBtn.addEventListener('click', function () { setTab('preview'); });
    tabHtmlBtn.addEventListener('click', function () { setTab('html'); });

    copyHtmlBtn.addEventListener('click', function () {
      if (!currentHtml) return;
      copyToClipboard(currentHtml).then(function (ok) {
        if (ok) flashCopyButton(copyHtmlBtn, 'Copy HTML');
      });
    });

    clearBtn.addEventListener('click', function () {
      inputEl.value = '';
      render();
      inputEl.focus();
    });

    var debouncedRender = debounce(render, 200);
    inputEl.addEventListener('input', debouncedRender);

    setTab('preview');
    render();
  }

  /* ========================================================================
     Tool 13 — Word Counter
     ======================================================================== */

  function renderWordCounter(root) {
    root.innerHTML = [
      '<section class="tool-panel" aria-labelledby="wc_input_label">',
      '  <div class="tool-panel__header">',
      '    <h2 class="tool-panel__title" id="wc_input_label">Text</h2>',
      '    <div class="tool-actions">',
      '      <button class="btn btn-ghost btn-sm" type="button" id="wc_clear">Clear</button>',
      '    </div>',
      '  </div>',
      '  <div class="tool-panel__body">',
      '    <label class="sr-only" for="wc_input">Text to analyze</label>',
      '    <textarea id="wc_input" class="tool-textarea" spellcheck="false" placeholder="Start typing or paste your text here…" style="min-height: 240px;"></textarea>',
      '  </div>',
      '</section>',
      '<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 12px; margin-top: 24px;">',
      '  <div style="padding: 16px; border: 1px solid var(--color-border); border-radius: var(--radius-md); background: var(--color-surface);">',
      '    <div style="font-size: 0.75rem; color: var(--color-text-tertiary); text-transform: uppercase; letter-spacing: 0.08em;">Words</div>',
      '    <div id="wc_words" style="font-size: 1.75rem; font-weight: 700; margin-top: 4px;">0</div>',
      '  </div>',
      '  <div style="padding: 16px; border: 1px solid var(--color-border); border-radius: var(--radius-md); background: var(--color-surface);">',
      '    <div style="font-size: 0.75rem; color: var(--color-text-tertiary); text-transform: uppercase; letter-spacing: 0.08em;">Characters</div>',
      '    <div id="wc_chars" style="font-size: 1.75rem; font-weight: 700; margin-top: 4px;">0</div>',
      '  </div>',
      '  <div style="padding: 16px; border: 1px solid var(--color-border); border-radius: var(--radius-md); background: var(--color-surface);">',
      '    <div style="font-size: 0.75rem; color: var(--color-text-tertiary); text-transform: uppercase; letter-spacing: 0.08em;">No spaces</div>',
      '    <div id="wc_chars_no_spaces" style="font-size: 1.75rem; font-weight: 700; margin-top: 4px;">0</div>',
      '  </div>',
      '  <div style="padding: 16px; border: 1px solid var(--color-border); border-radius: var(--radius-md); background: var(--color-surface);">',
      '    <div style="font-size: 0.75rem; color: var(--color-text-tertiary); text-transform: uppercase; letter-spacing: 0.08em;">Sentences</div>',
      '    <div id="wc_sentences" style="font-size: 1.75rem; font-weight: 700; margin-top: 4px;">0</div>',
      '  </div>',
      '  <div style="padding: 16px; border: 1px solid var(--color-border); border-radius: var(--radius-md); background: var(--color-surface);">',
      '    <div style="font-size: 0.75rem; color: var(--color-text-tertiary); text-transform: uppercase; letter-spacing: 0.08em;">Paragraphs</div>',
      '    <div id="wc_paragraphs" style="font-size: 1.75rem; font-weight: 700; margin-top: 4px;">0</div>',
      '  </div>',
      '  <div style="padding: 16px; border: 1px solid var(--color-border); border-radius: var(--radius-md); background: var(--color-surface);">',
      '    <div style="font-size: 0.75rem; color: var(--color-text-tertiary); text-transform: uppercase; letter-spacing: 0.08em;">Lines</div>',
      '    <div id="wc_lines" style="font-size: 1.75rem; font-weight: 700; margin-top: 4px;">0</div>',
      '  </div>',
      '  <div style="padding: 16px; border: 1px solid var(--color-border); border-radius: var(--radius-md); background: var(--color-surface);">',
      '    <div style="font-size: 0.75rem; color: var(--color-text-tertiary); text-transform: uppercase; letter-spacing: 0.08em;">Reading time</div>',
      '    <div id="wc_reading_time" style="font-size: 1.75rem; font-weight: 700; margin-top: 4px;">0 min</div>',
      '  </div>',
      '</div>'
    ].join('\n');

    var inputEl = qs('#wc_input', root);
    var wordsEl = qs('#wc_words', root);
    var charsEl = qs('#wc_chars', root);
    var charsNoSpacesEl = qs('#wc_chars_no_spaces', root);
    var sentencesEl = qs('#wc_sentences', root);
    var paragraphsEl = qs('#wc_paragraphs', root);
    var linesEl = qs('#wc_lines', root);
    var readingTimeEl = qs('#wc_reading_time', root);
    var clearBtn = qs('#wc_clear', root);

    function countWords(text) {
      if (!text || !text.trim()) return 0;
      return text.trim().split(/\s+/).filter(function (w) { return w.length > 0; }).length;
    }

    function countSentences(text) {
      if (!text || !text.trim()) return 0;
      var matches = text.match(/[.!?]+\s|[.!?]+$/g);
      if (!matches) {
        // If there's text with no punctuation, treat it as one sentence
        return text.trim() ? 1 : 0;
      }
      return matches.length;
    }

    function countParagraphs(text) {
      if (!text || !text.trim()) return 0;
      return text.split(/\n\s*\n+/).filter(function (p) { return p.trim().length > 0; }).length;
    }

    function countLines(text) {
      if (!text) return 0;
      return text.split('\n').length;
    }

    function update() {
      var text = inputEl.value;

      var words = countWords(text);
      var chars = text.length;
      var charsNoSpaces = text.replace(/\s/g, '').length;
      var sentences = countSentences(text);
      var paragraphs = countParagraphs(text);
      var lines = countLines(text);

      var readingMinutes = words === 0 ? 0 : Math.ceil(words / 200);
      var readingLabel;
      if (words === 0) {
        readingLabel = '0 min';
      } else if (readingMinutes === 1) {
        readingLabel = '1 min';
      } else {
        readingLabel = readingMinutes + ' min';
      }

      wordsEl.textContent = words.toLocaleString();
      charsEl.textContent = chars.toLocaleString();
      charsNoSpacesEl.textContent = charsNoSpaces.toLocaleString();
      sentencesEl.textContent = sentences.toLocaleString();
      paragraphsEl.textContent = paragraphs.toLocaleString();
      linesEl.textContent = lines.toLocaleString();
      readingTimeEl.textContent = readingLabel;
    }

    inputEl.addEventListener('input', update);

    clearBtn.addEventListener('click', function () {
      inputEl.value = '';
      update();
      inputEl.focus();
    });

    update();
  }

  /* ========================================================================
     Tool 14 — Number Base Converter
     ======================================================================== */

  function renderBaseConverter(root) {
    root.innerHTML = [
      '<div class="tool-layout">',
      '  <section class="tool-panel" aria-labelledby="base_2_label">',
      '    <div class="tool-panel__header">',
      '      <h2 class="tool-panel__title" id="base_2_label">Binary <span class="badge">base 2</span></h2>',
      '    </div>',
      '    <div class="tool-panel__body">',
      '      <label class="sr-only" for="base_2">Binary value</label>',
      '      <input type="text" id="base_2" placeholder="1010" spellcheck="false" autocomplete="off" style="width:100%; padding:12px; border:1px solid var(--color-border); border-radius:var(--radius-md); background:var(--color-surface); font-family:var(--font-mono); font-size:1rem;">',
      '    </div>',
      '  </section>',
      '  <section class="tool-panel" aria-labelledby="base_8_label">',
      '    <div class="tool-panel__header">',
      '      <h2 class="tool-panel__title" id="base_8_label">Octal <span class="badge">base 8</span></h2>',
      '    </div>',
      '    <div class="tool-panel__body">',
      '      <label class="sr-only" for="base_8">Octal value</label>',
      '      <input type="text" id="base_8" placeholder="12" spellcheck="false" autocomplete="off" style="width:100%; padding:12px; border:1px solid var(--color-border); border-radius:var(--radius-md); background:var(--color-surface); font-family:var(--font-mono); font-size:1rem;">',
      '    </div>',
      '  </section>',
      '  <section class="tool-panel" aria-labelledby="base_10_label">',
      '    <div class="tool-panel__header">',
      '      <h2 class="tool-panel__title" id="base_10_label">Decimal <span class="badge">base 10</span></h2>',
      '    </div>',
      '    <div class="tool-panel__body">',
      '      <label class="sr-only" for="base_10">Decimal value</label>',
      '      <input type="text" id="base_10" placeholder="10" spellcheck="false" autocomplete="off" style="width:100%; padding:12px; border:1px solid var(--color-border); border-radius:var(--radius-md); background:var(--color-surface); font-family:var(--font-mono); font-size:1rem;">',
      '    </div>',
      '  </section>',
      '  <section class="tool-panel" aria-labelledby="base_16_label">',
      '    <div class="tool-panel__header">',
      '      <h2 class="tool-panel__title" id="base_16_label">Hexadecimal <span class="badge">base 16</span></h2>',
      '    </div>',
      '    <div class="tool-panel__body">',
      '      <label class="sr-only" for="base_16">Hexadecimal value</label>',
      '      <input type="text" id="base_16" placeholder="A" spellcheck="false" autocomplete="off" style="width:100%; padding:12px; border:1px solid var(--color-border); border-radius:var(--radius-md); background:var(--color-surface); font-family:var(--font-mono); font-size:1rem;">',
      '    </div>',
      '  </section>',
      '</div>',
      '<div class="tool-toolbar">',
      '  <button class="btn btn-secondary" type="button" id="base_clear">Clear All</button>',
      '</div>'
    ].join('\n');

    var inputs = {
      2: qs('#base_2', root),
      8: qs('#base_8', root),
      10: qs('#base_10', root),
      16: qs('#base_16', root)
    };

    var clearBtn = qs('#base_clear', root);

    var updatingFrom = null;

    function updateAll(sourceBase) {
      var sourceValue = inputs[sourceBase].value;
      if (!sourceValue.trim()) {
        Object.keys(inputs).forEach(function (base) {
          if (parseInt(base, 10) !== sourceBase) {
            inputs[base].value = '';
          }
        });
        return;
      }

      var valid = convertBase(sourceValue, sourceBase, sourceBase);
      if (valid === null) {
        inputs[sourceBase].style.borderColor = 'var(--color-danger)';
        Object.keys(inputs).forEach(function (base) {
          if (parseInt(base, 10) !== sourceBase) {
            inputs[base].value = '';
          }
        });
        return;
      }

      inputs[sourceBase].style.borderColor = '';

      Object.keys(inputs).forEach(function (base) {
        var baseNum = parseInt(base, 10);
        if (baseNum === sourceBase) return;
        var converted = convertBase(sourceValue, sourceBase, baseNum);
        inputs[base].value = converted === null ? '' : converted;
      });
    }

    Object.keys(inputs).forEach(function (base) {
      var baseNum = parseInt(base, 10);
      inputs[base].addEventListener('input', function () {
        updatingFrom = baseNum;
        updateAll(baseNum);
        updatingFrom = null;
      });
    });

    clearBtn.addEventListener('click', function () {
      Object.keys(inputs).forEach(function (base) {
        inputs[base].value = '';
        inputs[base].style.borderColor = '';
      });
      inputs[2].focus();
    });

    // Pre-fill with example
    inputs[10].value = '10';
    updateAll(10);
  }

    /* ========================================================================
     Tool 15 — IPv4 Subnet & CIDR Calculator
     ======================================================================== */

  function renderSubnetCalculator(root) {
    root.innerHTML = [
      '<div class="tool-panel" style="margin-bottom: 24px;">',
      '  <div class="tool-panel__header">',
      '    <h2 class="tool-panel__title">Subnet Input</h2>',
      '  </div>',
      '  <div class="tool-panel__body">',
      '    <div class="cluster" style="gap: 12px; align-items: flex-end;">',
      '      <div style="flex: 1; min-width: 200px;">',
      '        <label for="sn_ip" style="display: block; font-size: 0.8125rem; color: var(--color-text-secondary); margin-bottom: 6px;">IPv4 address</label>',
      '        <input type="text" id="sn_ip" value="192.168.1.100" spellcheck="false" autocomplete="off" style="width:100%; padding:10px 12px; border:1px solid var(--color-border); border-radius:var(--radius-md); background:var(--color-surface); font-family:var(--font-mono);">',
      '      </div>',
      '      <div style="width: 150px;">',
      '        <label for="sn_prefix" style="display: block; font-size: 0.8125rem; color: var(--color-text-secondary); margin-bottom: 6px;">CIDR prefix</label>',
      '        <div style="display: flex; align-items: center; gap: 4px;">',
      '          <span style="font-family:var(--font-mono); color: var(--color-text-tertiary); font-size: 1.125rem;">/</span>',
      '          <input type="number" id="sn_prefix" value="24" min="0" max="32" style="flex: 1; padding:10px 12px; border:1px solid var(--color-border); border-radius:var(--radius-md); background:var(--color-surface); font-family:var(--font-mono);">',
      '        </div>',
      '      </div>',
      '    </div>',
      '    <div id="sn_error" style="margin-top: 12px; color: var(--color-danger); font-size: 0.8125rem; min-height: 1.25em;"></div>',
      '  </div>',
      '</div>',
      '<section class="tool-panel" aria-labelledby="sn_result_label">',
      '  <div class="tool-panel__header">',
      '    <h2 class="tool-panel__title" id="sn_result_label">Result</h2>',
      '    <div class="tool-actions">',
      '      <button class="btn btn-ghost btn-sm" type="button" id="sn_copy">Copy</button>',
      '    </div>',
      '  </div>',
      '  <div class="tool-panel__body">',
      '    <div id="sn_output" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 12px;" aria-live="polite" role="status"></div>',
      '  </div>',
      '</section>'
    ].join('\n');

    var ipInput = qs('#sn_ip', root);
    var prefixInput = qs('#sn_prefix', root);
    var errorEl = qs('#sn_error', root);
    var outputEl = qs('#sn_output', root);
    var copyBtn = qs('#sn_copy', root);

    var currentResult = null;

    function parseIpv4(str) {
      var parts = String(str).trim().split('.');
      if (parts.length !== 4) return null;
      var nums = [];
      for (var i = 0; i < 4; i++) {
        if (!/^\d{1,3}$/.test(parts[i])) return null;
        var n = parseInt(parts[i], 10);
        if (n < 0 || n > 255) return null;
        nums.push(n);
      }
      return ((nums[0] << 24) | (nums[1] << 16) | (nums[2] << 8) | nums[3]) >>> 0;
    }

    function intToIp(n) {
      n = n >>> 0;
      return [(n >>> 24) & 0xFF, (n >>> 16) & 0xFF, (n >>> 8) & 0xFF, n & 0xFF].join('.');
    }

    function prefixToMask(prefix) {
      if (prefix === 0) return 0;
      return ((0xFFFFFFFF << (32 - prefix)) >>> 0);
    }

    function compute() {
      var ipStr = ipInput.value.trim();
      var prefixStr = prefixInput.value.trim();

      var slashIdx = ipStr.indexOf('/');
      if (slashIdx !== -1 && slashIdx < ipStr.length - 1) {
        var inlinePrefix = ipStr.slice(slashIdx + 1).trim();
        if (/^\d+$/.test(inlinePrefix)) {
          ipStr = ipStr.slice(0, slashIdx).trim();
          prefixStr = inlinePrefix;
          prefixInput.value = inlinePrefix;
        }
      }

      if (!ipStr) {
        errorEl.textContent = 'Enter an IPv4 address.';
        outputEl.innerHTML = '';
        currentResult = null;
        return;
      }

      var ip = parseIpv4(ipStr);
      if (ip === null) {
        errorEl.textContent = 'Invalid IPv4 address. Use four octets from 0 to 255, e.g. 192.168.1.100.';
        outputEl.innerHTML = '';
        currentResult = null;
        return;
      }

      var prefix = parseInt(prefixStr, 10);
      if (isNaN(prefix) || prefix < 0 || prefix > 32) {
        errorEl.textContent = 'CIDR prefix must be an integer from 0 to 32.';
        outputEl.innerHTML = '';
        currentResult = null;
        return;
      }

      errorEl.textContent = '';

      var mask = prefixToMask(prefix);
      var wildcard = (~mask) >>> 0;
      var network = (ip & mask) >>> 0;
      var broadcast = (ip | wildcard) >>> 0;

      var totalIps = Math.pow(2, 32 - prefix);
      var usable;
      var firstUsable;
      var lastUsable;

      if (prefix === 32) {
        usable = 1;
        firstUsable = network;
        lastUsable = network;
      } else if (prefix === 31) {
        usable = 2;
        firstUsable = network;
        lastUsable = broadcast;
      } else {
        usable = totalIps - 2;
        firstUsable = (network + 1) >>> 0;
        lastUsable = (broadcast - 1) >>> 0;
      }

      var rows = [
        { label: 'Network address', value: intToIp(network) + '/' + prefix },
        { label: 'Broadcast address', value: intToIp(broadcast) },
        { label: 'Subnet mask', value: intToIp(mask) },
        { label: 'Wildcard mask', value: intToIp(wildcard) },
        { label: 'First usable host', value: intToIp(firstUsable) },
        { label: 'Last usable host', value: intToIp(lastUsable) },
        { label: 'Total usable hosts', value: usable.toLocaleString('en-US') },
        { label: 'Total addresses', value: totalIps.toLocaleString('en-US') }
      ];

      outputEl.innerHTML = rows.map(function (row) {
        return '<div style="padding: 12px; border: 1px solid var(--color-border); border-radius: var(--radius-md);">' +
          '<div style="font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.06em; color: var(--color-text-tertiary); margin-bottom: 4px;">' + escapeHtml(row.label) + '</div>' +
          '<div style="font-family: var(--font-mono); font-size: 0.95rem; font-weight: 600; word-break: break-all;">' + escapeHtml(row.value) + '</div>' +
          '</div>';
      }).join('');

      currentResult = rows.map(function (row) {
        return row.label + ': ' + row.value;
      }).join('\n');
    }

    var debouncedCompute = debounce(compute, 150);
    ipInput.addEventListener('input', debouncedCompute);
    prefixInput.addEventListener('input', debouncedCompute);

    copyBtn.addEventListener('click', function () {
      if (!currentResult) return;
      copyToClipboard(currentResult).then(function (ok) {
        if (ok) flashCopyButton(copyBtn, 'Copy');
      });
    });

    compute();
  }

  /* ========================================================================
     Tool 16 — SQL Query Formatter & Minifier
     ======================================================================== */

  function renderSqlFormatter(root) {
    root.innerHTML = [
      '<div class="tool-layout">',
      '  <section class="tool-panel" aria-labelledby="sql_input_label">',
      '    <div class="tool-panel__header">',
      '      <h2 class="tool-panel__title" id="sql_input_label">Input SQL</h2>',
      '      <div class="tool-actions">',
      '        <button class="btn btn-ghost btn-sm" type="button" id="sql_clear">Clear</button>',
      '      </div>',
      '    </div>',
      '    <div class="tool-panel__body">',
      '      <label class="sr-only" for="sql_input">SQL input</label>',
      '      <textarea id="sql_input" class="tool-textarea" spellcheck="false" autocapitalize="off" autocomplete="off" placeholder="select id, name, email from users where active = 1 and created_at &gt; \'2024-01-01\' order by name" style="min-height: 220px;"></textarea>',
      '    </div>',
      '  </section>',
      '  <section class="tool-panel" aria-labelledby="sql_output_label">',
      '    <div class="tool-panel__header">',
      '      <h2 class="tool-panel__title" id="sql_output_label">Output</h2>',
      '      <div class="tool-actions">',
      '        <button class="btn btn-ghost btn-sm" type="button" id="sql_copy">Copy</button>',
      '      </div>',
      '    </div>',
      '    <div class="tool-panel__body">',
      '      <div class="tool-output" id="sql_output" aria-live="polite" role="status" style="min-height: 220px; white-space: pre; overflow-x: auto;"></div>',
      '    </div>',
      '  </section>',
      '</div>',
      '<div class="tool-toolbar">',
      '  <button class="btn btn-primary" type="button" id="sql_format">Format</button>',
      '  <button class="btn btn-secondary" type="button" id="sql_minify">Minify</button>',
      '</div>'
    ].join('\n');

    var inputEl = qs('#sql_input', root);
    var outputEl = qs('#sql_output', root);
    var formatBtn = qs('#sql_format', root);
    var minifyBtn = qs('#sql_minify', root);
    var copyBtn = qs('#sql_copy', root);
    var clearBtn = qs('#sql_clear', root);

    var KEYWORDS = [
      'SELECT', 'FROM', 'WHERE', 'INNER JOIN', 'LEFT JOIN', 'RIGHT JOIN',
      'LEFT OUTER JOIN', 'RIGHT OUTER JOIN', 'FULL OUTER JOIN', 'CROSS JOIN',
      'JOIN', 'GROUP BY', 'ORDER BY', 'HAVING', 'LIMIT', 'OFFSET',
      'UNION ALL', 'UNION', 'INSERT INTO', 'VALUES', 'UPDATE', 'SET',
      'DELETE FROM', 'CREATE TABLE', 'ALTER TABLE', 'DROP TABLE',
      'PRIMARY KEY', 'FOREIGN KEY', 'REFERENCES', 'INDEX', 'AS',
      'AND', 'OR', 'ON', 'IN', 'NOT', 'NULL', 'IS', 'LIKE', 'BETWEEN',
      'CASE', 'WHEN', 'THEN', 'ELSE', 'END', 'ASC', 'DESC', 'DISTINCT',
      'COUNT', 'SUM', 'AVG', 'MIN', 'MAX', 'BY'
    ];
    var SORTED_KEYWORDS = KEYWORDS.slice().sort(function (a, b) { return b.length - a.length; });
    var NEWLINE_KEYWORDS = [
      'SELECT', 'FROM', 'WHERE', 'INNER JOIN', 'LEFT JOIN', 'RIGHT JOIN',
      'LEFT OUTER JOIN', 'RIGHT OUTER JOIN', 'FULL OUTER JOIN', 'CROSS JOIN',
      'JOIN', 'GROUP BY', 'ORDER BY', 'HAVING', 'LIMIT', 'OFFSET',
      'UNION ALL', 'UNION', 'INSERT INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE FROM'
    ];

    function formatSql(raw) {
      var s = String(raw);

      var strings = [];
      s = s.replace(/'[^']*'/g, function (match) {
        var idx = strings.length;
        strings.push(match);
        return '\u0000STR' + idx + '\u0000';
      });

      s = s.replace(/\s+/g, ' ').trim();
      if (!s) return '';

      SORTED_KEYWORDS.forEach(function (kw) {
        var re = new RegExp('\\b' + kw.replace(/\s+/g, '\\s+') + '\\b', 'gi');
        s = s.replace(re, kw);
      });

      NEWLINE_KEYWORDS.forEach(function (kw) {
        var re = new RegExp('\\s+(' + kw.replace(/\s+/g, '\\s+') + ')\\b', 'g');
        s = s.replace(re, '\n$1');
      });

      s = s.replace(/^\n+/, '');
      s = s.replace(/\n+/g, '\n');

      var lines = s.split('\n');
      var result = [];
      for (var i = 0; i < lines.length; i++) {
        var line = lines[i].trim();
        if (!line) continue;
        var isMajor = NEWLINE_KEYWORDS.some(function (kw) {
          var re = new RegExp('^' + kw.replace(/\s+/g, '\\s+') + '\\b');
          return re.test(line);
        });
        result.push(isMajor ? line : '  ' + line);
      }
      s = result.join('\n');

      s = s.replace(/\u0000STR(\d+)\u0000/g, function (match, idx) {
        return strings[parseInt(idx, 10)];
      });

      return s;
    }

    function minifySql(raw) {
      var strings = [];
      var work = String(raw).replace(/'[^']*'/g, function (match) {
        var idx = strings.length;
        strings.push(match);
        return '\u0000STR' + idx + '\u0000';
      });

      work = work
        .replace(/--[^\n]*/g, ' ')
        .replace(/\/\*[\s\S]*?\*\//g, ' ')
        .replace(/\s+/g, ' ')
        .replace(/\s*([,;()=<>!])\s*/g, '$1')
        .trim();

      work = work.replace(/\u0000STR(\d+)\u0000/g, function (match, idx) {
        return strings[parseInt(idx, 10)];
      });

      return work;
    }

    function showResult(text) {
      outputEl.textContent = text || '(empty)';
    }

    formatBtn.addEventListener('click', function () {
      showResult(formatSql(inputEl.value));
    });

    minifyBtn.addEventListener('click', function () {
      showResult(minifySql(inputEl.value));
    });

    copyBtn.addEventListener('click', function () {
      var text = outputEl.textContent;
      if (!text || text === '(empty)') return;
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
     Tool 17 — CSV ↔ JSON Converter
     ======================================================================== */

  function renderCsvToJson(root) {
    root.innerHTML = [
      '<div class="tool-toolbar">',
      '  <button class="btn btn-primary" type="button" id="cj_mode_csv">CSV → JSON</button>',
      '  <button class="btn btn-secondary" type="button" id="cj_mode_json">JSON → CSV</button>',
      '</div>',
      '<div class="tool-panel" style="margin-bottom: 24px;">',
      '  <div class="tool-panel__header">',
      '    <h2 class="tool-panel__title">Options</h2>',
      '  </div>',
      '  <div class="tool-panel__body">',
      '    <div class="cluster">',
      '      <label for="cj_delimiter">Delimiter:</label>',
      '      <select id="cj_delimiter" aria-label="Delimiter">',
      '        <option value="," selected>Comma (,)</option>',
      '        <option value=";">Semicolon (;)</option>',
      '        <option value="\t">Tab</option>',
      '      </select>',
      '      <label><input type="checkbox" id="cj_header" checked> First row is a header</label>',
      '    </div>',
      '  </div>',
      '</div>',
      '<div class="tool-layout">',
      '  <section class="tool-panel" aria-labelledby="cj_input_label">',
      '    <div class="tool-panel__header">',
      '      <h2 class="tool-panel__title" id="cj_input_label">Input</h2>',
      '      <div class="tool-actions">',
      '        <button class="btn btn-ghost btn-sm" type="button" id="cj_clear">Clear</button>',
      '      </div>',
      '    </div>',
      '    <div class="tool-panel__body">',
      '      <label class="sr-only" for="cj_input">Input</label>',
      '      <textarea id="cj_input" class="tool-textarea" spellcheck="false" autocapitalize="off" autocomplete="off" placeholder="name,age&#10;Alice,30&#10;Bob,25" style="min-height: 220px;"></textarea>',
      '    </div>',
      '  </section>',
      '  <section class="tool-panel" aria-labelledby="cj_output_label">',
      '    <div class="tool-panel__header">',
      '      <h2 class="tool-panel__title" id="cj_output_label">Output</h2>',
      '      <div class="tool-actions">',
      '        <button class="btn btn-ghost btn-sm" type="button" id="cj_copy">Copy</button>',
      '      </div>',
      '    </div>',
      '    <div class="tool-panel__body">',
      '      <div class="tool-output" id="cj_output" aria-live="polite" role="status" style="min-height: 220px; white-space: pre; overflow-x: auto;"></div>',
      '    </div>',
      '  </section>',
      '</div>',
      '<div class="tool-toolbar">',
      '  <button class="btn btn-primary" type="button" id="cj_convert">Convert</button>',
      '</div>'
    ].join('\n');

    var inputEl = qs('#cj_input', root);
    var outputEl = qs('#cj_output', root);
    var delimiterSelect = qs('#cj_delimiter', root);
    var headerCheckbox = qs('#cj_header', root);
    var csvModeBtn = qs('#cj_mode_csv', root);
    var jsonModeBtn = qs('#cj_mode_json', root);
    var convertBtn = qs('#cj_convert', root);
    var copyBtn = qs('#cj_copy', root);
    var clearBtn = qs('#cj_clear', root);

    var mode = 'csv';

    function setMode(next) {
      mode = next;
      if (mode === 'csv') {
        csvModeBtn.className = 'btn btn-primary';
        jsonModeBtn.className = 'btn btn-secondary';
        inputEl.placeholder = 'name,age\nAlice,30\nBob,25';
        convertBtn.textContent = 'CSV → JSON';
      } else {
        csvModeBtn.className = 'btn btn-secondary';
        jsonModeBtn.className = 'btn btn-primary';
        inputEl.placeholder = '[{"name":"Alice","age":30},{"name":"Bob","age":25}]';
        convertBtn.textContent = 'JSON → CSV';
      }
    }

    function csvToJson(csv, delimiter, hasHeader) {
      var lines = String(csv).split(/\r?\n/).filter(function (l) { return l.trim() !== ''; });
      if (!lines.length) return [];

      function parseLine(line) {
        var result = [];
        var current = '';
        var inQuotes = false;
        for (var i = 0; i < line.length; i++) {
          var c = line[i];
          if (inQuotes) {
            if (c === '"' && line[i + 1] === '"') {
              current += '"';
              i++;
            } else if (c === '"') {
              inQuotes = false;
            } else {
              current += c;
            }
          } else {
            if (c === '"') inQuotes = true;
            else if (c === delimiter) {
              result.push(current);
              current = '';
            } else {
              current += c;
            }
          }
        }
        result.push(current);
        return result;
      }

      var rows = lines.map(parseLine);

      if (!hasHeader) return rows;

      var header = rows[0];
      var dataRows = rows.slice(1);
      return dataRows.map(function (row) {
        var obj = {};
        header.forEach(function (h, i) {
          obj[h] = row[i] !== undefined ? row[i] : '';
        });
        return obj;
      });
    }

    function jsonToCsv(json, delimiter) {
      if (!Array.isArray(json) || !json.length) return '';

      var keys = Object.keys(json[0]);
      var lines = [];

      function escapeCell(v) {
        var s = v === null || v === undefined ? '' : String(v);
        var needsQuote =
          s.indexOf(delimiter) !== -1 ||
          s.indexOf('"') !== -1 ||
          s.indexOf('\n') !== -1 ||
          s.indexOf('\r') !== -1;
        if (needsQuote) {
          return '"' + s.replace(/"/g, '""') + '"';
        }
        return s;
      }

      lines.push(keys.map(escapeCell).join(delimiter));

      json.forEach(function (row) {
        lines.push(keys.map(function (k) { return escapeCell(row[k]); }).join(delimiter));
      });

      return lines.join('\n');
    }

    function convert() {
      var raw = inputEl.value;
      if (!raw.trim()) {
        outputEl.textContent = '(empty)';
        return;
      }

      var delimiter = delimiterSelect.value;
      var hasHeader = headerCheckbox.checked;

      if (mode === 'csv') {
        try {
          var json = csvToJson(raw, delimiter, hasHeader);
          outputEl.textContent = JSON.stringify(json, null, 2);
        } catch (error) {
          outputEl.textContent = 'Conversion failed: ' + error.message;
        }
      } else {
        try {
          var parsed = JSON.parse(raw);
          var csv = jsonToCsv(parsed, delimiter);
          outputEl.textContent = csv || '(empty)';
        } catch (error) {
          outputEl.textContent = 'Invalid JSON: ' + error.message;
        }
      }
    }

    csvModeBtn.addEventListener('click', function () { setMode('csv'); });
    jsonModeBtn.addEventListener('click', function () { setMode('json'); });
    convertBtn.addEventListener('click', convert);

    copyBtn.addEventListener('click', function () {
      var text = outputEl.textContent;
      if (!text || text === '(empty)') return;
      copyToClipboard(text).then(function (ok) {
        if (ok) flashCopyButton(copyBtn, 'Copy');
      });
    });

    clearBtn.addEventListener('click', function () {
      inputEl.value = '';
      outputEl.textContent = '';
      inputEl.focus();
    });

    setMode('csv');
  }

  /* ========================================================================
     Tool 18 — CSS & JavaScript Minifier
     ======================================================================== */

  function renderCodeMinifier(root) {
    root.innerHTML = [
      '<div class="tool-toolbar">',
      '  <button class="btn btn-primary" type="button" id="cm_mode_css">CSS</button>',
      '  <button class="btn btn-secondary" type="button" id="cm_mode_js">JavaScript</button>',
      '</div>',
      '<div class="tool-layout">',
      '  <section class="tool-panel" aria-labelledby="cm_input_label">',
      '    <div class="tool-panel__header">',
      '      <h2 class="tool-panel__title" id="cm_input_label">Input</h2>',
      '      <div class="tool-actions">',
      '        <button class="btn btn-ghost btn-sm" type="button" id="cm_clear">Clear</button>',
      '      </div>',
      '    </div>',
      '    <div class="tool-panel__body">',
      '      <label class="sr-only" for="cm_input">Source code</label>',
      '      <textarea id="cm_input" class="tool-textarea" spellcheck="false" autocapitalize="off" autocomplete="off" placeholder="Paste CSS or JavaScript here…" style="min-height: 240px;"></textarea>',
      '    </div>',
      '  </section>',
      '  <section class="tool-panel" aria-labelledby="cm_output_label">',
      '    <div class="tool-panel__header">',
      '      <h2 class="tool-panel__title" id="cm_output_label">Minified</h2>',
      '      <div class="tool-actions">',
      '        <button class="btn btn-ghost btn-sm" type="button" id="cm_copy">Copy</button>',
      '      </div>',
      '    </div>',
      '    <div class="tool-panel__body">',
      '      <div class="tool-output" id="cm_output" aria-live="polite" role="status" style="min-height: 240px; white-space: pre; overflow-x: auto;"></div>',
      '    </div>',
      '  </section>',
      '</div>',
      '<div class="tool-toolbar">',
      '  <button class="btn btn-primary" type="button" id="cm_minify">Minify</button>',
      '  <div class="cluster" style="margin-left: auto; gap: 8px;">',
      '    <span class="badge" id="cm_original">0 B</span>',
      '    <span class="badge" id="cm_minified">0 B</span>',
      '    <span class="badge" id="cm_saved">0%</span>',
      '  </div>',
      '</div>'
    ].join('\n');

    var inputEl = qs('#cm_input', root);
    var outputEl = qs('#cm_output', root);
    var cssModeBtn = qs('#cm_mode_css', root);
    var jsModeBtn = qs('#cm_mode_js', root);
    var minifyBtn = qs('#cm_minify', root);
    var copyBtn = qs('#cm_copy', root);
    var clearBtn = qs('#cm_clear', root);
    var originalEl = qs('#cm_original', root);
    var minifiedEl = qs('#cm_minified', root);
    var savedEl = qs('#cm_saved', root);

    var mode = 'css';

    function setMode(next) {
      mode = next;
      if (mode === 'css') {
        cssModeBtn.className = 'btn btn-primary';
        jsModeBtn.className = 'btn btn-secondary';
        inputEl.placeholder = '.button {\n  color: #fff;\n  background: #4f46e5;\n}\n\n/* Hover */\n.button:hover {\n  background: #4338ca;\n}';
      } else {
        cssModeBtn.className = 'btn btn-secondary';
        jsModeBtn.className = 'btn btn-primary';
        inputEl.placeholder = '// Greet a user\nfunction greet(name) {\n  console.log("Hello, " + name);\n}\n\ngreet("world");';
      }
    }

    function byteSize(text) {
      try {
        return new Blob([text]).size;
      } catch (error) {
        return String(text).length;
      }
    }

    function formatBytes(n) {
      if (n < 1024) return n + ' B';
      if (n < 1024 * 1024) return (n / 1024).toFixed(2) + ' KB';
      return (n / (1024 * 1024)).toFixed(2) + ' MB';
    }

    function minifyCss(raw) {
      var strings = [];
      var work = String(raw).replace(/"([^"\\]|\\.)*"|'([^'\\]|\\.)*'/g, function (match) {
        var idx = strings.length;
        strings.push(match);
        return '\u0000STR' + idx + '\u0000';
      });

      work = work
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\s+/g, ' ')
        .replace(/\s*([{};:,>+~])\s*/g, '$1')
        .replace(/;}/g, '}')
        .trim();

      work = work.replace(/\u0000STR(\d+)\u0000/g, function (match, idx) {
        return strings[parseInt(idx, 10)];
      });

      return work;
    }

    function minifyJs(raw) {
      var out = '';
      var i = 0;
      var len = raw.length;

      while (i < len) {
        var c = raw[i];
        var next = raw[i + 1];

        if (c === '/' && next === '/') {
          while (i < len && raw[i] !== '\n') i++;
          continue;
        }

        if (c === '/' && next === '*') {
          i += 2;
          while (i < len - 1 && !(raw[i] === '*' && raw[i + 1] === '/')) i++;
          i += 2;
          continue;
        }

        if (c === '"' || c === "'" || c === '`') {
          var quote = c;
          out += c;
          i++;
          while (i < len) {
            var ch = raw[i];
            out += ch;
            if (ch === '\\') {
              i++;
              if (i < len) { out += raw[i]; i++; }
              continue;
            }
            if (ch === quote) {
              i++;
              break;
            }
            i++;
          }
          continue;
        }

        out += c;
        i++;
      }

      out = out.replace(/[ \t]+/g, ' ');
      out = out.replace(/ ?\n ?/g, '\n');
      out = out.replace(/\n{2,}/g, '\n');
      out = out.trim();

      return out;
    }

    function minify() {
      var raw = inputEl.value;
      if (!raw.trim()) {
        outputEl.textContent = '(empty)';
        originalEl.textContent = '0 B';
        minifiedEl.textContent = '0 B';
        savedEl.textContent = '0%';
        return;
      }

      var result = mode === 'css' ? minifyCss(raw) : minifyJs(raw);
      outputEl.textContent = result;

      var origSize = byteSize(raw);
      var minSize = byteSize(result);
      var saved = origSize ? Math.round((1 - minSize / origSize) * 100) : 0;

      originalEl.textContent = formatBytes(origSize);
      minifiedEl.textContent = formatBytes(minSize);
      savedEl.textContent = saved + '%';
    }

    cssModeBtn.addEventListener('click', function () { setMode('css'); });
    jsModeBtn.addEventListener('click', function () { setMode('js'); });
    minifyBtn.addEventListener('click', minify);

    copyBtn.addEventListener('click', function () {
      var text = outputEl.textContent;
      if (!text || text === '(empty)') return;
      copyToClipboard(text).then(function (ok) {
        if (ok) flashCopyButton(copyBtn, 'Copy');
      });
    });

    clearBtn.addEventListener('click', function () {
      inputEl.value = '';
      outputEl.textContent = '';
      originalEl.textContent = '0 B';
      minifiedEl.textContent = '0 B';
      savedEl.textContent = '0%';
      inputEl.focus();
    });

    setMode('css');
  }

  /* ========================================================================
     Tool 19 — Cron Expression Parser & Explainer
     ======================================================================== */

  function renderCronExplainer(root) {
    root.innerHTML = [
      '<div class="tool-panel" style="margin-bottom: 24px;">',
      '  <div class="tool-panel__header">',
      '    <h2 class="tool-panel__title">Cron Expression</h2>',
      '  </div>',
      '  <div class="tool-panel__body">',
      '    <label class="sr-only" for="cron_input">Cron expression</label>',
      '    <input type="text" id="cron_input" value="0 9 * * 1-5" spellcheck="false" autocomplete="off" style="width:100%; padding:12px 14px; border:1px solid var(--color-border); border-radius:var(--radius-md); background:var(--color-surface); font-family:var(--font-mono); font-size:1.125rem;" placeholder="* * * * *">',
      '    <div style="display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; margin-top: 12px; font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.06em; color: var(--color-text-tertiary); text-align: center;">',
      '      <div>Minute</div><div>Hour</div><div>Day</div><div>Month</div><div>Weekday</div>',
      '    </div>',
      '    <div id="cron_error" style="margin-top: 12px; color: var(--color-danger); font-size: 0.8125rem; min-height: 1.25em;"></div>',
      '  </div>',
      '</div>',
      '<div class="tool-toolbar" style="margin-bottom: 24px;">',
      '  <span style="font-size: 0.8125rem; color: var(--color-text-secondary);">Presets:</span>',
      '  <button class="btn btn-secondary btn-sm" type="button" data-cron-preset="* * * * *">Every minute</button>',
      '  <button class="btn btn-secondary btn-sm" type="button" data-cron-preset="*/5 * * * *">Every 5 minutes</button>',
      '  <button class="btn btn-secondary btn-sm" type="button" data-cron-preset="0 * * * *">Every hour</button>',
      '  <button class="btn btn-secondary btn-sm" type="button" data-cron-preset="0 0 * * *">Daily at midnight</button>',
      '  <button class="btn btn-secondary btn-sm" type="button" data-cron-preset="0 9 * * 1-5">Weekdays at 9 AM</button>',
      '  <button class="btn btn-secondary btn-sm" type="button" data-cron-preset="0 0 1 * *">First of the month</button>',
      '</div>',
      '<section class="tool-panel" aria-labelledby="cron_result_label">',
      '  <div class="tool-panel__header">',
      '    <h2 class="tool-panel__title" id="cron_result_label">Explanation</h2>',
      '  </div>',
      '  <div class="tool-panel__body">',
      '    <div id="cron_output" aria-live="polite" role="status"></div>',
      '  </div>',
      '</section>'
    ].join('\n');

    var inputEl = qs('#cron_input', root);
    var errorEl = qs('#cron_error', root);
    var outputEl = qs('#cron_output', root);

    var FIELDS = [
      { name: 'minute', label: 'Minute', min: 0, max: 59 },
      { name: 'hour', label: 'Hour', min: 0, max: 23 },
      { name: 'day', label: 'Day of month', min: 1, max: 31 },
      { name: 'month', label: 'Month', min: 1, max: 12 },
      { name: 'weekday', label: 'Day of week', min: 0, max: 6 }
    ];

    var WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

    function validateField(value, field) {
      if (value === '*') return true;

      var parts = value.split(',');
      for (var i = 0; i < parts.length; i++) {
        var part = parts[i].trim();
        if (!part) return false;

        if (/^\*\/\d+$/.test(part)) {
          var step = parseInt(part.slice(2), 10);
          if (isNaN(step) || step < 1 || step > field.max) return false;
          continue;
        }

        if (/^\d+-\d+\/\d+$/.test(part)) {
          var rangeParts = part.split('/');
          var rangeBounds = rangeParts[0].split('-');
          var start = parseInt(rangeBounds[0], 10);
          var end = parseInt(rangeBounds[1], 10);
          var step2 = parseInt(rangeParts[1], 10);
          if (isNaN(start) || isNaN(end) || isNaN(step2)) return false;
          if (start < field.min || end > field.max || start > end || step2 < 1) return false;
          continue;
        }

        if (/^\d+-\d+$/.test(part)) {
          var bounds = part.split('-');
          var s = parseInt(bounds[0], 10);
          var e = parseInt(bounds[1], 10);
          if (isNaN(s) || isNaN(e)) return false;
          if (s < field.min || e > field.max || s > e) return false;
          continue;
        }

        if (/^\d+$/.test(part)) {
          var n = parseInt(part, 10);
          if (isNaN(n) || n < field.min || n > field.max) return false;
          continue;
        }

        return false;
      }

      return true;
    }

    function describeField(value, field) {
      if (value === '*') return 'every ' + field.name;

      if (/^\*\/\d+$/.test(value)) {
        var step = parseInt(value.slice(2), 10);
        return 'every ' + step + ' ' + field.name + (step > 1 ? 's' : '');
      }

      var parts = value.split(',').map(function (p) { return p.trim(); });

      if (field.name === 'weekday') {
        return parts.map(function (part) {
          if (/^\d+$/.test(part)) {
            var n = parseInt(part, 10);
            if (n >= 0 && n <= 6) return WEEKDAYS[n];
          }
          if (/^\d+-\d+$/.test(part)) {
            var b = part.split('-');
            var s = parseInt(b[0], 10);
            var e = parseInt(b[1], 10);
            if (s >= 0 && s <= 6 && e >= 0 && e <= 6 && s <= e) {
              return WEEKDAYS[s] + ' through ' + WEEKDAYS[e];
            }
          }
          return part;
        }).join(', ');
      }

      if (field.name === 'month') {
        return parts.map(function (part) {
          if (/^\d+$/.test(part)) {
            var n = parseInt(part, 10);
            if (n >= 1 && n <= 12) return MONTHS[n - 1];
          }
          if (/^\d+-\d+$/.test(part)) {
            var b = part.split('-');
            var s = parseInt(b[0], 10);
            var e = parseInt(b[1], 10);
            if (s >= 1 && s <= 12 && e >= 1 && e <= 12 && s <= e) {
              return MONTHS[s - 1] + ' through ' + MONTHS[e - 1];
            }
          }
          return part;
        }).join(', ');
      }

      if (parts.length === 1 && /^\d+-\d+$/.test(parts[0])) {
        var bounds = parts[0].split('-');
        return field.name + 's ' + bounds[0] + ' through ' + bounds[1];
      }

      if (parts.length === 1 && /^\d+$/.test(parts[0])) {
        return field.name + ' ' + parts[0];
      }

      return field.name + 's ' + parts.join(', ');
    }

    function buildSummary(values) {
      var minute = values[0];
      var hour = values[1];
      var day = values[2];
      var month = values[3];
      var weekday = values[4];

      if (minute === '*' && hour === '*' && day === '*' && month === '*' && weekday === '*') {
        return 'Runs every minute of every day.';
      }

      var timePart;
      if (minute === '*' && hour === '*') {
        timePart = 'Every minute';
      } else if (minute === '0' && hour === '*') {
        timePart = 'Every hour on the hour';
      } else if (/^\*\/\d+$/.test(minute) && hour === '*') {
        timePart = 'Every ' + minute.slice(2) + ' minutes';
      } else if (/^\d+$/.test(minute) && /^\d+$/.test(hour)) {
        var h = parseInt(hour, 10);
        var m = parseInt(minute, 10);
        timePart = 'At ' + (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
      } else if (/^\d+$/.test(minute) && hour === '*') {
        timePart = 'At minute ' + minute + ' past every hour';
      } else if (minute === '*' && /^\d+$/.test(hour)) {
        timePart = 'Every minute during hour ' + hour;
      } else {
        timePart = 'Minute: ' + minute + ', hour: ' + hour;
      }

      var dayPart = '';
      if (day === '*' && month === '*' && weekday === '*') {
        dayPart = '';
      } else if (day !== '*' && month === '*' && weekday === '*') {
        if (/^\d+$/.test(day)) {
          var d = parseInt(day, 10);
          var suffix = 'th';
          if (d % 10 === 1 && d % 100 !== 11) suffix = 'st';
          else if (d % 10 === 2 && d % 100 !== 12) suffix = 'nd';
          else if (d % 10 === 3 && d % 100 !== 13) suffix = 'rd';
          dayPart = ' on the ' + d + suffix + ' of every month';
        } else {
          dayPart = ' on day ' + day + ' of every month';
        }
      } else if (day === '*' && month !== '*' && weekday === '*') {
        dayPart = ' in ' + describeField(month, FIELDS[3]);
      } else if (day === '*' && month === '*' && weekday !== '*') {
        dayPart = ' on ' + describeField(weekday, FIELDS[4]);
      } else {
        dayPart = ' (day: ' + day + ', month: ' + month + ', weekday: ' + weekday + ')';
      }

      return timePart + dayPart + '.';
    }

    function parse() {
      var raw = inputEl.value.trim();

      if (!raw) {
        errorEl.textContent = 'Enter a cron expression.';
        outputEl.innerHTML = '';
        return;
      }

      var parts = raw.split(/\s+/);
      if (parts.length !== 5) {
        errorEl.textContent = 'A standard cron expression has exactly 5 fields: minute hour day month weekday.';
        outputEl.innerHTML = '';
        return;
      }

      for (var i = 0; i < 5; i++) {
        if (!validateField(parts[i], FIELDS[i])) {
          errorEl.textContent = 'Invalid ' + FIELDS[i].label.toLowerCase() + ' field: "' + parts[i] + '". Must be within ' + FIELDS[i].min + '–' + FIELDS[i].max + '.';
          outputEl.innerHTML = '';
          return;
        }
      }

      errorEl.textContent = '';

      var summary = buildSummary(parts);

      var rowsHtml = FIELDS.map(function (field, idx) {
        return '<div style="display: flex; gap: 16px; padding: 10px 0; border-bottom: 1px solid var(--color-border); align-items: baseline;">' +
          '<div style="min-width: 130px; font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.06em; color: var(--color-text-tertiary);">' + escapeHtml(field.label) + '</div>' +
          '<div style="font-family: var(--font-mono); font-weight: 600; min-width: 80px;">' + escapeHtml(parts[idx]) + '</div>' +
          '<div style="color: var(--color-text-secondary);">' + escapeHtml(describeField(parts[idx], field)) + '</div>' +
          '</div>';
      }).join('');

      outputEl.innerHTML =
        '<div style="padding: 14px; background: var(--color-accent-soft); border-radius: var(--radius-md); color: var(--color-accent); font-weight: 600; margin-bottom: 16px; line-height: 1.5;">' +
        escapeHtml(summary) +
        '</div>' +
        '<div>' + rowsHtml + '</div>';
    }

    var debouncedParse = debounce(parse, 150);
    inputEl.addEventListener('input', debouncedParse);

    qsa('[data-cron-preset]', root).forEach(function (btn) {
      btn.addEventListener('click', function () {
        inputEl.value = btn.getAttribute('data-cron-preset');
        parse();
      });
    });

    parse();
  }

  /* ========================================================================
     Tool 20 — Lorem Ipsum Generator
     ======================================================================== */

  function renderLoremGenerator(root) {
    root.innerHTML = [
      '<div class="tool-toolbar">',
      '  <label for="lorem_count">Count:</label>',
      '  <input type="number" id="lorem_count" value="3" min="1" max="20" style="width: 80px; padding: 8px 10px; border:1px solid var(--color-border); border-radius: var(--radius-md); background: var(--color-surface);" aria-label="Number of units">',
      '  <label for="lorem_unit">Unit:</label>',
      '  <select id="lorem_unit" aria-label="Unit">',
      '    <option value="paragraphs" selected>Paragraphs</option>',
      '    <option value="sentences">Sentences</option>',
      '    <option value="words">Words</option>',
      '  </select>',
      '  <label><input type="checkbox" id="lorem_start" checked> Start with "Lorem ipsum…"</label>',
      '  <button class="btn btn-primary" type="button" id="lorem_generate">Generate</button>',
      '</div>',
      '<section class="tool-panel" aria-labelledby="lorem_output_label">',
      '  <div class="tool-panel__header">',
      '    <h2 class="tool-panel__title" id="lorem_output_label">Output</h2>',
      '    <div class="tool-actions">',
      '      <button class="btn btn-ghost btn-sm" type="button" id="lorem_copy">Copy</button>',
      '    </div>',
      '  </div>',
      '  <div class="tool-panel__body">',
      '    <div class="tool-output" id="lorem_output" aria-live="polite" role="status" style="min-height: 200px; line-height: 1.7; white-space: pre-wrap;"></div>',
      '  </div>',
      '</section>'
    ].join('\n');

    var countInput = qs('#lorem_count', root);
    var unitSelect = qs('#lorem_unit', root);
    var startCheckbox = qs('#lorem_start', root);
    var generateBtn = qs('#lorem_generate', root);
    var outputEl = qs('#lorem_output', root);
    var copyBtn = qs('#lorem_copy', root);

    var WORDS = 'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum'.split(' ');

    var CLASSIC_PREFIX = ['lorem', 'ipsum', 'dolor', 'sit', 'amet'];

    function randomWord() {
      return WORDS[Math.floor(Math.random() * WORDS.length)];
    }

    function generateSentence(startWithLorem) {
      var wordCount = 6 + Math.floor(Math.random() * 10);
      var words = [];
      for (var i = 0; i < wordCount; i++) {
        if (startWithLorem && i < CLASSIC_PREFIX.length) {
          words.push(CLASSIC_PREFIX[i]);
        } else {
          words.push(randomWord());
        }
      }
      var sentence = words.join(' ');
      return sentence.charAt(0).toUpperCase() + sentence.slice(1) + '.';
    }

    function generateParagraph(startWithLorem) {
      var sentenceCount = 3 + Math.floor(Math.random() * 4);
      var sentences = [];
      for (var i = 0; i < sentenceCount; i++) {
        sentences.push(generateSentence(startWithLorem && i === 0));
      }
      return sentences.join(' ');
    }

    function generate() {
      var count = parseInt(countInput.value, 10);
      if (isNaN(count) || count < 1) count = 1;
      if (count > 20) count = 20;
      countInput.value = String(count);

      var unit = unitSelect.value;
      var startWithLorem = startCheckbox.checked;

      var result = '';

      if (unit === 'paragraphs') {
        var paragraphs = [];
        for (var i = 0; i < count; i++) {
          paragraphs.push(generateParagraph(startWithLorem && i === 0));
        }
        result = paragraphs.join('\n\n');
      } else if (unit === 'sentences') {
        var sentences = [];
        for (var j = 0; j < count; j++) {
          sentences.push(generateSentence(startWithLorem && j === 0));
        }
        result = sentences.join(' ');
      } else {
        var words = [];
        for (var k = 0; k < count; k++) {
          if (startWithLorem && k < CLASSIC_PREFIX.length) {
            words.push(CLASSIC_PREFIX[k]);
          } else {
            words.push(randomWord());
          }
        }
        result = words.join(' ');
        if (result.length > 0) {
          result = result.charAt(0).toUpperCase() + result.slice(1) + '.';
        }
      }

      outputEl.textContent = result;
    }

    generateBtn.addEventListener('click', generate);

    copyBtn.addEventListener('click', function () {
      var text = outputEl.textContent;
      if (!text) return;
      copyToClipboard(text).then(function (ok) {
        if (ok) flashCopyButton(copyBtn, 'Copy');
      });
    });

    generate();
  }



  /* ========================================================================
     SEO content — existing 8 tools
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
      '  <p>On 32-bit systems, timestamps were often stored in a signed 32-bit integer, which overflows on January 19, 2038. Modern 64-bit systems and browsers have no such limit — this tool supports any date JavaScript can represent.</p>',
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
     SEO content — 6 new tools
     ======================================================================== */

  function seoPasswordGenerator() {
    return [
      '<div class="prose">',
      '  <h2>About the Password Generator</h2>',
      '  <p>The Password Generator creates strong, random passwords using the browser\u2019s built-in <code>crypto.getRandomValues()</code> API — the same cryptographically secure random number generator (CSPRNG) used by your operating system for encryption keys. Every password is generated locally in your browser; nothing is sent to any server, logged, or stored.</p>',
      '',
      '  <h3>How to use it</h3>',
      '  <ol>',
      '    <li>Adjust the <strong>Length</strong> slider (8 to 64 characters).</li>',
      '    <li>Toggle the character sets you want: Uppercase, Lowercase, Numbers, Symbols.</li>',
      '    <li>Click <strong>Generate New Password</strong>.</li>',
      '    <li>Use <strong>Copy</strong> to copy the password to your clipboard.</li>',
      '  </ol>',
      '',
      '  <h3>What makes a password strong?</h3>',
      '  <p>Password strength comes down to <strong>entropy</strong> — the number of bits of randomness in the password. Entropy is calculated as <code>length × log₂(character_pool_size)</code>. A 16-character password using all four character classes has roughly 104 bits of entropy, far beyond what current hardware can brute-force.</p>',
      '  <p>The formula shows why length beats complexity: a 20-character password of only lowercase letters (94 bits) is stronger than an 8-character password of all four classes (52 bits). Longer is almost always better.</p>',
      '',
      '  <h3>Character pool sizes</h3>',
      '  <table>',
      '    <thead><tr><th>Character set</th><th>Pool size</th></tr></thead>',
      '    <tbody>',
      '      <tr><td>Lowercase (a-z)</td><td>26</td></tr>',
      '      <tr><td>Uppercase (A-Z)</td><td>26</td></tr>',
      '      <tr><td>Numbers (0-9)</td><td>10</td></tr>',
      '      <tr><td>Symbols (!@#$%…)</td><td>32</td></tr>',
      '      <tr><td>All four combined</td><td>94</td></tr>',
      '    </tbody>',
      '  </table>',
      '',
      '  <h3>Is my password safe?</h3>',
      '  <p>Yes. The password is generated entirely in your browser using <code>crypto.getRandomValues()</code>. No network request is made, nothing is logged, and nothing is stored. You can even disconnect from the internet and the tool will keep working.</p>',
      '',
      '  <h3>Frequently asked questions</h3>',
      '  <h4>Why use crypto.getRandomValues instead of Math.random?</h4>',
      '  <p><code>Math.random()</code> is not cryptographically secure. It is predictable and should never be used for security-sensitive randomness. <code>crypto.getRandomValues()</code> uses the operating system\u2019s CSPRNG — the same source of randomness used for TLS session keys and encryption.</p>',
      '  <h4>What if I uncheck all character sets?</h4>',
      '  <p>The generator will show an error and refuse to produce a password. At least one character set must be selected.</p>',
      '  <h4>Do you store or log my password?</h4>',
      '  <p>No. The password exists only in your browser tab. When you close or refresh the page, it\u2019s gone. There is no server, no database, and no logging.</p>',
      '  <h4>How long should my password be?</h4>',
      '  <p>Modern recommendations: at least 12 characters for standard accounts, 16+ for important accounts (email, banking), and 20+ for password manager master passwords. Length matters far more than complexity.</p>',
      '  <h4>Should I use a password manager?</h4>',
      '  <p>Yes. Every password should be unique. A password manager lets you use strong, random passwords for every account without having to remember them — you only need to remember the master password.</p>',
      '</div>'
    ].join('\n');
  }

  function seoColorConverter() {
    return [
      '<div class="prose">',
      '  <h2>About the Color Converter</h2>',
      '  <p>Colors are represented in CSS and design tools in three main formats: HEX, RGB, and HSL. This tool converts between all three with a live preview and native color picker sync — copy any format with one click.</p>',
      '',
      '  <h3>How to use it</h3>',
      '  <ol>',
      '    <li>Use the <strong>Native Color Picker</strong> to pick a color visually, or type into any of the three format inputs.</li>',
      '    <li>The preview box updates live.</li>',
      '    <li>All three format inputs stay in sync automatically.</li>',
      '    <li>Click <strong>Copy</strong> next to any format to copy that value.</li>',
      '  </ol>',
      '',
      '  <h3>HEX vs. RGB vs. HSL</h3>',
      '  <table>',
      '    <thead><tr><th>Format</th><th>Example</th><th>Best for</th></tr></thead>',
      '    <tbody>',
      '      <tr><td>HEX</td><td><code>#5E6AD2</code></td><td>Compact CSS values, design specs, sharing palettes</td></tr>',
      '      <tr><td>RGB</td><td><code>rgb(94, 106, 210)</code></td><td>Programmatic manipulation, alpha transparency (<code>rgba()</code>)</td></tr>',
      '      <tr><td>HSL</td><td><code>hsl(233, 58%, 60%)</code></td><td>Creating color harmonies, adjusting lightness/saturation independently</td></tr>',
      '    </tbody>',
      '  </table>',
      '',
      '  <h3>Understanding HSL</h3>',
      '  <p>HSL decomposes a color into three intuitive components:</p>',
      '  <ul>',
      '    <li><strong>Hue (H)</strong> — the color wheel position (0–360°). Red is 0°, green is 120°, blue is 240°.</li>',
      '    <li><strong>Saturation (S)</strong> — how vivid the color is (0–100%). 0% is grayscale, 100% is fully saturated.</li>',
      '    <li><strong>Lightness (L)</strong> — how bright the color is (0–100%). 0% is black, 50% is the pure hue, 100% is white.</li>',
      '  </ul>',
      '  <p>HSL makes building color systems easier because you can keep hue constant and vary lightness to create tints and shades — a technique that is much harder in HEX or RGB.</p>',
      '',
      '  <h3>Is my data safe?</h3>',
      '  <p>Yes. All conversion happens in your browser. Nothing is sent to any server, no history is stored.</p>',
      '',
      '  <h3>Frequently asked questions</h3>',
      '  <h4>Do you support 3-digit HEX?</h4>',
      '  <p>Yes. <code>#abc</code> is expanded to <code>#aabbcc</code> when parsed. The output always uses the 6-digit form.</p>',
      '  <h4>Do you support alpha (transparency)?</h4>',
      '  <p>Not currently. This tool works with opaque colors only. If you need transparency, add an alpha channel manually (<code>rgba(r, g, b, 0.5)</code> or <code>#rrggbbaa</code>).</p>',
      '  <h4>Why do some HSL values differ by 1?</h4>',
      '  <p>HEX and RGB work with discrete 8-bit channels, while HSL works with continuous hue/saturation/lightness. Rounding between the two can shift values by 1 in edge cases. This is expected behavior.</p>',
      '  <h4>Which format should I use in CSS?</h4>',
      '  <p>Any of them — all are valid CSS. Use HEX for short literal colors, RGB when you need alpha (rgba), and HSL when you plan to programmatically adjust the color (e.g., generate a lighter hover state).</p>',
      '</div>'
    ].join('\n');
  }

  function seoTextDiff() {
    return [
      '<div class="prose">',
      '  <h2>About the Text &amp; Code Diff Checker</h2>',
      '  <p>This tool compares two texts or code files line-by-line and highlights what was added, what was removed, and what stayed the same. It uses the <strong>Longest Common Subsequence (LCS)</strong> algorithm — the same algorithm underlying Git\u2019s <code>git diff</code>.</p>',
      '',
      '  <h3>How to use it</h3>',
      '  <ol>',
      '    <li>Paste the original text into the <strong>Original</strong> panel.</li>',
      '    <li>Paste the modified text into the <strong>Modified</strong> panel.</li>',
      '    <li>Click <strong>Compare</strong> (or just wait — comparison happens live as you type).</li>',
      '    <li>Review the diff: green lines were added, red lines were removed, uncolored lines are unchanged.</li>',
      '    <li>Use <strong>Swap</strong> to reverse the comparison direction.</li>',
      '  </ol>',
      '',
      '  <h3>Reading the diff</h3>',
      '  <ul>',
      '    <li><strong>Green (+) lines</strong> — present in the modified text but not the original.</li>',
      '    <li><strong>Red (−) lines</strong> — present in the original text but not the modified.</li>',
      '    <li><strong>Uncolored lines</strong> — identical in both texts.</li>',
      '  </ul>',
      '  <p>The summary badge at the top shows total additions and removals (e.g., <code>+3 / −2</code>).</p>',
      '',
      '  <h3>When to use a diff</h3>',
      '  <ul>',
      '    <li><strong>Code review</strong> — compare two versions of a file before merging.</li>',
      '    <li><strong>Document editing</strong> — see exactly what changed between two drafts.</li>',
      '    <li><strong>Configuration drift</strong> — compare a production config with a staging config.</li>',
      '    <li><strong>Understanding a bug</strong> — diff a working version against a broken one.</li>',
      '  </ul>',
      '',
      '  <h3>How the algorithm works</h3>',
      '  <p>The Longest Common Subsequence algorithm finds the longest sequence of lines that appears in both texts, in the same order. Lines not in this sequence are marked as added or removed depending on which side they came from. LCS produces minimal diffs — the fewest possible changes — which is why it is used by every modern version control system.</p>',
      '',
      '  <h3>Is my data safe?</h3>',
      '  <p>Yes. The comparison runs entirely in your browser. Neither text is sent anywhere, logged, or stored.</p>',
      '',
      '  <h3>Frequently asked questions</h3>',
      '  <h4>Is there a size limit?</h4>',
      '  <p>This tool caps each side at 1,000 lines to keep the LCS computation fast. That covers the vast majority of code review scenarios. For larger files, use a dedicated diff tool.</p>',
      '  <h4>Does it support word-level diffs?</h4>',
      '  <p>No — this tool compares at the line level. Word-level diffing is a separate and more complex problem.</p>',
      '  <h4>Why does my diff look different from GitHub\u2019s?</h4>',
      '  <p>GitHub uses a more sophisticated diff algorithm (Myers) that optimizes for human readability in some edge cases. The LCS approach used here produces equally valid diffs but may occasionally choose a different alignment when multiple valid minimizations exist.</p>',
      '  <h4>Can I diff binary files?</h4>',
      '  <p>No. This tool compares text only. Binary files require a different approach (hex diff, or dedicated binary diff tools).</p>',
      '</div>'
    ].join('\n');
  }

  function seoMarkdownPreview() {
    return [
      '<div class="prose">',
      '  <h2>About the Markdown Preview</h2>',
      '  <p>Markdown is a lightweight markup language that converts plain text into HTML. It is used everywhere: GitHub READMEs, documentation sites, Slack messages, and Notion pages. This tool renders Markdown to HTML in real time using a pure Vanilla JS parser — no external libraries, no server round-trips.</p>',
      '',
      '  <h3>How to use it</h3>',
      '  <ol>',
      '    <li>Type or paste Markdown into the left panel.</li>',
      '    <li>The right panel updates live with the rendered HTML preview.</li>',
      '    <li>Click <strong>HTML</strong> to view the raw HTML source.</li>',
      '    <li>Click <strong>Copy HTML</strong> to copy the rendered HTML to your clipboard.</li>',
      '  </ol>',
      '',
      '  <h3>Supported syntax</h3>',
      '  <table>',
      '    <thead><tr><th>Element</th><th>Markdown</th><th>Result</th></tr></thead>',
      '    <tbody>',
      '      <tr><td>Heading 1</td><td><code># Title</code></td><td>&lt;h1&gt;Title&lt;/h1&gt;</td></tr>',
      '      <tr><td>Heading 2</td><td><code>## Subtitle</code></td><td>&lt;h2&gt;Subtitle&lt;/h2&gt;</td></tr>',
      '      <tr><td>Bold</td><td><code>**text**</code></td><td>&lt;strong&gt;text&lt;/strong&gt;</td></tr>',
      '      <tr><td>Italic</td><td><code>*text*</code></td><td>&lt;em&gt;text&lt;/em&gt;</td></tr>',
      '      <tr><td>Inline code</td><td><code>`code`</code></td><td>&lt;code&gt;code&lt;/code&gt;</td></tr>',
      '      <tr><td>Link</td><td><code>[text](url)</code></td><td>&lt;a href="url"&gt;text&lt;/a&gt;</td></tr>',
      '      <tr><td>Image</td><td><code>![alt](url)</code></td><td>&lt;img src="url" alt="alt"&gt;</td></tr>',
      '      <tr><td>Unordered list</td><td><code>- item</code></td><td>&lt;ul&gt;&lt;li&gt;item&lt;/li&gt;&lt;/ul&gt;</td></tr>',
      '      <tr><td>Ordered list</td><td><code>1. item</code></td><td>&lt;ol&gt;&lt;li&gt;item&lt;/li&gt;&lt;/ol&gt;</td></tr>',
      '      <tr><td>Blockquote</td><td><code>&gt; quote</code></td><td>&lt;blockquote&gt;quote&lt;/blockquote&gt;</td></tr>',
      '      <tr><td>Code block</td><td>``` fence ```</td><td>&lt;pre&gt;&lt;code&gt;…&lt;/code&gt;&lt;/pre&gt;</td></tr>',
      '      <tr><td>Horizontal rule</td><td><code>---</code></td><td>&lt;hr&gt;</td></tr>',
      '    </tbody>',
      '  </table>',
      '',
      '  <h3>Why Markdown?</h3>',
      '  <p>Markdown was designed with one principle: a Markdown file should be readable as plain text, even before it is rendered. This makes it ideal for documentation, note-taking, and anything that will be edited by multiple people. Unlike HTML, Markdown source is easy to scan visually, and unlike WYSIWYG editors, Markdown is version-control friendly — every change shows up cleanly in a diff.</p>',
      '',
      '  <h3>Is my data safe?</h3>',
      '  <p>Yes. Everything happens in your browser. Nothing is uploaded or stored. The parser is pure JavaScript — no external libraries, no tracking, no network requests.</p>',
      '',
      '  <h3>Frequently asked questions</h3>',
      '  <h4>Does it support tables?</h4>',
      '  <p>Not currently. GFM (GitHub Flavored Markdown) tables are a syntax extension. If you need tables, use HTML or a dedicated Markdown library.</p>',
      '  <h4>Does it support nested lists?</h4>',
      '  <p>No — this parser handles single-level lists only. Nested list support requires a more sophisticated parser (usually stateful and recursive).</p>',
      '  <h4>Does it render raw HTML?</h4>',
      '  <p>No. HTML in your Markdown input is escaped and rendered as text, not interpreted as HTML. This is a safety feature — it prevents XSS if you copy the rendered output into a page. If you need raw HTML passthrough, use a dedicated library.</p>',
      '  <h4>Is it CommonMark-compliant?</h4>',
      '  <p>No. This is a simplified Markdown parser that handles the most common syntax. For strict CommonMark compliance (including edge cases like reference links and HTML blocks), use a full library like <code>marked</code> or <code>markdown-it</code> in your own projects.</p>',
      '</div>'
    ].join('\n');
  }

  function seoWordCounter() {
    return [
      '<div class="prose">',
      '  <h2>About the Word Counter</h2>',
      '  <p>The Word Counter analyzes any text in real time and reports word count, character count (with and without spaces), sentence count, paragraph count, line count, and estimated reading time. Everything happens locally in your browser — nothing is uploaded, logged, or stored.</p>',
      '',
      '  <h3>How to use it</h3>',
      '  <ol>',
      '    <li>Type or paste your text into the panel.</li>',
      '    <li>All statistics update live as you type.</li>',
      '    <li>Use <strong>Clear</strong> to reset the text.</li>',
      '  </ol>',
      '',
      '  <h3>How statistics are calculated</h3>',
      '  <ul>',
      '    <li><strong>Words</strong> — sequences of non-whitespace characters separated by spaces, tabs, or newlines.</li>',
      '    <li><strong>Characters</strong> — every character in the text, including spaces and punctuation.</li>',
      '    <li><strong>Characters (no spaces)</strong> — the text with all whitespace removed, then counted.</li>',
      '    <li><strong>Sentences</strong> — counted by occurrences of <code>.</code>, <code>!</code>, and <code>?</code>. If text has no terminal punctuation, it counts as one sentence.</li>',
      '    <li><strong>Paragraphs</strong> — blocks of text separated by blank lines.</li>',
      '    <li><strong>Lines</strong> — number of newline-separated lines.</li>',
      '    <li><strong>Reading time</strong> — word count divided by 200 words per minute, rounded up.</li>',
      '  </ul>',
      '',
      '  <h3>Why word count matters</h3>',
      '  <ul>',
      '    <li><strong>SEO</strong> — search engines use content length as a quality signal. Most ranking articles target 1,500–2,500 words.</li>',
      '    <li><strong>Social media</strong> — Twitter/X has a 280-character limit, LinkedIn headlines cap around 70 characters, Meta descriptions around 160 characters.</li>',
      '    <li><strong>Academic writing</strong> — essays, theses, and journal submissions have strict word limits that must be honored.</li>',
      '    <li><strong>Reading time</strong> — blog posts typically target 5–8 minutes of reading time for optimal engagement.</li>',
      '    <li><strong>Voice-over scripts</strong> — a 200-word script runs about 1 minute at normal speaking pace.</li>',
      '  </ul>',
      '',
      '  <h3>How reading time is calculated</h3>',
      '  <p>Reading time uses the widely accepted average of 200 words per minute for adult English reading. This is a conservative estimate — average reading speed for informative text is 200–250 wpm, while technical content is often slower (100–150 wpm) due to diagrams and code.</p>',
      '',
      '  <h3>Is my data safe?</h3>',
      '  <p>Yes. All counting happens in your browser. Your text is never transmitted, logged, or stored. You can even close your network connection and the tool will keep working.</p>',
      '',
      '  <h3>Frequently asked questions</h3>',
      '  <h4>Does it count emoji as characters?</h4>',
      '  <p>Yes. Each emoji is one character. Compound emoji (like family emoji with zero-width joiners) count as multiple characters depending on how they are stored — this matches the behavior of most word processors.</p>',
      '  <h4>Why do different tools give different word counts?</h4>',
      '  <p>Different word processors handle hyphenated words, numbers, and contractions differently. This tool counts any sequence of non-whitespace characters as a word — the same rule used by Microsoft Word and Google Docs.</p>',
      '  <h4>Can I count characters in a specific selection?</h4>',
      '  <p>Not currently — the counter analyzes the full text. Paste only the text you want counted into the panel.</p>',
      '  <h4>Is there a size limit?</h4>',
      '  <p>No hard limit. The tool handles text up to the memory limits of your browser tab — typically tens of megabytes.</p>',
      '</div>'
    ].join('\n');
  }

  function seoBaseConverter() {
    return [
      '<div class="prose">',
      '  <h2>About the Number Base Converter</h2>',
      '  <p>This tool converts numbers between the four number bases you will encounter most often in computer science: <strong>binary (base 2)</strong>, <strong>octal (base 8)</strong>, <strong>decimal (base 10)</strong>, and <strong>hexadecimal (base 16)</strong>. Type into any field and the other three update instantly.</p>',
      '',
      '  <h3>How to use it</h3>',
      '  <ol>',
      '    <li>Type a number into any of the four fields.</li>',
      '    <li>The other three update live.</li>',
      '    <li>Invalid characters for a base are rejected immediately.</li>',
      '    <li>Use <strong>Clear All</strong> to reset.</li>',
      '  </ol>',
      '',
      '  <h3>Common bases explained</h3>',
      '  <table>',
      '    <thead><tr><th>Base</th><th>Name</th><th>Digits used</th><th>Typical use</th></tr></thead>',
      '    <tbody>',
      '      <tr><td>2</td><td>Binary</td><td>0, 1</td><td>CPU registers, bitwise operations, network protocols</td></tr>',
      '      <tr><td>8</td><td>Octal</td><td>0–7</td><td>File permissions (Unix), legacy systems</td></tr>',
      '      <tr><td>10</td><td>Decimal</td><td>0–9</td><td>Human-readable numbers, everyday computation</td></tr>',
      '      <tr><td>16</td><td>Hexadecimal</td><td>0–9, A–F</td><td>Memory addresses, color codes, byte values</td></tr>',
      '    </tbody>',
      '  </table>',
      '',
      '  <h3>Why each base exists</h3>',
      '  <p><strong>Binary</strong> is the language of computers. Every bit is a 0 or 1, and everything in a CPU — registers, memory, instructions — is manipulated at this level.</p>',
      '  <p><strong>Octal</strong> exists because three binary bits map to exactly one octal digit. It was historically used in computing for exactly the same reason hexadecimal is used today. Its main modern use is Unix file permissions (e.g., <code>chmod 755</code>).</p>',
      '  <p><strong>Decimal</strong> is the base humans use. Whenever you see a "number" in normal life, it is decimal.</p>',
      '  <p><strong>Hexadecimal</strong> exists because four binary bits map to exactly one hex digit. This makes hex ideal for representing byte values — one byte is exactly two hex digits. It is used for memory addresses, hex colors in CSS (<code>#FF0000</code>), and binary dumps.</p>',
      '',
      '  <h3>Conversions to memorize</h3>',
      '  <ul>',
      '    <li><code>0xFF</code> = <code>255</code> = <code>0b11111111</code> = <code>0o377</code></li>',
      '    <li><code>0x10</code> = <code>16</code> = <code>0b10000</code> = <code>0o20</code></li>',
      '    <li><code>0x100</code> = <code>256</code> = <code>0b100000000</code> = <code>0o400</code></li>',
      '    <li><code>0xFFFF</code> = <code>65535</code> = <code>0b1111111111111111</code> = <code>0o177777</code></li>',
      '  </ul>',
      '',
      '  <h3>Is my data safe?</h3>',
      '  <p>Yes. All conversion happens locally in your browser. No numbers are sent anywhere, no history is stored.</p>',
      '',
      '  <h3>Frequently asked questions</h3>',
      '  <h4>Does it support decimals?</h4>',
      '  <p>No — this tool converts integer values only. For fractional parts, you would need a floating-point converter.</p>',
      '  <h4>Can it handle very large numbers?</h4>',
      '  <p>Yes. This tool uses JavaScript\u2019s <code>BigInt</code> type, which supports arbitrarily large integers. Numbers larger than 2<sup>53</sup> (which would lose precision with regular JavaScript numbers) are handled correctly.</p>',
      '  <h4>Are negative numbers supported?</h4>',
      '  <p>Yes. A leading <code>-</code> is preserved and the sign is applied to all four bases.</p>',
      '  <h4>What happens if I type an invalid digit?</h4>',
      '  <p>The field is highlighted red and the other fields are cleared. For example, typing <code>2</code> into the binary field is invalid (binary only allows 0 and 1).</p>',
      '</div>'
    ].join('\n');
  }


    function seoSubnetCalculator() {
    return [
      '<div class="prose">',
      '  <h2>About the IPv4 Subnet &amp; CIDR Calculator</h2>',
      '  <p>Subnetting is one of the fundamental skills of network engineering. This calculator takes an IPv4 address and a CIDR prefix (from <code>/0</code> to <code>/32</code>), and instantly produces every value you need to reason about the subnet — network address, broadcast address, subnet mask, wildcard mask, first and last usable host, and total host counts.</p>',
      '',
      '  <h3>How to use it</h3>',
      '  <ol>',
      '    <li>Enter an IPv4 address such as <code>192.168.1.100</code> in the first field.</li>',
      '    <li>Enter a CIDR prefix (0–32) in the second field, e.g. <code>24</code>.</li>',
      '    <li>Or paste the combined form directly, e.g. <code>192.168.1.100/24</code>, and the prefix is extracted automatically.</li>',
      '    <li>All results update live — use <strong>Copy</strong> to copy the full summary to your clipboard.</li>',
      '  </ol>',
      '',
      '  <h3>What CIDR actually means</h3>',
      '  <p>CIDR (Classless Inter-Domain Routing) notation appends a <code>/n</code> to an IPv4 address to say "the first <code>n</code> bits are the network portion, the rest are host bits". A <code>/24</code> means the first 24 bits are network — leaving 8 host bits, or 256 total addresses. A <code>/16</code> leaves 16 host bits (65,536 addresses). A <code>/32</code> has no host bits at all and represents a single host.</p>',
      '',
      '  <h3>Common prefix reference</h3>',
      '  <table>',
      '    <thead><tr><th>Prefix</th><th>Subnet mask</th><th>Usable hosts</th></tr></thead>',
      '    <tbody>',
      '      <tr><td><code>/30</code></td><td><code>255.255.255.252</code></td><td>2</td></tr>',
      '      <tr><td><code>/29</code></td><td><code>255.255.255.248</code></td><td>6</td></tr>',
      '      <tr><td><code>/28</code></td><td><code>255.255.255.240</code></td><td>14</td></tr>',
      '      <tr><td><code>/27</code></td><td><code>255.255.255.224</code></td><td>30</td></tr>',
      '      <tr><td><code>/24</code></td><td><code>255.255.255.0</code></td><td>254</td></tr>',
      '      <tr><td><code>/23</code></td><td><code>255.255.254.0</code></td><td>510</td></tr>',
      '      <tr><td><code>/22</code></td><td><code>255.255.252.0</code></td><td>1,022</td></tr>',
      '      <tr><td><code>/16</code></td><td><code>255.255.0.0</code></td><td>65,534</td></tr>',
      '      <tr><td><code>/8</code></td><td><code>255.0.0.0</code></td><td>16,777,214</td></tr>',
      '    </tbody>',
      '  </table>',
      '',
      '  <h3>Special prefixes you should know</h3>',
      '  <ul>',
      '    <li><code>/32</code> — a single host. Network and broadcast collapse into one address; there is no "range".</li>',
      '    <li><code>/31</code> — per RFC 3021, both addresses are usable (typically for point-to-point links). The calculator reports 2 usable hosts.</li>',
      '    <li><code>/0</code> — the default route. Network address is <code>0.0.0.0</code>, broadcast is <code>255.255.255.255</code>, and the usable host count equals the entire IPv4 space minus those two special addresses.</li>',
      '  </ul>',
      '',
      '  <h3>How the calculation works</h3>',
      '  <p>Every IPv4 address is a 32-bit unsigned integer. The subnet mask is computed as <code>((0xFFFFFFFF &lt;&lt; (32 − prefix)) &gt;&gt;&gt; 0)</code> — a run of leading 1-bits followed by 0-bits. From the mask:</p>',
      '  <ul>',
      '    <li><strong>Network address</strong> = <code>ip &amp; mask</code></li>',
      '    <li><strong>Broadcast address</strong> = <code>ip | (~mask)</code></li>',
      '    <li><strong>Wildcard mask</strong> = <code>~mask</code> (the bitwise complement)</li>',
      '    <li><strong>Total addresses</strong> = <code>2<sup>(32 − prefix)</sup></code></li>',
      '  </ul>',
      '',
      '  <h3>Is my data safe?</h3>',
      '  <p>Yes. The calculator runs entirely in your browser using pure JavaScript bitwise arithmetic. No IP address, no prefix, and no result is ever sent to a server.</p>',
      '',
      '  <h3>Frequently asked questions</h3>',
      '  <h4>Why does the usable host count differ from total addresses?</h4>',
      '  <p>The first address of a subnet (the network address) and the last address (the broadcast address) are reserved and cannot be assigned to a host. For <code>/24</code>, that means 256 total − 2 reserved = 254 usable. Prefixes <code>/31</code> and <code>/32</code> are special cases where reserved addresses either don\u2019t exist or are both usable.</p>',
      '  <h4>What is a wildcard mask?</h4>',
      '  <p>The wildcard mask is the bitwise inverse of the subnet mask. It is used in ACLs (access control lists) and routing protocols. A <code>/24</code> mask of <code>255.255.255.0</code> has a wildcard of <code>0.0.0.255</code>.</p>',
      '  <h4>Can this tool handle IPv6?</h4>',
      '  <p>No — this calculator is IPv4-only. IPv6 subnets work differently (with <code>/64</code> being the standard prefix) and would need a separate tool.</p>',
      '  <h4>What does the <code>/24</code> after an IP mean?</h4>',
      '  <p>It is CIDR notation: the first 24 bits of the 32-bit address are the network, the remaining 8 bits are the host. A <code>/24</code> is the same as a subnet mask of <code>255.255.255.0</code>.</p>',
      '</div>'
    ].join('\n');
  }

  function seoSqlFormatter() {
    return [
      '<div class="prose">',
      '  <h2>About the SQL Query Formatter &amp; Minifier</h2>',
      '  <p>Raw SQL pasted from a log file, an ORM trace, or a colleague\u2019s quick test is often a single unreadable line. This tool takes any SQL query and either <strong>formats</strong> it into a clean, readable structure (with keywords uppercased and major clauses on their own lines) or <strong>minifies</strong> it into the smallest single-line form for embedding in code, logs, or configuration.</p>',
      '',
      '  <h3>How to use it</h3>',
      '  <ol>',
      '    <li>Paste your SQL into the <strong>Input</strong> panel.</li>',
      '    <li>Click <strong>Format</strong> to pretty-print the query.</li>',
      '    <li>Click <strong>Minify</strong> to collapse it into a single line.</li>',
      '    <li>Use <strong>Copy</strong> on the output panel to copy the result.</li>',
      '  </ol>',
      '',
      '  <h3>What gets formatted</h3>',
      '  <p>When you click Format, the tool:</p>',
      '  <ul>',
      '    <li>Uppercases well-known SQL keywords — <code>SELECT</code>, <code>FROM</code>, <code>WHERE</code>, <code>JOIN</code>, <code>GROUP BY</code>, <code>ORDER BY</code>, <code>HAVING</code>, <code>LIMIT</code>, <code>UNION</code>, and about 50 more.</li>',
      '    <li>Places each major clause on its own line so the query has the vertical rhythm of hand-written SQL.</li>',
      '    <li>Indents continuation lines (conditions, expressions) so nested clauses are visually grouped.</li>',
      '    <li>Protects string literals so that keywords inside quotes are never rewritten.</li>',
      '  </ul>',
      '',
      '  <h3>What minify does</h3>',
      '  <p>Minify strips <code>--</code> line comments and <code>/* … */</code> block comments, collapses all whitespace to single spaces, and removes spaces around punctuation. String literals are protected — quoted text is never modified, so <code>\'hello   world\'</code> stays exactly as you wrote it.</p>',
      '',
      '  <h3>Example</h3>',
      '  <p>Input:</p>',
      '  <pre><code>select id, name, email from users where active = 1 and created_at &gt; \'2024-01-01\' order by name</code></pre>',
      '  <p>Formatted output:</p>',
      '  <pre><code>SELECT id, name, email',
      'FROM users',
      'WHERE active = 1 AND created_at &gt; \'2024-01-01\'',
      'ORDER BY name</code></pre>',
      '',
      '  <h3>Is my data safe?</h3>',
      '  <p>Yes. Formatting and minification are done entirely in your browser with plain JavaScript and regular expressions. No query, no table name, and no data ever leaves your tab.</p>',
      '',
      '  <h3>Frequently asked questions</h3>',
      '  <h4>Does it understand every SQL dialect?</h4>',
      '  <p>No. This is a formatting helper, not a parser. It recognizes standard ANSI SQL keywords and the common dialect extensions. Dialect-specific syntax like <code>::type</code> casts, <code>$1</code> parameters, or <code>ILIKE</code> will pass through unchanged.</p>',
      '  <h4>Will it break my query?</h4>',
      '  <p>Format and Minify only change whitespace and keyword case. Comments are removed during minification — that is the only actual deletion. If you need to preserve comments, use Format (which keeps them) rather than Minify.</p>',
      '  <h4>Can I format stored procedures?</h4>',
      '  <p>This tool is optimized for <code>SELECT</code>/<code>INSERT</code>/<code>UPDATE</code>/<code>DELETE</code> statements. Stored procedures with <code>BEGIN … END</code> blocks will be formatted but may need manual adjustment.</p>',
      '  <h4>Why does my indentation look different from my IDE?</h4>',
      '  <p>The formatter uses a simple two-space indentation for continuation lines. Every IDE has slightly different formatting rules; this tool gives you a clean, consistent baseline that you can paste into any editor.</p>',
      '</div>'
    ].join('\n');
  }

  function seoCsvToJson() {
    return [
      '<div class="prose">',
      '  <h2>About the CSV ↔ JSON Converter</h2>',
      '  <p>CSV is the lingua franca of spreadsheets and data exports; JSON is the lingua franca of APIs and web applications. This tool converts between the two formats in both directions, with support for the three most common delimiters (comma, semicolon, tab), quoted fields, and a header-row toggle.</p>',
      '',
      '  <h3>How to use it</h3>',
      '  <ol>',
      '    <li>Choose the conversion direction with the <strong>CSV → JSON</strong> / <strong>JSON → CSV</strong> buttons at the top.</li>',
      '    <li>Set the <strong>delimiter</strong> to comma, semicolon, or tab.</li>',
      '    <li>Leave <strong>First row is a header</strong> checked if your CSV starts with column names.</li>',
      '    <li>Paste your input and click <strong>Convert</strong>.</li>',
      '    <li>Use <strong>Copy</strong> to copy the output.</li>',
      '  </ol>',
      '',
      '  <h3>CSV → JSON</h3>',
      '  <p>Given this CSV:</p>',
      '  <pre><code>name,age,city',
      'Alice,30,London',
      'Bob,25,Paris</code></pre>',
      '  <p>the tool produces:</p>',
      '  <pre><code>[',
      '  {',
      '    "name": "Alice",',
      '    "age": "30",',
      '    "city": "London"',
      '  },',
      '  {',
      '    "name": "Bob",',
      '    "age": "25",',
      '    "city": "Paris"',
      '  }',
      ']</code></pre>',
      '  <p>If you uncheck <strong>First row is a header</strong>, the result is an array of arrays (each row is a positional array of strings) instead of an array of objects.</p>',
      '',
      '  <h3>JSON → CSV</h3>',
      '  <p>Given an array of objects, the tool extracts the keys from the first object as column headers and writes one CSV row per object. Values that contain the delimiter, a quote, or a newline are automatically wrapped in double quotes and escaped per RFC 4180.</p>',
      '',
      '  <h3>Quoted fields</h3>',
      '  <p>Both directions understand RFC 4180 quoting. A field wrapped in double quotes may contain commas, newlines, or escaped quotes (<code>""</code>). The CSV parser honours this, and the CSV writer produces it when needed. This means values like <code>"Smith, John"</code> and multi-line descriptions round-trip correctly.</p>',
      '',
      '  <h3>Is my data safe?</h3>',
      '  <p>Yes. Conversion happens entirely in your browser. No CSV, no JSON, and no intermediate data ever touches a server. You can safely convert private exports, customer lists, or configuration files.</p>',
      '',
      '  <h3>Frequently asked questions</h3>',
      '  <h4>What delimiter should I use?</h4>',
      '  <p>Use comma for standard CSV files. Use semicolon if your CSV comes from a locale where the decimal separator is a comma (many European locales use <code>;</code> for CSV). Use tab if your data comes from spreadsheet software like Google Sheets or Excel with "Tab-separated values" export.</p>',
      '  <h4>My CSV has an empty line — will that break?</h4>',
      '  <p>No. Blank lines are skipped. This is deliberate — trailing empty lines are common in exports and should not create phantom rows.</p>',
      '  <h4>Are numbers preserved as numbers?</h4>',
      '  <p>In CSV → JSON, all values are strings. If you need numbers, booleans, or null, post-process the JSON in your code — the tool does not guess types because doing so would corrupt values like postal codes and phone numbers.</p>',
      '  <h4>What if my JSON objects have different keys?</h4>',
      '  <p>The CSV writer uses the keys of the first object as column headers. If later objects have extra keys that the first one lacks, those columns will be omitted. Sort your objects so the widest object is first, or pre-process your data.</p>',
      '</div>'
    ].join('\n');
  }

  function seoCodeMinifier() {
    return [
      '<div class="prose">',
      '  <h2>About the CSS &amp; JavaScript Minifier</h2>',
      '  <p>Every byte you send over the network costs a round trip and a parse cycle. Minification is the practice of stripping comments and unnecessary whitespace from source files before deploying them. This tool minifies CSS or JavaScript in your browser, shows you the exact byte reduction, and lets you copy the result with one click.</p>',
      '',
      '  <h3>How to use it</h3>',
      '  <ol>',
      '    <li>Choose <strong>CSS</strong> or <strong>JavaScript</strong> from the mode buttons.</li>',
      '    <li>Paste your source code into the <strong>Input</strong> panel.</li>',
      '    <li>Click <strong>Minify</strong>.</li>',
      '    <li>Watch the badges update with original size, minified size, and percentage saved.</li>',
      '    <li>Use <strong>Copy</strong> to copy the minified output.</li>',
      '  </ol>',
      '',
      '  <h3>What CSS minification does</h3>',
      '  <p>For CSS, the tool:</p>',
      '  <ul>',
      '    <li>Removes <code>/* … */</code> comments.</li>',
      '    <li>Collapses runs of whitespace into single spaces.</li>',
      '    <li>Removes spaces around punctuation that does not need them: <code>{</code>, <code>}</code>, <code>;</code>, <code>:</code>, <code>,</code>, <code>&gt;</code>, <code>+</code>, <code>~</code>.</li>',
      '    <li>Removes the redundant semicolon before the closing <code>}</code>.</li>',
      '    <li>Protects string literals so that <code>content: "a : b"</code> is never corrupted.</li>',
      '  </ul>',
      '',
      '  <h3>What JavaScript minification does</h3>',
      '  <p>For JavaScript, the tool:</p>',
      '  <ul>',
      '    <li>Removes <code>//</code> line comments and <code>/* … */</code> block comments.</li>',
      '    <li>Collapses horizontal whitespace (spaces and tabs) to single spaces.</li>',
      '    <li>Preserves newlines — this is deliberate. Newlines are significant in JavaScript because of automatic semicolon insertion (ASI). Removing them can break code.</li>',
      '    <li>Protects string literals (single-quoted, double-quoted, and template literals) so that escaped quotes and template expressions survive untouched.</li>',
      '  </ul>',
      '',
      '  <h3>What it does NOT do</h3>',
      '  <p>This is a <strong>whitespace and comment</strong> minifier, not a full production minifier. It does not:</p>',
      '  <ul>',
      '    <li>Rename variables or function parameters (mangling).</li>',
      '    <li>Do dead-code elimination or tree shaking.</li>',
      '    <li>Collapse newlines in JavaScript (which would risk ASI bugs).</li>',
      '  </ul>',
      '  <p>For production builds, use a full toolchain such as Terser or esbuild. This tool is for quick checks, log-friendly snippets, and code you paste inline.</p>',
      '',
      '  <h3>Is my data safe?</h3>',
      '  <p>Yes. All minification runs in your browser using plain JavaScript. Nothing is sent to a server, and no copy of your source is stored.</p>',
      '',
      '  <h3>Frequently asked questions</h3>',
      '  <h4>Why does the JS mode keep newlines?</h4>',
      '  <p>Because JavaScript uses automatic semicolon insertion (ASI). Removing a newline between <code>return</code> and its expression changes the semantics of the code. Keeping newlines is the safe choice for any minifier that is not a full parser.</p>',
      '  <h4>Will it break my regex literals?</h4>',
      '  <p>Regex literals are treated as ordinary code — they are preserved but not specially parsed. Comments inside regex literals are not possible in JavaScript, so this is safe. The only edge case is a regex that looks like a division operator followed by a comment, which no real code produces.</p>',
      '  <h4>Can I minify HTML?</h4>',
      '  <p>Not with this tool. HTML minification has its own subtleties (whitespace sensitivity in inline elements, attribute quoting rules). Use a dedicated HTML minifier.</p>',
      '  <h4>Why is my CSS smaller than my JS?</h4>',
      '  <p>CSS tends to have more redundant whitespace around punctuation, so minification saves a higher percentage. JavaScript code usually has more newlines (which we keep) and more complex expressions (which are not touched), so the savings are lower.</p>',
      '</div>'
    ].join('\n');
  }

  function seoCronExplainer() {
    return [
      '<div class="prose">',
      '  <h2>About the Cron Expression Parser &amp; Explainer</h2>',
      '  <p>Cron expressions are compact but cryptic: five small fields packed with <code>*</code>, ranges, steps, and lists. This tool parses a standard 5-field cron expression, validates each field, and translates the whole thing into clear human-readable English — so you can sanity-check a schedule before deploying it.</p>',
      '',
      '  <h3>How to use it</h3>',
      '  <ol>',
      '    <li>Type a cron expression into the input, e.g. <code>0 9 * * 1-5</code>.</li>',
      '    <li>The explanation updates live — no button to press.</li>',
      '    <li>Or click one of the <strong>presets</strong> to load a common schedule.</li>',
      '    <li>If the expression is invalid, the error tells you exactly which field is wrong.</li>',
      '  </ol>',
      '',
      '  <h3>Cron syntax at a glance</h3>',
      '  <p>A standard cron expression has five fields separated by spaces:</p>',
      '  <pre><code>┌──────── minute (0–59)',
      '│ ┌────── hour (0–23)',
      '│ │ ┌──── day of month (1–31)',
      '│ │ │ ┌── month (1–12)',
      '│ │ │ │ ┌ weekday (0–6, Sunday=0)',
      '│ │ │ │ │',
      '* * * * *</code></pre>',
      '',
      '  <h3>Special syntax</h3>',
      '  <ul>',
      '    <li><code>*</code> — every value.</li>',
      '    <li><code>5</code> — exactly 5.</li>',
      '    <li><code>1-5</code> — a range from 1 through 5.</li>',
      '    <li><code>1,15,30</code> — a comma-separated list.</li>',
      '    <li><code>*/15</code> — every 15 units starting at 0.</li>',
      '    <li><code>1-30/5</code> — every 5 units within the range 1–30.</li>',
      '  </ul>',
      '',
      '  <h3>Common schedules and what they mean</h3>',
      '  <table>',
      '    <thead><tr><th>Expression</th><th>Meaning</th></tr></thead>',
      '    <tbody>',
      '      <tr><td><code>* * * * *</code></td><td>Every minute</td></tr>',
      '      <tr><td><code>*/5 * * * *</code></td><td>Every 5 minutes</td></tr>',
      '      <tr><td><code>0 * * * *</code></td><td>Every hour, on the hour</td></tr>',
      '      <tr><td><code>0 0 * * *</code></td><td>Every day at midnight</td></tr>',
      '      <tr><td><code>0 9 * * 1-5</code></td><td>Weekdays at 9:00 AM</td></tr>',
      '      <tr><td><code>0 0 1 * *</code></td><td>First day of every month at midnight</td></tr>',
      '      <tr><td><code>0 0 * * 0</code></td><td>Every Sunday at midnight</td></tr>',
      '    </tbody>',
      '  </table>',
      '',
      '  <h3>Is my data safe?</h3>',
      '  <p>Yes. Parsing happens entirely in your browser. No cron expression is sent anywhere.</p>',
      '',
      '  <h3>Frequently asked questions</h3>',
      '  <h4>Does this tool support 6-field (extended) cron?</h4>',
      '  <p>No. This tool parses the classic 5-field form. Extended formats (with a seconds field, a year field, or Quartz-style <code>?</code> placeholders) are not supported.</p>',
      '  <h4>What does weekday 0 mean?</h4>',
      '  <p>In standard cron, weekday <code>0</code> is Sunday, <code>1</code> is Monday, and so on up to <code>6</code> (Saturday). Some implementations allow <code>7</code> as an alias for Sunday — this tool accepts <code>0–6</code> only, per the POSIX specification.</p>',
      '  <h4>Why does the error say my day value is out of range?</h4>',
      '  <p>The day-of-month field is <code>1–31</code>. If you write <code>0</code> or <code>32</code>, the field is rejected. A common mistake is to use <code>*</code> when you mean "every day" — <code>*</code> is valid for day, <code>0</code> is not.</p>',
      '  <h4>How do I schedule something that runs at 3 AM every day?</h4>',
      '  <p>Use <code>0 3 * * *</code>. The minute field is <code>0</code> (on the hour), hour is <code>3</code>, and <code>*</code> for day, month, and weekday means "every day".</p>',
      '</div>'
    ].join('\n');
  }

  function seoLoremGenerator() {
    return [
      '<div class="prose">',
      '  <h2>About the Lorem Ipsum Generator</h2>',
      '  <p>Lorem Ipsum is dummy placeholder text that designers and developers have used since the 1500s. It fills a layout with something that looks like written content without distracting from the visual design — because the reader focuses on structure, spacing, and typography rather than the meaning of the words. This generator produces it in paragraphs, sentences, or individual words, on demand.</p>',
      '',
      '  <h3>How to use it</h3>',
      '  <ol>',
      '    <li>Choose how many units to generate (1–20).</li>',
      '    <li>Choose the <strong>unit</strong>: paragraphs, sentences, or words.</li>',
      '    <li>Leave <strong>Start with "Lorem ipsum…"</strong> checked if you want the classic opening phrase.</li>',
      '    <li>Click <strong>Generate</strong>. Each click produces fresh text.</li>',
      '    <li>Use <strong>Copy</strong> to copy the output.</li>',
      '  </ol>',
      '',
      '  <h3>Paragraphs, sentences, or words?</h3>',
      '  <ul>',
      '    <li><strong>Paragraphs</strong> — best for filling a card, an article preview, or a full page layout. Each paragraph is 3–6 sentences joined into one block.</li>',
      '    <li><strong>Sentences</strong> — useful for headlines, subtitles, or single-line text slots.</li>',
      '    <li><strong>Words</strong> — useful for headings, buttons, or pagination labels where you need exactly N words.</li>',
      '  </ul>',
      '',
      '  <h3>The classic opening</h3>',
      '  <p>When <strong>Start with "Lorem ipsum…"</strong> is enabled, the first sentence of the first paragraph (or the first few words in word mode) begins with the canonical sequence <code>lorem ipsum dolor sit amet</code>. This gives the generated text the recognizable look readers associate with placeholder content.</p>',
      '',
      '  <h3>What Lorem Ipsum is not</h3>',
      '  <p>Lorem Ipsum is not encrypted, obfuscated, or meaningless text — it is a scrambled variant of a Latin passage from Cicero. It is <strong>not</strong> a substitute for real content. Before shipping a page to users, replace every block of Lorem Ipsum with the real copy. Leaving placeholder text in production is a common and embarrassing bug.</p>',
      '',
      '  <h3>Is my data safe?</h3>',
      '  <p>Yes. Generation happens entirely in your browser. No configuration is sent anywhere and no output is stored. Every click produces fresh, unrecorded text.</p>',
      '',
      '  <h3>Frequently asked questions</h3>',
      '  <h4>How many paragraphs can I generate?</h4>',
      '  <p>Up to 20. This keeps the output manageable and prevents the browser from stalling on very large DOM insertions. If you need more, generate in batches and paste them together.</p>',
      '  <h4>Is the text always the same?</h4>',
      '  <p>No. The words are sampled from a pool of about 70 Latin words, so each generation produces a different sequence. Only the optional opening prefix is deterministic.</p>',
      '  <h4>Can I generate HTML tags along with the text?</h4>',
      '  <p>Not in this version. The tool returns plain text. If you need HTML, wrap the output in your own markup — a paragraph is just <code>&lt;p&gt;…&lt;/p&gt;</code> around each block.</p>',
      '  <h4>Where does Lorem Ipsum come from?</h4>',
      '  <p>The text is a scrambled version of <em>De Finibus Bonorum et Malorum</em>, a philosophical work by Cicero written in 45 BC. Typesetters have used it since at least the 1500s because it has a plausible word-frequency distribution and does not distract from the visual layout.</p>',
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

    document.title = tool.title + ' — CS Dev Platform';
    var metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      metaDesc.setAttribute('content', tool.description);
    }

    var badgeEl = document.getElementById('tool-badge');
    if (badgeEl) badgeEl.textContent = tool.badge;

    var titleEl = document.getElementById('tool-title');
    if (titleEl) titleEl.textContent = tool.title;

    var descEl = document.getElementById('tool-description');
    if (descEl) descEl.textContent = tool.description;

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
