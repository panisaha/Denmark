const STORAGE_KEY = "daymark_color_tables_v1";

const $ = id => document.getElementById(id);

const WEEKDAYS = [
  "Sun",
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat"
];

const today = new Date();

let currentMonth = new Date(
  today.getFullYear(),
  today.getMonth(),
  1
);

let selectedTableId = null;
let selectedColorId = null;
let pendingDay = null;

let state = loadState();

function uid() {
  return (window.crypto && crypto.randomUUID)
    ? crypto.randomUUID()
    : "id-" + Date.now().toString(36) +
      Math.random().toString(36).slice(2);
}

function defaultColors() {
  return [
    { id: uid(), name: "Burgundy", hex: "#82334B" },
    { id: uid(), name: "Rose", hex: "#D98CA5" },
    { id: uid(), name: "Sage", hex: "#91A88A" },
    { id: uid(), name: "Blue", hex: "#83A9C9" }
  ];
}

function makeTable(name) {
  return {
    id: uid(),
    name,
    colors: defaultColors(),
    months: {}
  };
}

function loadState() {
  try {
    const saved = JSON.parse(
      localStorage.getItem(STORAGE_KEY)
    );

    if (saved && Array.isArray(saved.tables)) {
      saved.tables = saved.tables
        .filter(table => table && table.id && table.name)
        .map(table => ({
          ...table,
          colors: Array.isArray(table.colors) ? table.colors : defaultColors(),
          months: table.months && typeof table.months === "object" ? table.months : {}
        }));
      return saved;
    }
  } catch (error) {
    console.warn("Could not read Daymark data:", error);
  }

  return { tables: [] };
}

function persist() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(state)
    );
  } catch (error) {
    alert("Your browser could not save the changes.");
    console.error(error);
  }
}

function activeTable() {
  return state.tables.find(
    table => table.id === selectedTableId
  ) || null;
}

function monthKey(date = currentMonth) {
  return `${date.getFullYear()}-${String(
    date.getMonth() + 1
  ).padStart(2, "0")}`;
}

function monthMarks(table) {
  const key = monthKey();

  if (!table.months[key]) {
    table.months[key] = {};
  }

  return table.months[key];
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[ch]);
}

function init() {
  if (!selectedTableId && state.tables.length) {
    selectedTableId = state.tables[0].id;
    selectedColorId = state.tables[0].colors[0]?.id || null;
  }

  $("todayLabel").textContent =
    today.toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric"
    });

  $("newTableBtn").addEventListener(
    "click",
    createTable
  );

  $("createFirstBtn").addEventListener(
    "click",
    createTable
  );

  $("editTableBtn").addEventListener(
    "click",
    editTable
  );

  $("manageColorsBtn").addEventListener(
    "click",
    manageColors
  );

  $("prevMonth").addEventListener("click", () => {
    moveMonth(-1);
  });

  $("nextMonth").addEventListener("click", () => {
    moveMonth(1);
  });

  $("closeModal").addEventListener(
    "click",
    closeModal
  );

  $("modalBackdrop").addEventListener("click", event => {
    if (event.target === $("modalBackdrop")) {
      closeModal();
    }
  });

  render();

  if (!state.tables.length) {
    createTable();
  }
}

function render() {
  renderTableList();

  const table = activeTable();

  $("emptyState").hidden = !!table;
  $("workspace").hidden = !table;
  $("editTableBtn").hidden = !table;

  if (!table) return;

  $("tableTitle").textContent = table.name;

  renderCalendar();
  renderPalette();
  renderColorLegend();
}

function renderTableList() {
  const nav = $("tableList");

  nav.innerHTML = "";

  if (!state.tables.length) {
    const empty = document.createElement("p");
    empty.className = "side-hint";
    empty.textContent = "No tables yet. Select “New table” to create one.";
    nav.appendChild(empty);
    return;
  }

  state.tables.forEach(table => {
    const button = document.createElement("button");

    button.className =
      "table-link" +
      (table.id === selectedTableId ? " active" : "");

    button.textContent = table.name;

    button.addEventListener("click", () => {
      selectedTableId = table.id;
      selectedColorId = table.colors[0]?.id || null;
      render();
    });

    nav.appendChild(button);
  });
}

