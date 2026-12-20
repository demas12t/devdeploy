'use strict';

(() => {
  const state = {
    category: '',
    query: '',
    activeEndpoint: '/?format=json',
  };

  const els = {
    healthPill: document.getElementById('health-pill'),
    healthPillText: document.getElementById('health-pill-text'),
    welcomeMessage: document.getElementById('welcome-message'),
    metricHostname: document.getElementById('metric-hostname'),
    metricEnv: document.getElementById('metric-env'),
    metricNode: document.getElementById('metric-node'),
    metricUptime: document.getElementById('metric-uptime'),
    metricMemory: document.getElementById('metric-memory'),
    metricNotesCount: document.getElementById('metric-notes-count'),
    metricTimestamp: document.getElementById('metric-timestamp'),
    refreshTelemetry: document.getElementById('refresh-telemetry'),
    notesSearch: document.getElementById('notes-search'),
    categoryFilters: document.getElementById('category-filters'),
    notesGrid: document.getElementById('notes-grid'),
    inspectorStatus: document.getElementById('inspector-status'),
    inspectorUrl: document.getElementById('inspector-url'),
    inspectorLatency: document.getElementById('inspector-latency'),
    inspectorReqId: document.getElementById('inspector-reqid'),
    inspectorJson: document.getElementById('inspector-json'),
    copyCurlBtn: document.getElementById('copy-curl-btn'),
    routeButtons: Array.from(document.querySelectorAll('.route-btn')),
  };

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function highlightJson(obj) {
    const raw = escapeHtml(JSON.stringify(obj, null, 2));
    return raw.replace(
      /(&quot;(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\&])*&quot;(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+-]?\d+)?)/g,
      (match) => {
        if (match.startsWith('&quot;')) {
          if (match.endsWith(':')) {
            return `<span class="json-key">${match}</span>`;
          }
          return `<span class="json-string">${match}</span>`;
        }
        if (/true|false/.test(match)) {
          return `<span class="json-boolean">${match}</span>`;
        }
        if (/null/.test(match)) {
          return `<span class="json-null">${match}</span>`;
        }
        return `<span class="json-number">${match}</span>`;
      }
    );
  }

  function formatUptime(seconds) {
    if (seconds < 60) return `${seconds}s`;
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    if (mins < 60) return `${mins}m ${secs}s`;
    const hrs = Math.floor(mins / 60);
    return `${hrs}h ${mins % 60}m`;
  }

  async function loadTelemetry() {
    try {
      const [healthRes, rootRes] = await Promise.all([
        fetch('/health', { headers: { Accept: 'application/json' } }),
        fetch('/?format=json', { headers: { Accept: 'application/json' } }),
      ]);

      const health = await healthRes.json();
      const root = await rootRes.json();

      if (healthRes.ok && health.status === 'ok') {
        els.healthPill.className = 'status-pill status-ok';
        els.healthPillText.textContent = 'HEALTH: OK';
      } else {
        els.healthPill.className = 'status-pill status-error';
        els.healthPillText.textContent = 'HEALTH: DEGRADED';
      }

      els.welcomeMessage.textContent = root.message || els.welcomeMessage.textContent;
      els.metricHostname.textContent = health.hostname || '--';
      els.metricEnv.textContent = health.environment || '--';
      els.metricNode.textContent = (root.runtime && root.runtime.nodeVersion) || '--';
      els.metricUptime.textContent = formatUptime(health.uptimeSeconds || 0);
      els.metricMemory.textContent = health.memoryMB ? `${health.memoryMB.rss} MB` : '--';
      els.metricNotesCount.textContent =
        root.notesSummary && typeof root.notesSummary.total === 'number'
          ? `${root.notesSummary.total} notes`
          : '--';
      els.metricTimestamp.textContent = new Date(health.timestamp).toLocaleTimeString();
    } catch (_err) {
      els.healthPill.className = 'status-pill status-error';
      els.healthPillText.textContent = 'UNREACHABLE';
    }
  }

  async function loadNotes() {
    const params = new URLSearchParams();
    if (state.category) params.set('category', state.category);
    if (state.query) params.set('q', state.query);
    const url = params.toString() ? `/notes?${params.toString()}` : '/notes';

    try {
      const res = await fetch(url, { headers: { Accept: 'application/json' } });
      const data = await res.json();

      if (!data.notes || data.notes.length === 0) {
        els.notesGrid.innerHTML =
          '<div class="empty-state">No notes match the current filter. Try clearing the search query.</div>';
        return;
      }

      els.notesGrid.innerHTML = data.notes
        .map(
          (note) => `
          <article class="note-card" data-note-id="${note.id}" title="Click to inspect GET /notes/${note.id}">
            <div>
              <div class="note-top">
                <span class="note-id">#${String(note.id).padStart(2, '0')}</span>
                <span class="cat-badge cat-${escapeHtml(note.category)}">${escapeHtml(note.category)}</span>
              </div>
              <h3 class="note-title">${escapeHtml(note.title)}</h3>
              <p class="note-content">${escapeHtml(note.content)}</p>
            </div>
            <div class="note-tags">
              ${note.tags.map((tag) => `<span class="note-tag">#${escapeHtml(tag)}</span>`).join('')}
            </div>
          </article>
        `
        )
        .join('');

      els.notesGrid.querySelectorAll('.note-card').forEach((card) => {
        card.addEventListener('click', () => {
          const id = card.getAttribute('data-note-id');
          inspectEndpoint(`/notes/${id}`);
          document.getElementById('inspector-heading').scrollIntoView({ behavior: 'smooth' });
        });
      });
    } catch (_err) {
      els.notesGrid.innerHTML =
        '<div class="empty-state">Failed to fetch <code>/notes</code> from server.</div>';
    }
  }

  async function inspectEndpoint(endpoint) {
    state.activeEndpoint = endpoint;
    els.routeButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-endpoint') === endpoint);
    });

    els.inspectorUrl.textContent = `GET ${endpoint}`;
    const start = performance.now();

    try {
      const res = await fetch(endpoint, { headers: { Accept: 'application/json' } });
      const elapsed = (performance.now() - start).toFixed(1);
      const reqId = res.headers.get('X-Request-Id') || '--';
      const payload = await res.json();

      els.inspectorStatus.textContent = `${res.status} ${res.statusText}`;
      els.inspectorStatus.className = res.ok ? 'http-badge' : 'http-badge http-error';
      els.inspectorLatency.textContent = `${elapsed} ms`;
      els.inspectorReqId.textContent = reqId;
      els.inspectorJson.innerHTML = highlightJson(payload);
    } catch (err) {
      els.inspectorStatus.textContent = 'NETWORK ERR';
      els.inspectorStatus.className = 'http-badge http-error';
      els.inspectorJson.textContent = err.message;
    }
  }

  // Event bindings
  els.refreshTelemetry.addEventListener('click', loadTelemetry);

  els.categoryFilters.addEventListener('click', (event) => {
    const button = event.target.closest('.chip');
    if (!button) return;

    els.categoryFilters.querySelectorAll('.chip').forEach((c) => c.classList.remove('active'));
    button.classList.add('active');
    state.category = button.getAttribute('data-category') || '';
    loadNotes();
  });

  let searchTimer = null;
  els.notesSearch.addEventListener('input', (event) => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.query = event.target.value.trim();
      loadNotes();
    }, 180);
  });

  els.routeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      inspectEndpoint(btn.getAttribute('data-endpoint'));
    });
  });

  els.copyCurlBtn.addEventListener('click', async () => {
    const origin = window.location.origin;
    const cmd = `curl -s -H "Accept: application/json" "${origin}${state.activeEndpoint}"`;
    try {
      await navigator.clipboard.writeText(cmd);
      const prev = els.copyCurlBtn.textContent;
      els.copyCurlBtn.textContent = 'Copied!';
      setTimeout(() => {
        els.copyCurlBtn.textContent = prev;
      }, 1500);
    } catch (_err) {
      els.copyCurlBtn.textContent = 'Copy failed';
    }
  });

  // Initial load + periodic health refresh
  loadTelemetry();
  loadNotes();
  inspectEndpoint('/?format=json');
  setInterval(loadTelemetry, 5000);
})();
