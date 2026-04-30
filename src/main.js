// ════════════════════════════════════════════════
// غيّر الـ URL ده بـ Feature Layer URL بتاعك
// من ArcGIS Online (اللي رفعت عليه الـ KML)
// ════════════════════════════════════════════════
const GeoJSON_LAYER_URL =
  "https://www.arcgis.com/sharing/rest/content/items/3b17bbd10cd448489cc9aedf2e6281fb/data";

require([
  "esri/Map",
  "esri/views/MapView",
  "esri/layers/GeoJSONLayer",
  "esri/widgets/Legend",
  "esri/widgets/Home",
  "esri/widgets/Expand",
], function (Map, MapView, GeoJSONLayer, Legend, Home, Expand) {

  // ── Renderer: لون حسب inspection_status ──
  const renderer = {
    type: "unique-value",
    field: "inspection_status",
    defaultSymbol: {
      type: "simple-marker",
      color: "#aaa",
      size: 8,
      outline: { color: "#fff", width: 1 },
    },
    uniqueValueInfos: [
      {
        value: "FAILED",
        label: "Failed Inspection",
        symbol: {
          type: "simple-marker",
          color: "#e24b4a",
          size: 13,
          outline: { color: "#fff", width: 1 },
        },
      },
      {
        value: "OPEN",
        label: "Open",
        symbol: {
          type: "simple-marker",
          color: "#ef9f27",
          size: 10,
          outline: { color: "#fff", width: 1 },
        },
      },
      {
        value: "CLOSED",
        label: "Closed",
        symbol: {
          type: "simple-marker",
          color: "#1d9e75",
          size: 8,
          outline: { color: "#fff", width: 1 },
        },
      },
    ],
  };

  // ── Popup Template ──
  const popupTemplate = {
    title: "Violation #{id} — {address}",
    content: [
      {
        type: "fields",
        fieldInfos: [
          { fieldName: "violation_code",        label: "Violation Code" },
          { fieldName: "violation_description", label: "Description" },
          { fieldName: "violation_status",      label: "Violation Status" },
          { fieldName: "inspection_status",     label: "Inspection Status" },
          { fieldName: "inspection_category",   label: "Category" },
          { fieldName: "department_bureau",     label: "Bureau" },
          { fieldName: "inspector_id",          label: "Inspector ID" },
          {
            fieldName: "violation_date",
            label: "Violation Date",
            format: { dateFormat: "short-date" },
          },
          {
            fieldName: "violation_inspector_comments",
            label: "Inspector Comments",
          },
        ],
      },
    ],
  };

  // ── GeoJSON Layer ──
  const layer = new GeoJSONLayer({
    url: GeoJSON_LAYER_URL,
    renderer: renderer,
    popupTemplate: popupTemplate,
    outFields: ["*"],
  });

  // ── Map + View ──
  const map = new Map({
    basemap: "dark-gray-vector",
    layers: [layer],
  });

  const view = new MapView({
    container: "viewDiv",
    map: map,
    center: [-87.6298, 41.8781], // Chicago
    zoom: 11,
  });

  // ── Widgets ──
  view.ui.add(new Home({ view }), "top-left");
  const legend = new Legend({ view });
  view.ui.add(
    new Expand({ view, content: legend, expanded: false }),
    "top-left"
  );

  // ── KPI: عدّ الـ records حسب شرط ──
  async function queryCount(where) {
    const q = layer.createQuery();
    q.where = where;
    q.returnCountOnly = true;
    return await layer.queryFeatureCount(q);
  }

  async function updateKPIs() {
    try {
      const base = layer.definitionExpression || "1=1";
      const [total, failed, open, closed] = await Promise.all([
        queryCount(base),
        queryCount("inspection_status = 'FAILED'"),
        queryCount("violation_status = 'OPEN'"),
        queryCount("inspection_status = 'CLOSED'"),
      ]);
      document.getElementById("kpi-total").textContent  = total.toLocaleString();
      document.getElementById("kpi-failed").textContent = failed.toLocaleString();
      document.getElementById("kpi-open").textContent   = open.toLocaleString();
      document.getElementById("kpi-closed").textContent = closed.toLocaleString();
    } catch (e) {
      console.error("KPI error:", e);
    }
  }

  // ── Filters ──
  function buildWhere() {
    const inspStatus = document.getElementById("filter-inspection").value;
    const bureau     = document.getElementById("filter-bureau").value;
    const category   = document.getElementById("filter-category").value;
    const parts = [];
    if (inspStatus) parts.push(`inspection_status = '${inspStatus}'`);
    if (bureau)     parts.push(`department_bureau = '${bureau}'`);
    if (category)   parts.push(`inspection_category = '${category}'`);
    return parts.length ? parts.join(" AND ") : "1=1";
  }

  function applyFilters() {
    layer.definitionExpression = buildWhere();
    layer.refresh();
    updateKPIs();
  }

  ["filter-inspection", "filter-bureau", "filter-category"].forEach((id) => {
    document.getElementById(id).addEventListener("change", applyFilters);
  });

  document.getElementById("btn-reset").addEventListener("click", () => {
    ["filter-inspection", "filter-bureau", "filter-category"].forEach(
      (id) => (document.getElementById(id).value = "")
    );
    layer.definitionExpression = "1=1";
    layer.refresh();
    updateKPIs();
  });

  // ── Init ──
  view.when(() => {
    updateKPIs();
    // Auto-refresh كل 5 دقايق
    setInterval(() => {
      layer.refresh();
      updateKPIs();
    }, 5 * 60 * 1000);
  });
});