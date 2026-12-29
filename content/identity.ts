import type { Identity } from '../src/shared/contract';

/** Who you are. The name is also painted on the ship: run scripts/ship-stills.mjs after changing it. */
export const identity: Identity = {
  name: 'Varad More',
  role: 'Data analyst and engineering student',
  line: 'I clean messy data, work out what it says, and build the dashboards and tools that show it.',
  bio: [
    'I am a final-year Computer Engineering student at Sardar Patel Institute of Technology in Mumbai. I work mostly in Python, SQL and Power BI.',
    'My analysis projects start with a question someone could act on: why orders arrive late, why people leave a job, what a company is worth.',
    'I also build software around data: a personal finance dashboard, an assistant that answers questions from radio news, and a Windows app that turns a prompt into a playlist.',
  ],
  location: 'Mumbai, India',
  email: 'varad.more23@spit.ac.in',
};