function renderCalendar() {
  const table = activeTable();

  if (!table) return;

  $("monthLabel").textContent =
    currentMonth.toLocaleDateString("en-US", {
      month: "long",
      year: "numeric"
    });

  const calendar = $("calendar");

  calendar.innerHTML = "";

  WEEKDAYS.forEach(day => {
    const heading = document.createElement("div");

    heading.className = "weekday";
    heading.textContent = day;

    calendar.appendChild(heading);
  });

  const firstWeekday = new Date(
    currentMonth.getFullYear(),
    currentMonth.getMonth(),
    1
  ).getDay();

  const daysInMonth = new Date(
    currentMonth.getFullYear(),
    currentMonth.getMonth() + 1,
    0
  ).getDate();

  const totalCells =
    Math.ceil((firstWeekday + daysInMonth) / 7) * 7;

  const marks = monthMarks(table);

  for (let cellIndex = 0; cellIndex < totalCells; cellIndex++) {
    const day = cellIndex - firstWeekday + 1;

    const button = document.createElement("button");

    button.className = "day-cell";

    if (day < 1 || day > daysInMonth) {
      button.disabled = true;
      button.setAttribute("aria-hidden", "true");
      button.tabIndex = -1;
    } else {
      const colorId = marks[String(day)];

      const color = table.colors.find(
        item => item.id === colorId
      );

      button.innerHTML =
        `<span class="day-number">${day}</span>`;

      button.setAttribute(
        "aria-label",
        `${day} ${$("monthLabel").textContent}`
      );

      if (color) {
        button.classList.add("has-color");
        button.style.backgroundColor = color.hex;
        button.title = color.name;
      }

      if (
        today.getFullYear() === currentMonth.getFullYear() &&
        today.getMonth() === currentMonth.getMonth() &&
        today.getDate() === day
      ) {
        button.classList.add("is-today");
      }

button.addEventListener("click", () => {
  pendingDay = day;
  renderPalette();
  $("palette").scrollIntoView({ behavior: "smooth", block: "center" });
});
    }

    calendar.appendChild(button);
  }

  $("prevMonth").disabled =
    currentMonth.getFullYear() < 2000;
}

function renderPalette() {
  const table = activeTable();
  if (!table) return;

  const palette = $("palette");
  palette.innerHTML = "";
  palette.hidden = pendingDay === null;

  if (pendingDay === null) {
    $("selectedColorInfo").textContent = "";
    return;
  }

  const clearButton = document.createElement("button");
  clearButton.className = "color-option clear-option";
  clearButton.type = "button";
  clearButton.textContent = "×";
  clearButton.setAttribute("aria-label", "Clear this day's color");
  clearButton.title = "Clear color";
  clearButton.addEventListener("click", () => {
    const marks = monthMarks(table);
    delete marks[String(pendingDay)];
    pendingDay = null;
    persist();
    renderCalendar();
    renderPalette();
    renderColorLegend();
  });
  palette.appendChild(clearButton);

  table.colors.forEach(color => {
    const button = document.createElement("button");

    button.className = "color-option";
    button.style.backgroundColor = color.hex;

    button.setAttribute(
      "aria-label",
      `Select ${color.name}`
    );

    button.addEventListener("click", () => {
      selectedColorId = color.id;

      if (pendingDay !== null) {
        const marks = monthMarks(table);
        marks[String(pendingDay)] = color.id;

        pendingDay = null;
        persist();
        renderCalendar();
        renderColorLegend();
      }

      renderPalette();
    });

    palette.appendChild(button);
  });

  $("selectedColorInfo").textContent = "";
}

function renderColorLegend() {
  const table = activeTable();
  if (!table) return;

  const legend = $("colorLegend");
  legend.innerHTML = "";

  table.colors.forEach(color => {
    const item = document.createElement("div");
    item.className = "legend-item";

    const circle = document.createElement("span");
    circle.className = "legend-circle";
    circle.style.backgroundColor = color.hex;

    const name = document.createElement("span");
    name.textContent = color.name;

    item.appendChild(circle);
    item.appendChild(name);

    legend.appendChild(item);
  });
}

function paintDay(day) {
  const table = activeTable();

  if (!table) return;

  const color = table.colors.find(
    item => item.id === selectedColorId
  );

  const marks = monthMarks(table);

  if (!color) {
    delete marks[String(day)];
  } else {
    marks[String(day)] = color.id;
  }

  persist();
  renderCalendar();
}

function moveMonth(amount) {
  currentMonth = new Date(
    currentMonth.getFullYear(),
    currentMonth.getMonth() + amount,
    1
  );

  renderCalendar();
}

function createTable() {
  openModal(`
    <h2 id="modalTitle">Create a table</h2>
    <p class="helper">Give this monthly color tracker its own name. You can rename it later.</p>
    <form id="newTableForm">
      <label for="newTableName">Table name</label>
      <input id="newTableName" maxlength="45" placeholder="For example: Reading tracker" required>
      <div class="modal-actions">
        <span></span>
        <button class="button button-primary" type="submit">Create table</button>
      </div>
    </form>
  `);

  const form = $("newTableForm");
  const nameInput = $("newTableName");

  form.addEventListener("submit", event => {
    event.preventDefault();
    const name = nameInput.value.trim();

    if (!name) {
      nameInput.focus();
      return;
    }

    const table = makeTable(name);
    state.tables.push(table);
    selectedTableId = table.id;
    selectedColorId = table.colors[0]?.id || null;
    pendingDay = null;

    closeModal();
    render();
    persist();
  });

  nameInput.focus();
}

