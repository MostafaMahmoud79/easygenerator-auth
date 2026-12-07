import { passwordChecks } from '../lib/validation';

/** Live feedback under the password field; purely advisory, not the validator. */
export function PasswordChecklist({ password }: { password: string }) {
  const checks = passwordChecks(password);

  return (
    <ul className="checklist" aria-label="Password requirements">
      {checks.map((check) => (
        <li
          key={check.id}
          className={check.met ? 'checklist__item checklist__item--met' : 'checklist__item'}
        >
          <span className="checklist__mark" aria-hidden="true">
            {check.met ? '✓' : '•'}
          </span>
          <span>{check.label}</span>
          <span className="visually-hidden">{check.met ? ' (met)' : ' (not met yet)'}</span>
        </li>
      ))}
    </ul>
  );
}
