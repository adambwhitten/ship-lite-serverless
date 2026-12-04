/**
 * The project kit's questions in the New Project form: whose name goes on the
 * work, which GitHub it belongs to, and what the project is about. All
 * optional; anything left blank is written as "Needs verification."
 */

import { ChevronIcon } from '@/components/icons';
import type { KitAnswers } from '../../lib/projectKit';

interface ProjectSetupFieldsProps {
  answers: KitAnswers;
  githubOwners: string[];
  onChange: (key: keyof KitAnswers, value: string) => void;
}

const ABOUT_FIELDS: { key: keyof KitAnswers; label: string; placeholder: string }[] = [
  { key: 'client', label: 'Client', placeholder: 'Who is this for?' },
  { key: 'summary', label: "What we're building", placeholder: 'A sentence or two' },
  { key: 'people', label: "Who's on it", placeholder: 'Adam, Emily' },
  { key: 'figmaUrl', label: 'Figma', placeholder: 'Link' },
  { key: 'asanaUrl', label: 'Asana', placeholder: 'Link' },
  { key: 'sanityUrl', label: 'Sanity Studio', placeholder: 'Link' },
  { key: 'vercelUrl', label: 'Vercel', placeholder: 'Link' },
];

export function ProjectSetupFields({ answers, githubOwners, onChange }: ProjectSetupFieldsProps) {
  const owner = answers.githubOwner ?? '';
  const owners = owner && !githubOwners.includes(owner) ? [owner, ...githubOwners] : githubOwners;

  return (
    <>
      <div className="project-setup-row">
        <label>
          Your name
          <input
            type="text"
            value={answers.person ?? ''}
            onChange={(e) => onChange('person', e.target.value)}
            placeholder="Adam"
            autoComplete="off"
          />
        </label>
        <label>
          GitHub
          <span className="project-setup-select-shell">
            <select
              className="project-setup-select"
              value={owner}
              onChange={(e) => onChange('githubOwner', e.target.value)}
            >
              {owners.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
              <option value="">No GitHub</option>
            </select>
            <ChevronIcon size={12} className="project-setup-select-chevron" />
          </span>
        </label>
      </div>

      <div className="project-setup-about-fields">
        {ABOUT_FIELDS.map(({ key, label, placeholder }) => (
          <label key={key}>
            {label}
            <input
              type="text"
              value={answers[key] ?? ''}
              onChange={(e) => onChange(key, e.target.value)}
              placeholder={placeholder}
              autoComplete="off"
            />
          </label>
        ))}
      </div>
    </>
  );
}
