import type { LogEntry } from '../src/shared/contract';

/**
 * Education, roles, awards and certifications. Newest first within each tab.
 * Dates are 'YYYY' or 'YYYY-MM'. Leave `end` out for a single date; use end: 'present' for something ongoing.
 * `projects` holds slugs from content/projects.ts. A tab with no entries is not shown.
 */
export const log: LogEntry[] = [
  { id: 'edu-spit', tab: 'education', title: 'B.Tech in Computer Engineering', org: 'Sardar Patel Institute of Technology, Mumbai', start: '2023-08', end: '2027-05', detail: 'CGPA 7.42, graduating in May 2027. Coursework includes databases, data structures, statistics, probability, data visualisation and business intelligence.', projects: ['vani-stream'] },
  { id: 'edu-hsc', tab: 'education', title: 'HSC, Maharashtra State Board', org: 'Private High School and Junior College, Kolhapur', start: '2020', end: '2022', detail: '87.33%' },
  { id: 'edu-ssc', tab: 'education', title: 'SSC, CBSE', org: 'Podar International School, Kolhapur', start: '2019', end: '2020', detail: '94%' },

  { id: 'role-spark', tab: 'roles', title: 'Senior Correspondent', org: 'SPark, college event organising committee', start: '2023-09', end: '2025-05', detail: 'Planned and ran technical and cultural events with teams across departments, looking after venues, schedules and budgets.' },

  { id: 'cert-supply-chain', tab: 'certifications', title: 'Introduction to Supply Chain Analytics using Microsoft Excel', org: 'Udemy, The Manufacturing Academy', start: '2026-11', detail: '6 hours, taught by Ray Harkins.', url: 'https://ude.my/UC-9cee99c7-fba6-4df2-9724-07fd774bf341' },
  { id: 'cert-fsa', tab: 'certifications', title: 'Financial Statement Analysis', org: 'Udemy', start: '2026-10', detail: '4.5 hours, taught by Eric Knight, DBA, CPA.', url: 'https://ude.my/UC-84ee6619-dddf-4ffb-b623-509979603612' },
  { id: 'cert-fsa-master', tab: 'certifications', title: 'Financial Statement Analysis: Master the Financial Statements', org: 'Udemy, Wisdify', start: '2026-09', detail: '3.5 hours.', url: 'https://ude.my/UC-11c039fb-963d-4378-9e86-eeef26f84d97' },
  { id: 'cert-excel', tab: 'certifications', title: 'Microsoft Excel: Excel from Beginner to Advanced 2026', org: 'Udemy, Kyle Pew and Office Newb', start: '2026-09', detail: '23 hours.', url: 'https://ude.my/UC-7cf59378-7c03-4935-90b1-30fdf41fba6c' },
  { id: 'cert-excel-beginners', tab: 'certifications', title: 'Excel for Beginners', org: 'Great Learning', start: '2026-07', url: 'https://www.mygreatlearning.com/certificate/QCDXKNZS' },
];
