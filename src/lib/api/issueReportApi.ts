const API_URL = process.env.NEXT_PUBLIC_API_URL;

async function readJson(res: Response) {
  const text = await res.text();
  if (!text) return { success: false, error: { message: `Request failed (HTTP ${res.status}).` } };
  try {
    return JSON.parse(text);
  } catch {
    return { success: false, error: { message: `Invalid server response (HTTP ${res.status}).` } };
  }
}

export async function submitIssueReport(form: FormData) {
  const res = await fetch(`${API_URL}/api/issue-reports`, {
    method: 'POST',
    credentials: 'include',
    body: form,
  });
  return readJson(res);
}

export async function fetchMyIssueReports() {
  const res = await fetch(`${API_URL}/api/issue-reports/mine`, { credentials: 'include', cache: 'no-store' });
  return readJson(res);
}

export async function fetchAdminIssueReports() {
  const res = await fetch(`${API_URL}/api/issue-reports/admin`, { credentials: 'include', cache: 'no-store' });
  return readJson(res);
}

export async function updateIssueReportStatus(id: string, status: string) {
  const res = await fetch(`${API_URL}/api/issue-reports/admin/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });
  return readJson(res);
}
