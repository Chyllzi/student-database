const API_URL = "https://script.google.com/macros/s/AKfycbwR8LPkqbeZP1B-R90nxhqINhrdmzrv1nN5kjQtHnvdSl6_MXj89Vo0uEu0t87O9caDeA/exec";

const form = document.getElementById("studentForm");
const studentId = document.getElementById("studentId");
const studentName = document.getElementById("studentName");
const studentCourse = document.getElementById("studentCourse");
const nameError = document.getElementById("nameError");
const courseError = document.getElementById("courseError");
const saveBtn = document.getElementById("saveBtn");
const cancelBtn = document.getElementById("cancelBtn");
const refreshBtn = document.getElementById("refreshBtn");
const searchInput = document.getElementById("searchInput");
const tableBody = document.getElementById("studentTableBody");
const recordCount = document.getElementById("recordCount");
const statusMessage = document.getElementById("statusMessage");

let students = [];

function apiConfigured() {
  return API_URL && !API_URL.includes("PASTE_YOUR");
}

function showStatus(message, type = "success") {
  statusMessage.textContent = message;
  statusMessage.className = `status ${type === "success" ? "success" : "error-status"}`;

  setTimeout(() => {
    statusMessage.className = "status hidden";
  }, 3500);
}

function setLoading(isLoading) {
  saveBtn.disabled = isLoading;
  refreshBtn.disabled = isLoading;
  saveBtn.textContent = isLoading
    ? "Please wait..."
    : studentId.value
      ? "Update Student"
      : "Add Student";
}

function validateForm() {
  let valid = true;
  const name = studentName.value.trim();
  const course = studentCourse.value.trim();

  nameError.textContent = "";
  courseError.textContent = "";

  if (!name) {
    nameError.textContent = "Student name is required.";
    valid = false;
  } else if (name.length < 2) {
    nameError.textContent = "Name must contain at least 2 characters.";
    valid = false;
  }

  if (!course) {
    courseError.textContent = "Course is required.";
    valid = false;
  }

  return valid;
}

function resetForm() {
  form.reset();
  studentId.value = "";
  saveBtn.textContent = "Add Student";
  cancelBtn.classList.add("hidden");
  nameError.textContent = "";
  courseError.textContent = "";
}

function renderStudents(list = students) {
  tableBody.innerHTML = "";
  recordCount.textContent = `${list.length} ${list.length === 1 ? "record" : "records"}`;

  if (!list.length) {
    tableBody.innerHTML = '<tr><td colspan="4" class="empty">No student records found.</td></tr>';
    return;
  }

  list.forEach((student) => {
    const row = document.createElement("tr");

    row.innerHTML = `
      <td>${escapeHtml(String(student.id))}</td>
      <td>${escapeHtml(student.name)}</td>
      <td>${escapeHtml(student.course)}</td>
      <td>
        <div class="row-actions">
          <button class="small" data-action="edit" data-id="${student.id}">Edit</button>
          <button class="small danger" data-action="delete" data-id="${student.id}">Delete</button>
        </div>
      </td>
    `;

    tableBody.appendChild(row);
  });
}

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

async function sendRequest(action, payload = {}) {
  if (!apiConfigured()) {
    throw new Error("Open script.js and paste your deployed Google Apps Script Web App URL into API_URL.");
  }

  const response = await fetch(API_URL, {
    method: "POST",
    redirect: "follow",
    headers: {
      "Content-Type": "text/plain;charset=utf-8"
    },
    body: JSON.stringify({ action, ...payload })
  });

  const data = await response.json();

  if (!data.success) {
    throw new Error(data.message || "The request failed.");
  }

  return data;
}

async function loadStudents() {
  tableBody.innerHTML = '<tr><td colspan="4" class="empty">Loading records...</td></tr>';
  setLoading(true);

  try {
    const result = await sendRequest("read");
    students = Array.isArray(result.data) ? result.data : [];
    applySearch();
  } catch (error) {
    students = [];
    renderStudents();
    showStatus(error.message, "error");
  } finally {
    setLoading(false);
  }
}

async function saveStudent(event) {
  event.preventDefault();

  if (!validateForm()) return;

  const id = studentId.value;
  const payload = {
    name: studentName.value.trim(),
    course: studentCourse.value.trim()
  };

  setLoading(true);

  try {
    if (id) {
      await sendRequest("update", { id: Number(id), ...payload });
      showStatus("Student record updated successfully.");
    } else {
      await sendRequest("create", payload);
      showStatus("Student record added successfully.");
    }

    resetForm();
    await loadStudents();
  } catch (error) {
    showStatus(error.message, "error");
  } finally {
    setLoading(false);
  }
}

function editStudent(id) {
  const student = students.find((item) => Number(item.id) === Number(id));
  if (!student) return;

  studentId.value = student.id;
  studentName.value = student.name;
  studentCourse.value = student.course;
  saveBtn.textContent = "Update Student";
  cancelBtn.classList.remove("hidden");
  studentName.focus();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function deleteStudent(id) {
  const student = students.find((item) => Number(item.id) === Number(id));
  if (!student) return;

  const confirmed = confirm(`Delete ${student.name}'s record?`);
  if (!confirmed) return;

  setLoading(true);

  try {
    await sendRequest("delete", { id: Number(id) });
    showStatus("Student record deleted successfully.");
    await loadStudents();
  } catch (error) {
    showStatus(error.message, "error");
  } finally {
    setLoading(false);
  }
}

function applySearch() {
  const keyword = searchInput.value.trim().toLowerCase();

  if (!keyword) {
    renderStudents(students);
    return;
  }

  const filtered = students.filter((student) =>
    String(student.id).includes(keyword) ||
    student.name.toLowerCase().includes(keyword) ||
    student.course.toLowerCase().includes(keyword)
  );

  renderStudents(filtered);
}

form.addEventListener("submit", saveStudent);
cancelBtn.addEventListener("click", resetForm);
refreshBtn.addEventListener("click", loadStudents);
searchInput.addEventListener("input", applySearch);

tableBody.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const id = Number(button.dataset.id);

  if (button.dataset.action === "edit") editStudent(id);
  if (button.dataset.action === "delete") deleteStudent(id);
});

loadStudents();
