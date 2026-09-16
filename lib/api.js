// Guard: fail loudly if the API base URL is not configured rather than
// silently making requests to "undefined/api/..." which produces confusing
// non-JSON responses that mask the real misconfiguration.
const BASE = process.env.NEXT_PUBLIC_API_URL;
if (!BASE) {
  throw new Error(
    "[api] NEXT_PUBLIC_API_URL is not set. " +
    "Add it to .env.local: NEXT_PUBLIC_API_URL=http://localhost:4000"
  );
}

async function request(path, { token, ...options } = {}) {
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  if (token) {
    // session.accessToken is always a signed JWT string produced by encode()
    // in the NextAuth session callback. Guard against accidental object passing
    // so misconfigurations surface as a clear error instead of a silent 401.
    if (typeof token !== "string") {
      throw new Error(
        `[api] Authorization token must be a signed JWT string, got: ${typeof token}. ` +
        "Ensure you are passing session.accessToken, not the session object itself."
      );
    }
    headers["Authorization"] = `Bearer ${token}`;
  }
  const res = await fetch(`${BASE}${path}`, { ...options, headers });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `Request failed with status ${res.status}`);
  }
  return res.json();
}

// ── Stats ──────────────────────────────────────────────────────────────────
export const fetchStats = (token) =>
  request("/api/stats", { token });

// ── Batches ────────────────────────────────────────────────────────────────
export const fetchBatches = (filter, token) =>
  request(`/api/batches${filter ? `?status=${filter}` : ""}`, { token });

export const createBatch = (data, token) =>
  request("/api/batches", { method: "POST", body: JSON.stringify(data), token });

export const updateBatch = (id, data, token) =>
  request(`/api/batches/${id}`, { method: "PUT", body: JSON.stringify(data), token });

export const deleteBatch = (id, token) =>
  request(`/api/batches/${id}`, { method: "DELETE", token });

// ── Students ───────────────────────────────────────────────────────────────
export const fetchStudents = (batchId, options, token) => {
  const params = new URLSearchParams({ batchId });
  if (options?.activeOnly) params.set("activeOnly", "1");
  return request(`/api/students?${params}`, { token });
};

export const createStudent = (data, token) =>
  request("/api/students", { method: "POST", body: JSON.stringify(data), token });

export const updateStudent = (id, data, token) =>
  request(`/api/students/${id}`, { method: "PUT", body: JSON.stringify(data), token });

export const uploadStudentPhoto = (id, formData, token) => {
  // multipart — no Content-Type header (browser sets multipart boundary)
  return fetch(`${BASE}/api/students/${id}/photo`, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData,
  }).then(async (res) => {
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      throw new Error(d.error || "Upload failed");
    }
    return res.json();
  });
};

export const deleteStudentPhoto = (id, token) =>
  request(`/api/students/${id}/photo`, { method: "DELETE", token });

// ── Teachers ───────────────────────────────────────────────────────────────
export const fetchTeachers = (token) =>
  request("/api/teachers", { token });

export const createTeacher = (data, token) =>
  request("/api/teachers", { method: "POST", body: JSON.stringify(data), token });

export const updateTeacher = (id, data, token) =>
  request(`/api/teachers/${id}`, { method: "PUT", body: JSON.stringify(data), token });

export const deleteTeacher = (id, token) =>
  request(`/api/teachers/${id}`, { method: "DELETE", token });

export const uploadTeacherPhoto = (id, formData, token) => {
  // multipart — no Content-Type header (browser sets multipart boundary)
  return fetch(`${BASE}/api/teachers/${id}/picture`, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData,
  }).then(async (res) => {
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      throw new Error(d.error || "Upload failed");
    }
    return res.json();
  });
};

export const deleteTeacherPhoto = (id, token) =>
  request(`/api/teachers/${id}/picture`, { method: "DELETE", token });

// ── Attendance ─────────────────────────────────────────────────────────────
export const fetchAttendance = (batchId, date, token, studentIds = null) => {
  const params = new URLSearchParams({ date });
  if (studentIds && studentIds.length > 0) {
    params.set("studentIds", studentIds.join(","));
  } else {
    params.set("batchId", batchId);
  }
  return request(`/api/attendance?${params}`, { token });
};

