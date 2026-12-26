'use strict';

(() => {
  const state = {
    category: '',
    query: '',
    activeMethod: 'GET',
    activeEndpoint: '/health',
    activeBody: null,
  };

  const els = {
    healthPill: document.getElementById('health-pill'),
    healthPillText: document.getElementById('health-pill-text'),
    storagePillText: document.getElementById('storage-pill-text'),
    storageInline: document.getElementById('storage-inline'),
    welcomeMessage: document.getElementById('welcome-message'),
    metricHostname: document.getElementById('metric-hostname'),
    metricStorage: document.getElementById('metric-storage'),
    metricNode: document.getElementById('metric-node'),
    metricUptime: document.getElementById('metric-uptime'),
    metricMemory: document.getElementById('metric-memory'),
    metricNotesCount: document.getElementById('metric-notes-count'),
    metricTimestamp: document.getElementById('metric-timestamp'),
    refreshTelemetry: document.getElementById('refresh-telemetry'),
    noteForm: document.getElementById('note-form'),
    noteTitle: document.getElementById('note-title'),
    noteCategory: document.getElementById('note-category'),
    noteTags: document.getElementById('note-tags'),
    noteContent: document.getElementById('note-content'),
    noteSubmitBtn: document.getElementById('note-submit-btn'),
    formFeedback: document.getElementById('form-feedback'),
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

  function setFeedback(text, type) {
    els.formFeedback.textContent = text;
    els.formFeedback.className = `form-feedback ${type || ''}`.trim();
  }

  async function loadTelemetry() {
    try {
      const [healthRes, rootRes] = await Promise.all([
        fetch('/health', { headers: { Accept: 'application/json' } }),
        fetch('/?format=json', { headers: { Accept: 'application/json' } }),
      ]);

      const health = await healthRes.json();
      const root = await rootRes.json();
      const dbEngine = (health.database && health.database.engine) || health.storage || 'in-memory';
      const dbLatency =
        health.database && typeof health.database.latencyMs === 'number'
          ? ` (${health.database.latencyMs} ms)`
          : '';

      if (healthRes.ok && health.status === 'ok') {
        els.healthPill.className = 'status-pill status-ok';
        els.healthPillText.textContent = 'HEALTH: OK';
      } else {
        els.healthPill.className = 'status-pill status-error';
        els.healthPillText.textContent = 'HEALTH: DEGRADED';
      }

      els.storagePillText.textContent =
        dbEngine === 'postgresql' ? 'DB: PostgreSQL' : 'DB: In-Memory';
      els.storageInline.textContent = dbEngine;
      els.welcomeMessage.textContent = root.message || els.welcomeMessage.textContent;
      els.metricHostname.textContent = health.hostname || '--';
      els.metricStorage.textContent = `${dbEngine}${dbLatency}`;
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
          '<div class="empty-state">No notes match the current filter. Create one above or clear your search!</div>';
        return;
      }

      els.notesGrid.innerHTML = data.notes
        .map(
          (note) => `
          <article class="note-card" data-note-id="${note.id}" title="Click to inspect GET /notes/${note.id}">
            <div>
              <div class="note-top">
                <span class="note-id">#${String(note.id).padStart(2, '0')}</span>
                <div class="note-top-right">
                  <span class="cat-badge cat-${escapeHtml(note.category)}">${escapeHtml(note.category)}</span>
                  <button class="note-delete-btn" data-delete-id="${note.id}" type="button" title="Delete note #${note.id}">&times;</button>
                </div>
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

      els.notesGrid.querySelectorAll('.note-delete-btn').forEach((btn) => {
        btn.addEventListener('click', async (event) => {
          event.stopPropagation();
          const id = btn.getAttribute('data-delete-id');
          try {
            const delRes = await fetch(`/notes/${id}`, { method: 'DELETE' });
            if (delRes.ok) {
              setFeedback(`Deleted note #${id} from database.`, 'ok');
              await Promise.all([loadNotes(), loadTelemetry()]);
            }
          } catch (_err) {
            setFeedback(`Failed to delete note #${id}.`, 'err');
          }
        });
      });

      els.notesGrid.querySelectorAll('.note-card').forEach((card) => {
        card.addEventListener('click', () => {
          const id = card.getAttribute('data-note-id');
          inspectEndpoint('GET', `/notes/${id}`, null, null);
          document.getElementById('inspector-heading').scrollIntoView({ behavior: 'smooth' });
        });
      });
    } catch (_err) {
      els.notesGrid.innerHTML =
        '<div class="empty-state">Failed to fetch <code>/notes</code> from server.</div>';
    }
  }

  async function inspectEndpoint(method, endpoint, bodyObj, activeBtn) {
    state.activeMethod = method;
    state.activeEndpoint = endpoint;
    state.activeBody = bodyObj;

    els.routeButtons.forEach((btn) => {
      btn.classList.toggle('active', activeBtn ? btn === activeBtn : false);
    });

    els.inspectorUrl.textContent = `${method} ${endpoint}`;
    const start = performance.now();

    try {
      const fetchOpts = {
        method,
        headers: { Accept: 'application/json' },
      };

      if (bodyObj !== null) {
        fetchOpts.headers['Content-Type'] = 'application/json';
        fetchOpts.body = JSON.stringify(bodyObj);
      }

      const res = await fetch(endpoint, fetchOpts);
      const elapsed = (performance.now() - start).toFixed(1);
      const reqId = res.headers.get('X-Request-Id') || '--';
      const payload = await res.json();

      els.inspectorStatus.textContent = `${res.status} ${res.statusText}`;
      els.inspectorStatus.className = res.ok ? 'http-badge' : 'http-badge http-error';
      els.inspectorLatency.textContent = `${elapsed} ms`;
      els.inspectorReqId.textContent = reqId;
      els.inspectorJson.innerHTML = highlightJson(payload);

      if (method === 'POST' && res.ok) {
        await Promise.all([loadNotes(), loadTelemetry()]);
      }
    } catch (err) {
      els.inspectorStatus.textContent = 'NETWORK ERR';
      els.inspectorStatus.className = 'http-badge http-error';
      els.inspectorJson.textContent = err.message;
    }
  }

  // Note creation form
  els.noteForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const title = els.noteTitle.value.trim();
    const content = els.noteContent.value.trim();
    const category = els.noteCategory.value;
    const tags = els.noteTags.value
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    if (!content) {
      setFeedback('Please enter note content before saving.', 'err');
      els.noteContent.focus();
      return;
    }

    els.noteSubmitBtn.disabled = true;
    setFeedback('Persisting note...', '');

    try {
      const payload = { content, category, tags };
      if (title) payload.title = title;

      const res = await fetch('/notes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok) {
        setFeedback(`Error ${res.status}: ${data.message || 'Validation failed'}`, 'err');
        return;
      }

      els.noteTitle.value = '';
      els.noteContent.value = '';
      els.noteTags.value = '';
      setFeedback(
        `Note #${data.note.id} persisted to ${data.storage} successfully!`,
        'ok'
      );
      await Promise.all([loadNotes(), loadTelemetry()]);
    } catch (_err) {
      setFeedback('Network error while saving note.', 'err');
    } finally {
      els.noteSubmitBtn.disabled = false;
    }
  });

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
      const method = btn.getAttribute('data-method') || 'GET';
      const endpoint = btn.getAttribute('data-endpoint');
      const mode = btn.getAttribute('data-mode');

      let bodyObj = null;
      if (method === 'POST' && mode === 'valid') {
        bodyObj = {
          title: 'Compose Volume Persistence Check',
          content: `Persisted via Interactive API Inspector at ${new Date().toISOString()}`,
          category: 'compose',
          tags: ['docker-compose', 'postgres', 'verified'],
        };
      } else if (method === 'POST' && mode === 'invalid') {
        bodyObj = { content: '' };
      }

      inspectEndpoint(method, endpoint, bodyObj, btn);
    });
  });

  els.copyCurlBtn.addEventListener('click', async () => {
    const origin = window.location.origin;
    let cmd = `curl -s -H "Accept: application/json" "${origin}${state.activeEndpoint}"`;
    if (state.activeMethod === 'POST') {
      const bodyJson = JSON.stringify(state.activeBody || { title: 'My Note', content: 'Saved in PostgreSQL' });
      cmd = `curl -s -X POST "${origin}${state.activeEndpoint}" -H "Content-Type: application/json" -d '${bodyJson}'`;
    }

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
  inspectEndpoint('GET', '/health', null, els.routeButtons[0]);
  setInterval(loadTelemetry, 5000);
})();
