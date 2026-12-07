import React, { useLayoutEffect, useRef } from 'react';

// A text area starts as one line, as the other boxes, and is as tall as what is in it.
function useGrowingText(multiline, value) {
  const box = useRef(null);
  useLayoutEffect(() => {
    const area = multiline ? box.current?.querySelector('textarea') : null;
    if (!area) return undefined;
    const fit = () => {
      area.style.height = 'auto';
      area.style.height = `${area.scrollHeight}px`;
    };
    fit();
    // A narrower box wraps the same words onto more lines, as does one that was not yet on screen.
    let width = area.clientWidth;
    const watch = new ResizeObserver(() => {
      if (area.clientWidth === width) return;
      width = area.clientWidth;
      fit();
    });
    watch.observe(area);
    return () => watch.disconnect();
  }, [multiline, value]);
  return box;
}

// A box with a line under it. Its name sits in the box and moves up once there is something in
// it. `children` stand at the end of the line, as the button that shows a password does.
export function LineField({ id, label, problem, inputRef, multiline = false, required = false, children, ...input }) {
  const Control = multiline ? 'textarea' : 'input';
  const box = useGrowingText(multiline, input.value);
  return <div className={problem ? 'line-field has-problem' : 'line-field'}>
    <div className="line-box" ref={box}>
      {/* The blank placeholder lets the style sheet tell an empty box from a filled one. */}
      <Control id={id} ref={inputRef} rows={multiline ? 1 : undefined} placeholder=" " required={required} aria-invalid={problem ? 'true' : undefined}
        aria-describedby={problem ? `${id}-problem` : undefined} {...input} />
      <label htmlFor={id}>{label}{required && <span className="line-required" aria-hidden="true"> *</span>}</label>
      {children}
    </div>
    {problem && <p id={`${id}-problem`} className="line-problem">{problem}</p>}
  </div>;
}
