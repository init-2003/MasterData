import React from 'react';

// A box with a line under it. Its name sits in the box and moves up once there is something in
// it. `children` stand at the end of the line, as the button that shows a password does.
export function LineField({ id, label, problem, inputRef, multiline = false, required = false, children, ...input }) {
  const Control = multiline ? 'textarea' : 'input';
  return <div className={problem ? 'line-field has-problem' : 'line-field'}>
    <div className="line-box">
      {/* The blank placeholder lets the style sheet tell an empty box from a filled one. */}
      <Control id={id} ref={inputRef} placeholder=" " required={required} aria-invalid={problem ? 'true' : undefined}
        aria-describedby={problem ? `${id}-problem` : undefined} {...input} />
      <label htmlFor={id}>{label}{required && <span className="line-required" aria-hidden="true"> *</span>}</label>
      {children}
    </div>
    {problem && <p id={`${id}-problem`} className="line-problem">{problem}</p>}
  </div>;
}