function editTable() {
  const table = activeTable();
  if (!table) return;

  openModal(`
    <h2 id="modalTitle">Edit table</h2>
    <label for="editTableName">Table name</label>
    <input id="editTableName" maxlength="45" value="${escapeHTML(table.name)}">
    <div class="modal-actions">
      <button class="button danger" id="deleteTableBtn">Delete table</button>
      <button class="button button-primary" id="saveTableBtn">Save changes</button>
    </div>
  `);

  $("saveTableBtn").addEventListener("click", () => {
    const name = $("editTableName").value.trim();

    if (!name) {
      $("editTableName").focus();
      return;
    }

    table.name = name;
    persist();
    closeModal();
    render();
  });

  $("deleteTableBtn").addEventListener("click", () => {
    openModal(`
      <h2 id="modalTitle">Delete table?</h2>
      <p class="helper">Are you sure you want to delete “${escapeHTML(table.name)}” and all its color marks? This action cannot be undone.</p>
      <div class="modal-actions">
        <button class="button button-outline" id="cancelDeleteBtn" type="button">Cancel</button>
        <button class="button danger" id="confirmDeleteBtn" type="button">Delete table</button>
      </div>
    `);

    $("cancelDeleteBtn").addEventListener("click", () => {
      editTable();
    });

    $("confirmDeleteBtn").addEventListener("click", () => {
      state.tables = state.tables.filter(
        item => item.id !== table.id
      );

      selectedTableId = state.tables[0]?.id || null;
      selectedColorId = activeTable()?.colors[0]?.id || null;
      pendingDay = null;

      persist();
      closeModal();
      render();
    });
  });
}

function manageColors() {
  const table = activeTable();
  if (!table) return;

  renderColorEditor();
}

function renderColorEditor() {
  const table = activeTable();

  openModal(`
    <h2 id="modalTitle">Manage colors</h2>
    <p class="helper">
      Add a color, give it a label, and enter an exact HEX value.
      Changes preview here before you save.
    </p>

    <div class="color-editor-list" id="colorEditorList">
      ${table.colors.map((color, index) => `
        <div class="color-editor-row" data-index="${index}">
          <input
            class="color-name"
            data-index="${index}"
            maxlength="24"
            aria-label="Color name"
            value="${escapeHTML(color.name)}"
          >

          <input
            class="color-hex"
            data-index="${index}"
            maxlength="7"
            aria-label="HEX color"
            value="${escapeHTML(color.hex)}"
          >

          <button
            class="remove-color"
            type="button"
            data-index="${index}"
            aria-label="Remove color"
          >×</button>
        </div>
      `).join("")}
    </div>

    <p class="form-error" id="colorValidationError" role="alert" hidden></p>

    <div class="modal-actions">
      <button class="button button-outline" id="addColorBtn">
        ＋ Add color
      </button>

      <button class="button button-primary" id="saveColorsBtn">
        Save colors
      </button>
    </div>
  `);

  document.querySelectorAll(".remove-color").forEach(button => {
    button.addEventListener("click", () => {
      const index = Number(button.dataset.index);
      const removed = table.colors[index];

      table.colors.splice(index, 1);

      Object.values(table.months).forEach(monthMarks => {
        Object.keys(monthMarks).forEach(day => {
          if (monthMarks[day] === removed.id) {
            delete monthMarks[day];
          }
        });
      });

      if (selectedColorId === removed.id) {
        selectedColorId = table.colors[0]?.id || null;
      }

      renderColorEditor();
    });
  });

  $("addColorBtn").addEventListener("click", () => {
    table.colors.push({
      id: uid(),
      name: `Color ${table.colors.length + 1}`,
      hex: "#C78DA0"
    });

    renderColorEditor();
  });

  $("saveColorsBtn").addEventListener("click", () => {
    const rows = [
      ...document.querySelectorAll(".color-editor-row")
    ];

    const updated = [];

    for (const row of rows) {
      const index = Number(row.dataset.index);
      const name = row.querySelector(".color-name").value.trim();
      const hex = row.querySelector(".color-hex").value.trim();

      if (!/^#[0-9a-fA-F]{6}$/.test(hex)) {
        const errorMessage = $("colorValidationError");
        errorMessage.textContent = "Please enter a valid HEX color, for example #000000.";
        errorMessage.hidden = false;
        row.querySelector(".color-hex").focus();
        return;
      }

      updated.push({
        ...table.colors[index],
        name: name || `Color ${index + 1}`,
        hex
      });
    }

    table.colors = updated;

    const validIds = new Set(
      updated.map(color => color.id)
    );

    Object.values(table.months).forEach(monthMarks => {
      Object.keys(monthMarks).forEach(day => {
        if (!validIds.has(monthMarks[day])) {
          delete monthMarks[day];
        }
      });
    });

    if (!validIds.has(selectedColorId)) {
      selectedColorId = updated[0]?.id || null;
    }

    persist();
    closeModal();
    render();
  });
}

function openModal(content) {
  $("modalContent").innerHTML = content;
  $("modalBackdrop").hidden = false;
}

function closeModal() {
  $("modalBackdrop").hidden = true;
  $("modalContent").innerHTML = "";
}

document.addEventListener("DOMContentLoaded", init);
