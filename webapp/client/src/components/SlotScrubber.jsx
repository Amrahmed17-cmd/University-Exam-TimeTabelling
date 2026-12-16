export default function SlotScrubber({ slots, value, onChange, counts, playing, onTogglePlay }) {
  const days = [...new Set(slots.map((s) => s.day))];
  const max = Math.max(1, ...counts);
  return (
    <div className="scrubber">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <div className="row">
          <button className="btn small" onClick={() => onChange((value - 1 + slots.length) % slots.length)} aria-label="Previous slot">Prev</button>
          <button className="btn small primary" onClick={onTogglePlay}>{playing ? "Pause" : "Play the exam period"}</button>
          <button className="btn small" onClick={() => onChange((value + 1) % slots.length)} aria-label="Next slot">Next</button>
        </div>
        <span className="small muted">Brighter cells hold more exams</span>
      </div>
      <div className="scrubber-track" role="listbox" aria-label="Exam slots">
        {days.map((day) => (
          <div className="scrubber-day" key={day}>
            {slots.filter((s) => s.day === day).map((s) => (
              <button
                key={s.id}
                role="option"
                aria-selected={s.id === value}
                aria-label={`${s.label}, ${counts[s.id]} exams`}
                title={`${s.label}: ${counts[s.id]} exams`}
                className={`scrubber-cell ${s.id === value ? "on" : ""}`}
                style={s.id === value ? undefined : { opacity: 0.35 + 0.65 * (counts[s.id] / max) }}
                onClick={() => onChange(s.id)}
              />
            ))}
            <span>{day}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
