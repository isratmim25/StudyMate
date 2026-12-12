const $ = (id) => document.getElementById(id);

const form = $("activityForm");
const nameInput = $("activityName");
const categoryInput = $("activityCategory");
const dateInput = $("activityDate");
const notesInput = $("activityNotes");
const list = $("activityList");
const today = dateKey(new Date());

let currentFilter = "Today";
let chart = null;
let toastTimer;
let activities = loadActivities();

function dateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function loadActivities() {
  try {
    const saved = JSON.parse(localStorage.getItem("lifetrack-activities") || "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function saveActivities() {
  localStorage.setItem("lifetrack-activities", JSON.stringify(activities));
}

$("todayDate").textContent = new Date().toLocaleDateString("en-US", {
  weekday: "short", month: "short", day: "numeric", year: "numeric"
});
$("todayLabel").textContent = new Date().toLocaleDateString("en-US", {
  weekday: "long", month: "long", day: "numeric"
}).toUpperCase();
dateInput.value = today;

$("jumpToForm").addEventListener("click", () => {
  $("addActivity").scrollIntoView({ behavior: "smooth", block: "center" });
  nameInput.focus({ preventScroll: true });
});

document.querySelectorAll(".filter-btn").forEach(button => {
  button.addEventListener("click", () => {
    currentFilter = button.dataset.filter;
    document.querySelectorAll(".filter-btn").forEach(item => item.classList.toggle("active", item === button));
    renderActivities();
  });
});

document.querySelectorAll(".nav-link").forEach(link => {
  link.addEventListener("click", () => {
    document.querySelectorAll(".nav-link").forEach(item => item.classList.toggle("active", item === link));
  });
});

form.addEventListener("submit", event => {
  event.preventDefault();
  const name = nameInput.value.trim();
  if (!name || !dateInput.value) return;

  activities.push({
    id: (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`),
    name,
    category: categoryInput.value,
    date: dateInput.value,
    notes: notesInput.value.trim(),
    completed: false,
    createdAt: new Date().toISOString()
  });

  saveActivities();
  renderAll();
  form.reset();
  dateInput.value = today;
  categoryInput.value = "Academic";
  showToast("Activity added to your plan!");
});

function filteredActivities() {
  const sorted = [...activities].sort((a, b) => a.date.localeCompare(b.date));
  if (currentFilter === "Today") return sorted.filter(item => item.date === today);
  if (currentFilter === "Academic" || currentFilter === "Personal") {
    return sorted.filter(item => item.category === currentFilter);
  }
  return sorted;
}

function renderActivities() {
  const shown = filteredActivities();
  $("listCount").textContent = `${shown.length} ${shown.length === 1 ? "item" : "items"}`;
  list.replaceChildren();

  if (!shown.length) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = currentFilter === "Today"
      ? "Your day is a blank page. Add an activity to get started ✦"
      : "No activities here yet. Add one using the form ✦";
    list.appendChild(empty);
    return;
  }

  shown.forEach(activity => {
    const row = document.createElement("div");
    row.className = "activity-item";
    if (activity.completed) row.classList.add("done");

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "activity-check";
    checkbox.checked = activity.completed;
    checkbox.setAttribute("aria-label", `Mark ${activity.name} completed`);
    checkbox.addEventListener("change", () => {
      activity.completed = checkbox.checked;
      saveActivities();
      renderAll();
      showToast(activity.completed ? "Nice work — activity completed!" : "Activity marked as not completed.");
    });

    const details = document.createElement("div");
    details.className = "activity-details";
    const title = document.createElement("p");
    title.textContent = activity.name;
    const meta = document.createElement("span");
    const dot = document.createElement("i");
    dot.className = `category-dot ${activity.category === "Personal" ? "personal-dot" : ""}`;
    meta.append(dot, document.createTextNode(`${activity.category} · ${formatDate(activity.date)}`));
    if (activity.notes) {
      const note = document.createElement("span");
      note.textContent = activity.notes;
      note.style.display = "block";
      note.style.marginTop = "5px";
      details.append(title, meta, note);
    } else {
      details.append(title, meta);
    }

    const remove = document.createElement("button");
    remove.className = "delete-btn";
    remove.textContent = "Delete";
    remove.setAttribute("aria-label", `Delete ${activity.name}`);
    remove.addEventListener("click", () => {
      activities = activities.filter(item => item.id !== activity.id);
      saveActivities();
      renderAll();
      showToast("Activity deleted.");
    });

    row.append(checkbox, details, remove);
    list.appendChild(row);
  });
}

function formatDate(value) {
  if (!value) return "No date";
  const [y, m, d] = value.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function renderStats() {
  const todays = activities.filter(item => item.date === today);
  const completed = todays.filter(item => item.completed).length;
  const academic = todays.filter(item => item.category === "Academic").length;
  const personal = todays.filter(item => item.category === "Personal").length;
  const progress = todays.length ? Math.round(completed / todays.length * 100) : 0;

  $("totalCount").textContent = todays.length;
  $("completedCount").textContent = completed;
  $("academicCount").textContent = academic;
  $("progressCount").innerHTML = `${progress}<span>%</span>`;
  $("progressFill").style.width = `${progress}%`;

  const total = activities.length;
  $("academicBreakCount").textContent = activities.filter(a => a.category === "Academic").length;
  $("personalBreakCount").textContent = activities.filter(a => a.category === "Personal").length;
  $("academicBreakText").textContent = `${activities.filter(a => a.category === "Academic").length} activities`;
  $("personalBreakText").textContent = `${activities.filter(a => a.category === "Personal").length} activities`;
  $("academicBar").style.width = `${total ? activities.filter(a => a.category === "Academic").length / total * 100 : 0}%`;
  $("personalBar").style.width = `${total ? activities.filter(a => a.category === "Personal").length / total * 100 : 0}%`;
}

function renderChart() {
  if (typeof Chart === "undefined") return;
  const labels = [];
  const values = [];
  for (let i = 6; i >= 0; i--) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    const key = dateKey(date);
    labels.push(date.toLocaleDateString("en-US", { weekday: "short" }));
    values.push(activities.filter(item => item.date === key && item.completed).length);
  }

  const context = $("weeklyChart");
  if (chart) {
    chart.data.labels = labels;
    chart.data.datasets[0].data = values;
    chart.update();
    return;
  }

  chart = new Chart(context, {
    type: "bar",
    data: {
      labels,
      datasets: [{
        label: "Completed activities",
        data: values,
        backgroundColor: ["#d9d4ff", "#c8c0ff", "#b8adff", "#a79af9", "#9588ee", "#8173e2", "#6f61d8"],
        borderRadius: 7,
        borderSkipped: false,
        maxBarThickness: 32
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: { backgroundColor: "#24223d", padding: 10, displayColors: false }
      },
      scales: {
        x: { grid: { display: false }, border: { display: false }, ticks: { color: "#999bb0", font: { family: "DM Sans" } } },
        y: { beginAtZero: true, border: { display: false, dash: [3, 4] }, grid: { color: "#f0eff6" }, ticks: { precision: 0, stepSize: 1, color: "#999bb0" } }
      }
    }
  });
}

function renderAll() {
  renderStats();
  renderActivities();
  renderChart();
}

function showToast(message) {
  const toast = $("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2400);
}

renderAll();
