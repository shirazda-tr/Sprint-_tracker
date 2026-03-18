const SPRINT_LENGTH_DAYS = 21;
const MILLISECONDS_IN_DAY = 24 * 60 * 60 * 1000;
const MIN_SELECTABLE_SPRINT_NUMBER = 200;
const SPRINT_SELECT_HEADROOM = 200;
const MIN_SELECTABLE_MAX_SPRINT_NUMBER = 400;
const BASE_SPRINT_NUMBER = 219;
const BASE_SPRINT_START_UTC = Date.UTC(2026, 2, 9);

const dateInput = document.getElementById("selected-date");
const sprintSelect = document.getElementById("sprint-select");
const sprintNumberElement = document.getElementById("sprint-number");
const sprintRangeElement = document.getElementById("sprint-range");
const rangeStartInput = document.getElementById("range-start-date");
const rangeEndInput = document.getElementById("range-end-date");
const exportButton = document.getElementById("export-csv");
const exportStatusElement = document.getElementById("export-status");

function parseDateInput(value) {
  const [year, month, day] = value.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
}

function formatDate(utcTimestamp) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC"
  }).format(new Date(utcTimestamp));
}

function formatDateForInput(utcTimestamp) {
  const date = new Date(utcTimestamp);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function calculateSprint(dateValue) {
  const selectedUtc = parseDateInput(dateValue);
  const daysFromBase = Math.floor((selectedUtc - BASE_SPRINT_START_UTC) / MILLISECONDS_IN_DAY);
  const sprintOffset = Math.floor(daysFromBase / SPRINT_LENGTH_DAYS);
  return getSprintByNumber(BASE_SPRINT_NUMBER + sprintOffset);
}

function getSprintByNumber(sprintNumber) {
  const sprintOffset = sprintNumber - BASE_SPRINT_NUMBER;
  const sprintStart = BASE_SPRINT_START_UTC + sprintOffset * SPRINT_LENGTH_DAYS * MILLISECONDS_IN_DAY;
  const sprintEnd = sprintStart + (SPRINT_LENGTH_DAYS - 1) * MILLISECONDS_IN_DAY;

  return {
    sprintNumber,
    sprintStart,
    sprintEnd
  };
}

function getSprintsInRange(startValue, endValue) {
  const startUtc = parseDateInput(startValue);
  const endUtc = parseDateInput(endValue);
  const firstSprint = calculateSprint(startValue);
  const lastSprint = calculateSprint(endValue);
  const sprints = [];

  for (let sprintNumber = firstSprint.sprintNumber; sprintNumber <= lastSprint.sprintNumber; sprintNumber += 1) {
    const { sprintStart, sprintEnd } = getSprintByNumber(sprintNumber);

    if (sprintEnd < startUtc || sprintStart > endUtc) {
      continue;
    }

    sprints.push({
      sprintNumber,
      sprintStart,
      sprintEnd
    });
  }

  return sprints;
}

function buildSprintCsv(sprints) {
  const rows = [
    ["sprint_number", "sprint_start", "sprint_end"]
  ];

  for (const sprint of sprints) {
    rows.push([
      String(sprint.sprintNumber),
      formatDateForInput(sprint.sprintStart),
      formatDateForInput(sprint.sprintEnd)
    ]);
  }

  return rows.map((row) => row.join(",")).join("\r\n");
}

function downloadCsv(filename, content) {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;
  link.click();

  URL.revokeObjectURL(url);
}

function updateExportStatus(message, isError = false) {
  exportStatusElement.textContent = message;
  exportStatusElement.classList.toggle("is-error", isError);
}

function updateExportControls() {
  const startValue = rangeStartInput.value;
  const endValue = rangeEndInput.value;

  if (!startValue || !endValue) {
    exportButton.disabled = true;
    updateExportStatus("Pick a range to download sprint numbers and date ranges.");
    return;
  }

  if (startValue > endValue) {
    exportButton.disabled = true;
    updateExportStatus("Start date must be on or before the end date.", true);
    return;
  }

  const sprints = getSprintsInRange(startValue, endValue);
  exportButton.disabled = false;
  updateExportStatus(`${sprints.length} sprint${sprints.length === 1 ? "" : "s"} ready to export.`);
}

function updateSprintResult(dateValue) {
  if (!dateValue) {
    sprintNumberElement.textContent = "-";
    sprintRangeElement.textContent = "Select a date to calculate the sprint.";
    sprintSelect.value = "";
    return;
  }

  const sprint = calculateSprint(dateValue);
  sprintNumberElement.textContent = String(sprint.sprintNumber);
  sprintRangeElement.textContent = `${formatDate(sprint.sprintStart)} - ${formatDate(sprint.sprintEnd)}`;
  sprintSelect.value = String(sprint.sprintNumber);
}

function populateSprintSelect() {
  const currentSprintNumber = calculateSprint(getTodayAsInputValue()).sprintNumber;
  const maxSelectableSprintNumber = Math.max(
    currentSprintNumber + SPRINT_SELECT_HEADROOM,
    MIN_SELECTABLE_MAX_SPRINT_NUMBER
  );
  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = "Select a sprint";
  placeholder.disabled = true;
  sprintSelect.append(placeholder);

  for (let sprintNumber = MIN_SELECTABLE_SPRINT_NUMBER; sprintNumber <= maxSelectableSprintNumber; sprintNumber += 1) {
    const option = document.createElement("option");
    option.value = String(sprintNumber);
    option.textContent = `Sprint ${sprintNumber}`;
    sprintSelect.append(option);
  }
}

function getTodayAsInputValue() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function setInitialExportRange(dateValue) {
  const sprint = calculateSprint(dateValue);
  rangeStartInput.value = formatDateForInput(sprint.sprintStart);
  rangeEndInput.value = formatDateForInput(sprint.sprintEnd);
  updateExportControls();
}

dateInput.addEventListener("input", (event) => {
  updateSprintResult(event.target.value);
});

sprintSelect.addEventListener("input", (event) => {
  const sprintNumber = Number(event.target.value);

  if (!sprintNumber) {
    return;
  }

  const sprint = getSprintByNumber(sprintNumber);
  dateInput.value = formatDateForInput(sprint.sprintStart);
  updateSprintResult(dateInput.value);
});

rangeStartInput.addEventListener("input", updateExportControls);
rangeEndInput.addEventListener("input", updateExportControls);

exportButton.addEventListener("click", () => {
  const startValue = rangeStartInput.value;
  const endValue = rangeEndInput.value;

  if (!startValue || !endValue || startValue > endValue) {
    updateExportControls();
    return;
  }

  const sprints = getSprintsInRange(startValue, endValue);
  const csvContent = buildSprintCsv(sprints);
  const filename = `sprints-${startValue}-to-${endValue}.csv`;

  downloadCsv(filename, csvContent);
  updateExportStatus(`Downloaded ${sprints.length} sprint${sprints.length === 1 ? "" : "s"} to ${filename}.`);
});

populateSprintSelect();
dateInput.value = getTodayAsInputValue();
updateSprintResult(dateInput.value);
setInitialExportRange(dateInput.value);
