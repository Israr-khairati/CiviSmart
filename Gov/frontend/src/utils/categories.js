/** Issue types as the API stores them, with their translation keys. */
export const CATEGORIES = [
  { value: 'Road', labelKey: 'dept_road' },
  { value: 'Electricity', labelKey: 'dept_electricity' },
  { value: 'Garbage', labelKey: 'dept_garbage' },
  { value: 'Sewage', labelKey: 'dept_sewage' },
  { value: 'Water Supply', labelKey: 'dept_water' },
  { value: 'Other Issue', labelKey: 'category_other' },
];

/** Translation keys for the fixed values the API returns. */
export const LABEL_KEYS = {
  ...Object.fromEntries(CATEGORIES.map(({ value, labelKey }) => [value, labelKey])),
  Pending: 'dashboard_status_pending',
  'In Progress': 'dashboard_status_inprogress',
  Resolved: 'dashboard_status_resolved',
  High: 'priority_high',
  Medium: 'priority_medium',
  Low: 'priority_low',
  're-raised': 're_raised',
};
