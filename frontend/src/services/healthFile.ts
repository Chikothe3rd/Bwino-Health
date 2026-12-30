import { API_BASE_URL } from '../config/api';

/** Health documents are private, so they are fetched with the user's sign-in. */
export async function openHealthFile(recordId: string) {
  // Opened before the download: browsers block windows opened later.
  const tab = window.open('', '_blank');
  try {
    const res = await fetch(`${API_BASE_URL}/health-vault/files/${recordId}`, {
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
    });
    if (!res.ok) throw new Error('This document could not be opened.');
    const url = URL.createObjectURL(await res.blob());
    if (tab) tab.location.href = url;
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (err) {
    tab?.close();
    alert(err instanceof Error ? err.message : 'This document could not be opened.');
  }
}
