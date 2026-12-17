import { useId, useRef, useState } from "react";
import places from "./places.json";
const points: Record<string, number[]> = places;
export function distance(a: string, b: string) {
  if (a === b) return 0;
  const x = points[a],
    y = points[b];
  return x && y ? Math.hypot(x[0] - y[0], x[1] - y[1]) / 1000 : Infinity;
}
function fold(text: string) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[.\s-]+/g, " ")
    .trim();
}
const choices = Object.keys(points).map((label) => ({
  label,
  name: fold(label.slice(5)),
  zip: label.slice(0, 4),
}));
function search(q: string) {
  const terms = fold(q).split(" ");
  const variants = terms.map((t) => [t, t.replace(/([aou])e/g, "$1")]);
  const matches = choices.filter(({ name, zip }) =>
    variants.every(
      ([t, variant]) =>
        zip.startsWith(t) || name.includes(t) || name.includes(variant),
    ),
  );
  const word = terms
    .filter((t) => !/^\d+$/.test(t))
    .join(" ")
    .replace(/([aou])e/g, "$1");
  function rank(name: string) {
    return name === word ? 0 : name.startsWith(word) ? 1 : 2;
  }
  return matches
    .sort(
      (a, b) =>
        (!word ? a.zip.localeCompare(b.zip) : 0) ||
        rank(a.name) - rank(b.name) ||
        a.name.localeCompare(b.name, "de-CH") ||
        a.zip.localeCompare(b.zip),
    )
    .slice(0, 10);
}
type Props = {
  value: string;
  onSelect?: (v: string) => void;
  required?: boolean;
  filter?: boolean;
};
export function Town({ value, onSelect, required, filter }: Props) {
  const id = useId(),
    list = id + "-places",
    input = useRef<HTMLInputElement>(null);
  const [focused, setFocused] = useState(false),
    [above, setAbove] = useState(false),
    [local, set] = useState(value),
    [query, type] = useState<string | null>(null),
    [index, focus] = useState(-1);
  const current = onSelect ? value : local;
  const results = query?.trim() ? search(query) : [];
  const open = focused && query !== null && !!query.trim();
  function choose(v: string) {
    input.current?.setCustomValidity("");
    if (onSelect) onSelect(v);
    else set(v);
    type(null);
    focus(-1);
  }
  function finish() {
    setFocused(false);
    if (query === null) return;
    const exact = results.filter(({ label, name, zip }) =>
      [fold(label), name, zip].includes(fold(query)),
    );
    if (!query.trim()) choose("");
    else if (index >= 0) choose(results[index].label);
    else if (exact.length === 1) choose(exact[0].label);
    else if (results.length === 1) choose(results[0].label);
    else {
      focus(-1);
      input.current?.setCustomValidity("Bitte einen Ort aus der Liste wählen.");
    }
  }
  return (
    <div className="town">
      <label htmlFor={id}>{filter ? "Ort oder PLZ" : "Ort"}</label>
      <input
        ref={input}
        id={id}
        role="combobox"
        name="town"
        required={required}
        value={query ?? current}
        autoComplete="off"
        placeholder="Ortschaft oder PLZ eingeben"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={list}
        aria-activedescendant={index >= 0 ? list + index : undefined}
        onFocus={(e) => {
          setFocused(true);
          e.target.select();
        }}
        onBlur={finish}
        onChange={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const space =
            (window.visualViewport?.height ?? window.innerHeight) - rect.bottom;
          setAbove(space < 260 && rect.top > space);
          const v = e.target.value;
          e.target.setCustomValidity("");
          focus(-1);
          type(v);
          if (!v) choose("");
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            e.currentTarget.setCustomValidity("");
            type(null);
            focus(-1);
          }
          if (!open) return;
          if (e.key === "Enter") {
            e.preventDefault();
            if (results.length) choose(results[Math.max(0, index)].label);
          }
          if (
            results.length &&
            (e.key === "ArrowUp" || e.key === "ArrowDown")
          ) {
            e.preventDefault();
            const next =
              e.key === "ArrowDown"
                ? (index + 1) % results.length
                : index <= 0
                  ? results.length - 1
                  : index - 1;
            focus(next);
            document
              .getElementById(list + next)
              ?.scrollIntoView({ block: "nearest" });
          }
        }}
      />
      <div
        style={above ? { bottom: "calc(100% + 4px)", top: "auto" } : undefined}
        id={list}
        role="listbox"
        aria-label="Ortsvorschläge"
        hidden={!open}
      >
        {results.map(({ label }, i) => (
          <div
            role="option"
            id={list + i}
            aria-selected={i === index}
            key={label}
            tabIndex={-1}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => choose(label)}
            onKeyDown={(e) => {
              if (e.key === "Enter") choose(label);
            }}
          >
            {label}
          </div>
        ))}
        {!results.length && (
          <div role="status">Kein Ort gefunden. Prüfe die PLZ.</div>
        )}
      </div>
      {!focused && query && (
        <small role="alert">Bitte einen Ort aus der Liste wählen.</small>
      )}
    </div>
  );
}
