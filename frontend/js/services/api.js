/**
 * Centralized API client wrapper for FitWise.
 * Enforces X-Requested-With header, credentials, and error envelope parsing.
 */
export async function apiRequest(url, options = {}) {
  const headers = {
    "Content-Type": "application/json",
    "X-Requested-With": "fitwise",
    ...(options.headers || {}),
  };

  const config = {
    ...options,
    headers,
    credentials: "same-origin",
  };

  const response = await fetch(url, config);

  let data;
  try {
    data = await response.json();
  } catch (err) {
    data = null;
  }

  if (!response.ok) {
    const error = data?.error || {
      code: "server_error",
      message: `Request failed with status ${response.status}`,
    };

    if (response.status === 401) {
      const currentPath = window.location.pathname.split("/").pop();
      if (currentPath && currentPath !== "login.html" && currentPath !== "register.html") {
        window.location.href = `/login.html?return=${encodeURIComponent(window.location.pathname)}`;
      }
    }

    const errObj = new Error(error.message);
    errObj.code = error.code;
    errObj.fields = error.fields;
    errObj.status = response.status;
    throw errObj;
  }

  return data;
}

export async function getCurrentUser() {
  try {
    return await apiRequest("/api/auth/me");
  } catch {
    return null;
  }
}

export async function logoutUser() {
  await apiRequest("/api/auth/logout", { method: "POST" });
  window.location.href = "/login.html";
}