export const submitAttendance = (data, token) =>
  request("/api/attendance", { method: "POST", body: JSON.stringify(data), token });

export const fetchAttendanceReport = (batchId, from, to, token, studentIds = null) => {
  const params = new URLSearchParams({ from, to });
  if (studentIds && studentIds.length > 0) {
    params.set("studentIds", studentIds.join(","));
  } else {
    params.set("batchId", batchId);
  }
  return request(`/api/attendance/report?${params}`, { token });
};

// ── Fees ───────────────────────────────────────────────────────────────────
export const fetchFees = (batchId, token, studentIds = null) => {
  const params = new URLSearchParams();
  if (studentIds && studentIds.length > 0) {
    params.set("studentIds", studentIds.join(","));
  } else {
    params.set("batchId", batchId);
  }
  return request(`/api/fees?${params}`, { token });
};

export const upsertFee = (data, token) =>
  request("/api/fees", { method: "POST", body: JSON.stringify(data), token });

// ── Auth / Teacher self ────────────────────────────────────────────────────
export const sendForgotPasswordOtp = (email) =>
  request("/api/auth/forgot-password", { method: "POST", body: JSON.stringify({ email }) });

export const resetPassword = (email, otp, newPassword) =>
  request("/api/auth/forgot-password", {
    method: "POST",
    body: JSON.stringify({ email, otp, newPassword }),
  });

export const fetchCurrentTeacher = (token) =>
  request("/api/teacher/me", { token });

export const changePassword = (currentPassword, newPassword, token) =>
  request("/api/teacher/change-password", {
    method: "POST",
    body: JSON.stringify({ currentPassword, newPassword }),
    token,
  });

// ── Notifications ──────────────────────────────────────────────────────────

/**
 * Fetch notifications visible to the caller.
 * @param {object} params  - { page, limit, search, sort }
 * @param {string} token
 */
export const fetchNotifications = (params = {}, token) => {
  const qs = new URLSearchParams();
  if (params.page)   qs.set("page",   String(params.page));
  if (params.limit)  qs.set("limit",  String(params.limit));
  if (params.search) qs.set("search", params.search);
  if (params.sort)   qs.set("sort",   params.sort);
  return request(`/api/notifications?${qs}`, { token });
};

/** Fetch a single notification by ID. */
export const fetchNotification = (id, token) =>
  request(`/api/notifications/${String(id)}`, { token });

/** Create a new notification (admin only). */
export const createNotification = (data, token) =>
  request("/api/notifications", {
    method: "POST",
    body: JSON.stringify(data),
    token,
  });

/** Update a notification (admin only). */
export const updateNotification = (id, data, token) =>
  request(`/api/notifications/${String(id)}`, {
    method: "PUT",
    body: JSON.stringify(data),
    token,
  });

/** Delete a notification (admin only). */
export const deleteNotification = (id, token) =>
  request(`/api/notifications/${String(id)}`, { method: "DELETE", token });

// ── Teacher Salary ─────────────────────────────────────────────────────────

/** Admin: fetch all salary records, optionally filtered by month or teacherId */
export const fetchTeacherSalaries = (params = {}, token) => {
  const qs = new URLSearchParams();
  if (params.month)     qs.set("month",     params.month);
  if (params.teacherId) qs.set("teacherId", params.teacherId);
  return request(`/api/teacher-salary?${qs}`, { token });
};

/** Admin: upsert a salary record for a teacher+month */
export const upsertTeacherSalary = (data, token) =>
  request("/api/teacher-salary", { method: "POST", body: JSON.stringify(data), token });

// ── Teacher Attendance ─────────────────────────────────────────────────────

/** Admin: fetch attendance records (filter by date and/or teacherId)
 *  Teacher: fetches only their own records */
export const fetchTeacherAttendance = (params = {}, token) => {
  const qs = new URLSearchParams();
  if (params.date)      qs.set("date",      params.date);
  if (params.teacherId) qs.set("teacherId", params.teacherId);
  return request(`/api/teacher-attendance?${qs}`, { token });
};

/** Mark / update teacher attendance for a date
 *  Teacher body: { date, status, note? }
 *  Admin body:   { date, teacherId, status, note? } */
