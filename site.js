(function () {
  "use strict";

  // ── Version Switcher ─────────────────────────────────────────────────────
  // Reads report-version-data <meta> injected by each version's _metadata.yml
  // and renders a version-select dropdown + latest badge into the article area.

  function buildVersionSwitcher() {
    var meta = document.querySelector('meta[name="report-version-data"]');
    if (!meta) return;

    var data;
    try { data = JSON.parse(meta.getAttribute("content")); } catch (e) { return; }

    var dataset     = data.dataset;
    var datasetName = data.datasetName;
    var versions    = data.versions;
    var current     = data.current;
    var latest      = data.latest;

    // Derive target page from current URL.
    // URL pattern: /reports/<dataset>/<version>/<page>.html
    var path = window.location.pathname;
    var versionRe = /^(.*\/)([^\/]+)(\/[^\/]+\.html?)$/;
    var m = path.match(versionRe);
    var basePath  = m ? m[1] : "/reports/" + dataset + "/";
    var pageSlug  = m ? m[3] : "/chapter-1.html";

    // Build the bar element
    var bar = document.createElement("div");
    bar.className = "version-switcher-bar";

    var label = document.createElement("span");
    label.className = "version-switcher-label";
    label.textContent = datasetName + " — Version: ";
    bar.appendChild(label);

    var select = document.createElement("select");
    select.className = "version-switcher-select";
    select.setAttribute("aria-label", "Select report version");

    versions.forEach(function (v) {
      var opt = document.createElement("option");
      opt.value = basePath + v + pageSlug;
      opt.textContent = v.toUpperCase() + (v === latest ? " (latest)" : "");
      if (v === current) { opt.selected = true; }
      select.appendChild(opt);
    });

    select.addEventListener("change", function () {
      window.location.href = select.value;
    });
    bar.appendChild(select);

    // Status badge: "Latest" pill or "outdated" warning link
    if (current === latest) {
      var latestBadge = document.createElement("span");
      latestBadge.className = "version-switcher-badge version-switcher-badge--latest";
      latestBadge.textContent = "Latest";
      bar.appendChild(latestBadge);
    } else {
      var warnLink = document.createElement("a");
      warnLink.className = "version-switcher-badge version-switcher-badge--outdated";
      warnLink.href = basePath + latest + pageSlug;
      warnLink.textContent = "Newer version available (" + latest.toUpperCase() + ") →";
      bar.appendChild(warnLink);
    }

    // Inject into Quarto's article content area (before the rendered content)
    var target = document.getElementById("quarto-document-content")
              || document.querySelector("main.content")
              || document.querySelector("main");
    if (target) {
      target.insertBefore(bar, target.firstChild);
    }
  }

  // ── Search Scoping ───────────────────────────────────────────────────────
  // When viewing a report, filters search results to the current dataset only.
  // A badge shows "Searching within: Dataset A" with an option to clear.

  function getDatasetPrefix() {
    // Match /reports/<dataset-id>/<version>/ — scopes search to the current version only
    var m = window.location.pathname.match(/^(\/reports\/([a-z0-9-]+)\/(v[0-9]+)\/)/);
    return m ? { prefix: m[1], id: m[2] + "/" + m[3] } : null;
  }

  function filterSearchResults(prefix) {
    var items = document.querySelectorAll(
      ".search-result-row, #quarto-search-results .search-item, " +
      ".search-results-container .result-item"
    );
    items.forEach(function (item) {
      var anchor = item.querySelector("a[href]");
      if (!anchor) return;
      var href = anchor.getAttribute("href") || "";
      // Normalise absolute URLs to path only
      if (href.indexOf("://") !== -1) {
        try { href = new URL(href).pathname; } catch (e) {}
      }
      item.style.display = href.indexOf(prefix) === 0 ? "" : "none";
    });
  }

  function addScopeBadge(datasetInfo, clearCallback) {
    if (document.getElementById("search-scope-badge")) return;
    var container = document.querySelector(
      "#quarto-search-results, .search-results-container, .aa-Panel"
    );
    if (!container) return;

    var badge = document.createElement("div");
    badge.id = "search-scope-badge";
    badge.className = "search-scope-badge";

    var label = document.createTextNode(
      "Searching within: " + datasetInfo.id.replace(/-/g, " ").replace(/\//g, " ").toUpperCase()
    );
    badge.appendChild(label);

    var clearBtn = document.createElement("button");
    clearBtn.className = "search-scope-clear";
    clearBtn.textContent = "× Search all";
    clearBtn.addEventListener("click", clearCallback);
    badge.appendChild(clearBtn);

    container.insertBefore(badge, container.firstChild);
  }

  function setupSearchScoping() {
    var datasetInfo = getDatasetPrefix();
    if (!datasetInfo) return;

    var scopeActive = true;

    function applyFilter() {
      if (!scopeActive) return;
      filterSearchResults(datasetInfo.prefix);
      addScopeBadge(datasetInfo, function () {
        scopeActive = false;
        var badge = document.getElementById("search-scope-badge");
        if (badge) badge.remove();
        // Re-show all hidden items
        document.querySelectorAll(
          ".search-result-row, #quarto-search-results .search-item, " +
          ".search-results-container .result-item"
        ).forEach(function (el) { el.style.display = ""; });
      });
    }

    // Watch for Quarto's search overlay and result updates
    var observer = new MutationObserver(function (mutations) {
      var shouldFilter = false;
      mutations.forEach(function (m) {
        if (m.type === "childList" && m.addedNodes.length > 0) {
          shouldFilter = true;
        }
      });
      if (shouldFilter) { setTimeout(applyFilter, 60); }
    });

    observer.observe(document.body, { childList: true, subtree: true });
  }

  // ── Init ─────────────────────────────────────────────────────────────────

  document.addEventListener("DOMContentLoaded", function () {
    buildVersionSwitcher();
    setupSearchScoping();
  });

})();
