import { useEffect, useState } from "react";
import { calendar } from "./tools";
import { download } from "./client";

export type Task = { id: string; text: string; due: string; done?: boolean };
export default function TaskBoard({
  items,
  synced = false,
  save,
}: {
  items: Task[];
  synced?: boolean;
  save: (items: Task[]) => void;
}) {
  const [draft, write] = useState(""),
    [due, schedule] = useState(""),
    [editing, edit] = useState("");
  const [query, find] = useState(""),
    [filter, select] = useState("All"),
    [now, tick] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  const overdue = (x: Task) =>
    !x.done && !!x.due && new Date(x.due).getTime() < now;
  const completed = items.filter((x) => x.done).length;
  const visible = items
    .filter(
      (x) =>
        x.text.toLowerCase().includes(query.trim().toLowerCase()) &&
        (filter === "All" ||
          (filter === "Overdue"
            ? overdue(x)
            : filter === "Completed"
              ? x.done
              : !x.done)),
    )
    .sort(
      (a, b) =>
        Number(!!a.done) - Number(!!b.done) ||
        (a.due || "z").localeCompare(b.due || "z"),
    );
  function reset() {
    edit("");
    write("");
    schedule("");
  }
  return (
    <section className="lab task-board">
      {!synced && (
        <p>
          Tasks and notes stay on this device. Use the reminder inbox below for
          server scheduling.
        </p>
      )}
      <form
        className="row wrap"
        onSubmit={(e) => {
          e.preventDefault();
          if (!draft.trim()) return;
          const fields = { text: draft.trim(), due };
          save(
            editing
              ? items.map((x) => (x.id === editing ? { ...x, ...fields } : x))
              : [...items, { ...fields, id: crypto.randomUUID() }],
          );
          reset();
          find("");
          select("All");
          tick(Date.now());
        }}
      >
        <input
          maxLength={synced ? 1000 : undefined}
          aria-label="Task"
          value={draft}
          placeholder="Add a task or note"
          onChange={(e) => write(e.target.value)}
          required
        />
        <input
          type="datetime-local"
          aria-label="Due"
          value={due}
          onChange={(e) => schedule(e.target.value)}
        />
        <button type="submit" className="primary" disabled={!draft.trim()}>
          {editing ? "Save changes" : "Add"}
        </button>
        {editing && (
          <button type="button" onClick={reset}>
            Cancel edit
          </button>
        )}
      </form>
      {items.length > 0 && (
        <>
          <div className="row wrap">
            <progress
              aria-label="Task completion"
              max={items.length}
              value={completed}
            />
            <strong>
              {completed} of {items.length} complete ·{" "}
              {items.filter(overdue).length} overdue
            </strong>
          </div>
          <div className="row wrap">
            <input
              type="search"
              aria-label="Search tasks"
              placeholder="Search tasks"
              value={query}
              onChange={(e) => find(e.target.value)}
            />
            <select
              aria-label="Task status"
              value={filter}
              onChange={(e) => select(e.target.value)}
            >
              {["All", "Open", "Overdue", "Completed"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            <button
              disabled={!visible.length}
              onClick={() => download(visible)}
            >
              Export visible tasks
            </button>
          </div>
          {!visible.length && (
            <p role="status">No tasks match these filters.</p>
          )}
        </>
      )}
      {visible.map((x) => (
        <article className="lab" key={x.id}>
          <label>
            <input
              type="checkbox"
              checked={!!x.done}
              onChange={() =>
                save(
                  items.map((y) =>
                    x.id === y.id ? { ...y, done: !y.done } : y,
                  ),
                )
              }
            />{" "}
            <span dir="auto">{x.text}</span>
          </label>
          <div className="row wrap">
            {x.due && (
              <>
                <small>
                  {overdue(x) ? "Overdue · " : ""}
                  {x.due.replace("T", " ")}
                </small>
                <button onClick={() => calendar(x.text, x.due)}>
                  Calendar file
                </button>
              </>
            )}
            <button
              onClick={() => {
                edit(x.id);
                write(x.text);
                schedule(x.due || "");
                document
                  .querySelector<HTMLInputElement>(
                    '.task-board input[aria-label="Task"]',
                  )
                  ?.focus();
              }}
            >
              Edit task
            </button>
            <button
              aria-label="Delete task"
              onClick={() => {
                if (confirm("Remove task?")) {
                  save(items.filter((y) => x.id !== y.id));
                  if (editing === x.id) reset();
                  if (items.length === 1) {
                    find("");
                    select("All");
                  }
                }
              }}
            >
              Delete
            </button>
          </div>
        </article>
      ))}
    </section>
  );
}
