import type { Skill } from '../src/shared/contract';

/**
 * Up to eight skills: the equipment drawer has eight tools, matched by position.
 * `projects` holds slugs from content/projects.ts and decides which marks light on the star finder.
 */
export const skills: Skill[] = [
  { id: 'python', name: 'Python', note: 'pandas and NumPy for analysis, FastAPI for services.', projects: ['supply-chain-kpi-tracker', 'hr-analytics-dashboard', 'vani-stream'] },
  { id: 'sql', name: 'SQL', note: 'PostgreSQL and SQLite: schemas, queries and row-level security.', projects: ['ledger', 'vani-stream'] },
  { id: 'power-bi', name: 'Power BI and DAX', note: 'Multi-page reports with slicers, drill-through and measures.', projects: ['supply-chain-kpi-tracker', 'hr-analytics-dashboard', 'live-dashboards'] },
  { id: 'excel', name: 'Excel and VBA', note: 'Financial models, scenario tables and macros.', projects: ['dcf-valuation'] },
  { id: 'cleaning', name: 'Data cleaning and ETL', note: 'Dates, duplicates, missing values and invalid records, before any chart.', projects: ['supply-chain-kpi-tracker', 'hr-analytics-dashboard', 'dcf-valuation', 'ledger'] },
  { id: 'visualisation', name: 'Data visualisation', note: 'Matplotlib, Seaborn, Plotly, Tableau and D3.js.', projects: ['supply-chain-kpi-tracker', 'hr-analytics-dashboard', 'live-dashboards', 'ledger'] },
  { id: 'language-models', name: 'Machine learning and NLP', note: 'scikit-learn, embeddings, semantic search and retrieval for language models.', projects: ['vani-stream', 'needle', 'fallacy-sparring-partner'] },
  { id: 'web', name: 'Web development', note: 'TypeScript, React and Node.js.', projects: ['ledger', 'fallacy-sparring-partner', 'auction-system'] },
];
