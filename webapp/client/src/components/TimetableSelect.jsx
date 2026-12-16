import { useStore } from "../store.jsx";

export default function TimetableSelect({ value, onChange, label = "Timetable" }) {
  const { timetableList } = useStore();
  return (
    <div className="field">
      <label htmlFor="timetable-source">{label}</label>
      <select id="timetable-source" className="select" value={value} onChange={(e) => onChange(e.target.value)}>
        <optgroup label="From the report run">
          {timetableList.filter((t) => t.source === "outputs").map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
        </optgroup>
        {timetableList.some((t) => t.source === "gui") && (
          <optgroup label="Runs made here">
            {timetableList.filter((t) => t.source === "gui").map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </optgroup>
        )}
      </select>
    </div>
  );
}