export const submitTeacherAttendance = (data, token) =>
  request("/api/teacher-attendance", { method: "POST", body: JSON.stringify(data), token });

/** Fetch attendance report for a date range
 *  params: { from, to, teacherId? } */
export const fetchTeacherAttendanceReport = (params = {}, token) => {
  const qs = new URLSearchParams();
  qs.set("from", params.from);
  qs.set("to",   params.to);
  if (params.teacherId) qs.set("teacherId", params.teacherId);
  return request(`/api/teacher-attendance/report?${qs}`, { token });
};

// ── Financial Analytics ────────────────────────────────────────────────────

/**
 * Fetch all financial KPIs from the analytics endpoint.
 * Returns: { totalRevenue, yearlyRevenue, thisMonthCollected, thisWeekCollected,
 *            todayCollected, collectionRate, yoyGrowth, totalExpected,
 *            totalPending, monthlyBreakdown, batchBreakdown, ... }
 */
export const fetchAnalytics = (token) =>
  request("/api/analytics", { token });

// ── Sessions / Login Activity ──────────────────────────────────────────────

/**
 * Fetch all login sessions for the current user.
 * Admin can optionally pass userId to query another user's sessions.
 *
 * @param {string} token
 * @param {string} [userId] — admin only, to query a specific user
 * @returns {Promise<{ sessions: Array }>}
 */
export const fetchSessions = (token, userId) => {
  const qs = userId ? `?userId=${encodeURIComponent(userId)}` : "";
  return request(`/api/sessions${qs}`, { token });
};

/**
 * Force-logout a specific session by its MongoDB _id.
 *
 * @param {string} sessionId  — UserSession._id
 * @param {string} token
 * @returns {Promise<{ success: boolean, message: string }>}
 */
export const forceLogoutSession = (sessionId, token) =>
  request("/api/sessions", {
    method: "DELETE",
    body:   JSON.stringify({ sessionId }),
    token,
  });

/**
 * Admin-only: expire all idle sessions older than SESSION_IDLE_HOURS.
 *
 * @param {string} token
 * @returns {Promise<{ success: boolean, expired: number, message: string }>}
 */
export const cleanupSessions = (token) =>
  request("/api/sessions/cleanup", { method: "POST", token });

// ── ID Card Generator ──────────────────────────────────────────────────────

/**
 * Search students with their batch data for the ID card generator.
 * Admin only.
 *
 * @param {object} params — { q?, batchId?, ids? }
 * @param {string} token
 * @returns {Promise<Array<{ _id, name, phone, admissionDate, status, batch }>>}
 */
export const fetchIdCardStudents = (params = {}, token) => {
  const qs = new URLSearchParams();
  if (params.q)       qs.set("q",       params.q);
  if (params.batchId) qs.set("batchId", params.batchId);
  if (params.ids)     qs.set("ids",     params.ids);
  return request(`/api/id-card/students?${qs}`, { token });
};

/**
 * Search teachers/staff for the ID card generator.
 * Admin only.
 *
 * @param {object} params — { q?, ids? }
 * @param {string} token
 * @returns {Promise<Array<{ _id, name, email, phone, department, status, profilePicture, username }>>}
 */
export const fetchIdCardTeachers = (params = {}, token) => {
  const qs = new URLSearchParams();
  if (params.q)   qs.set("q",   params.q);
  if (params.ids) qs.set("ids", params.ids);
  return request(`/api/id-card/teachers?${qs}`, { token });
};

/**
 * Fetch a single settings value by key.
 *
 * @param {string} key   — e.g. "principalSignature"
 * @param {string} token
 * @returns {Promise<{ key: string, value: string | null }>}
 */
export const fetchSetting = (key, token) =>
  request(`/api/settings?key=${encodeURIComponent(key)}`, { token });

/**
 * Upsert a settings value.
 *
 * @param {string}      key    — e.g. "principalSignature"
 * @param {string|null} value  — base64 data URI, URL, or null to clear
 * @param {string}      token
 * @returns {Promise<{ key: string, value: string | null }>}
 */
export const updateSetting = (key, value, token) =>
  request("/api/settings", {
    method: "PUT",
    body:   JSON.stringify({ key, value }),
    token,
  });
