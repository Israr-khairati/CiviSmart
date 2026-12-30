import { useCallback, useEffect, useRef, useState } from 'react';
import api from '../config/api';

const PAGE_SIZE = 25;
const EMPTY = { items: [], total: 0, totalPages: 1, counts: { total: 0, Pending: 0, 'In Progress': 0, Resolved: 0 } };

/** Complaints for staff, filtered and paged by the server. `date` is YYYY-MM-DD in the viewer's time zone. */
export function useComplaintQueue({ enabled, status, category, priority, date, page }) {
  const [data, setData] = useState(EMPTY);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const latest = useRef(0);

  const reload = useCallback(async () => {
    if (!enabled) return;
    const request = (latest.current += 1);
    const params = { paginated: true, limit: PAGE_SIZE, page };
    if (status !== 'All') params.status = status;
    if (category && category !== 'All') params.category = category;
    if (priority !== 'All') params.priority = priority;
    if (date) {
      const start = new Date(`${date}T00:00:00`);
      const end = new Date(start);
      end.setDate(end.getDate() + 1);
      params.startDate = start.toISOString();
      params.endDate = new Date(end - 1).toISOString();
    }
    try {
      const response = await api.get('/api/complaints/admin/all', { params });
      if (request !== latest.current) return; // A newer filter was chosen meanwhile
      setData({ ...EMPTY, ...response.data });
      setFailed(false);
    } catch (_error) {
      if (request === latest.current) setFailed(true);
    } finally {
      if (request === latest.current) setLoaded(true);
    }
  }, [enabled, status, category, priority, date, page]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { ...data, loaded, failed, reload };
}

/** Map positions of every complaint this member of staff may see. */
export function useComplaintMap(enabled) {
  const [points, setPoints] = useState([]);
  const reload = useCallback(async () => {
    if (!enabled) return;
    try {
      setPoints((await api.get('/api/complaints/admin/map')).data);
    } catch (_error) {
      // The list still works without the map
    }
  }, [enabled]);
  useEffect(() => {
    reload();
  }, [reload]);
  return { points, reload };
}
