import { useEffect, useState, useRef } from "react";
import { call, download } from "./client";
import TaskBoard, { type Task } from "./task-board";
type Board = { items: Task[]; revision: string | null; dirty?: boolean };
export const boardKey = (account: string) => "vaani-board-" + account;
export function SyncedBoard({
  account,
  device,
}: {
  account: string;
  device: Task[];
}) {
  const key = boardKey(account);
  const [board, update] = useState<Board>(() => {
    try {
      return (
        JSON.parse(localStorage.getItem(key) || "null") || {
          items: [],
          revision: null,
        }
      );
    } catch {
      return { items: [], revision: null };
    }
  });
  const [remote, conflict] = useState<Board>(),
    [status, report] = useState("Connecting…");
  const current = useRef(board),
    lock = useRef(false),
    alive = useRef(true);
  function save(b: Board) {
    current.current = b;
    update(b);
    try {
      localStorage.setItem(key, JSON.stringify(b));
    } catch {
      report(
        "Cannot persist changes on this device. Export a backup before closing.",
      );
    }
  }
  async function sync() {
    if (lock.current || !alive.current) return;
    if (!navigator.onLine) {
      report("Offline · edits pending");
      return;
    }
    lock.current = true;
    try {
      const server: Board = await call("/sync/board?account=" + account);
      if (!alive.current) return;
      const local = current.current;
      if (!local.dirty) {
        if (server.revision !== local.revision) save(server);
        conflict(undefined);
        report("Synced");
        return;
      }
      if (server.revision !== local.revision) {
        if (JSON.stringify(server.items) === JSON.stringify(local.items)) {
          save(server);
          conflict(undefined);
          report("Synced");
          return;
        }
        conflict(server);
        report("Another device changed this board. Choose a version.");
        return;
      }
      const result: Board = await call("/sync/board", {
        account,
        items: local.items,
        revision: local.revision,
      });
      if (!alive.current) return;
      if (local === current.current) {
        save(result);
        report("Synced");
      } else {
        save({ ...current.current, revision: result.revision });
        report("More changes pending");
      }
      conflict(undefined);
    } catch (e) {
      if (alive.current) report((e as Error).message + " · retry when online");
    } finally {
      lock.current = false;
    }
  }
  useEffect(() => {
    alive.current = true;
    const timer = setInterval(sync, 30000);
    window.addEventListener("online", sync);
    window.addEventListener("focus", sync);
    void sync();
    return () => {
      alive.current = false;
      clearInterval(timer);
      window.removeEventListener("online", sync);
      window.removeEventListener("focus", sync);
    };
  }, []);
  useEffect(() => {
    if (board.dirty && !remote) {
      const timer = setTimeout(sync, 600);
      return () => clearTimeout(timer);
    }
  }, [board, remote]);
  function edit(items: Task[]) {
    if (items.length > 300 || items.some((x) => x.text.length > 1000)) {
      report("Limit of 300 tasks with 1,000 characters each.");
      return;
    }
    save({ ...current.current, items, dirty: true });
    report("Waiting to sync");
  }
  return (
    <section className="extras">
      <h3>Account task board</h3>
      <p>
        Changes sync while this board is open. A browser copy remains after
        sign-out. Due times use each device’s local clock.
      </p>
      <p role="status">{status}</p>
      <div className="row wrap">
        <button onClick={sync}>Sync now</button>
        <button
          disabled={!device.length}
          onClick={() => {
            if (
              confirm(
                "Copy device tasks into this account? Existing IDs stay unchanged.",
              )
            )
              edit([
                ...board.items,
                ...device.filter(
                  (t) => !board.items.some((b) => b.id === t.id),
                ),
              ]);
          }}
        >
          Import device tasks
        </button>
      </div>
      {remote && (
        <>
          <p>
            Local · {board.items.length} tasks. Account · {remote.items.length}{" "}
            tasks.
          </p>
          <div className="row wrap">
            <button onClick={() => download({ local: board, account: remote })}>
              Back up both
            </button>
            <button
              onClick={() => {
                if (confirm("Discard pending changes on this device?")) {
                  save(remote);
                  conflict(undefined);
                  report("Account version loaded");
                }
              }}
            >
              Use account version
            </button>
            <button
              onClick={() => {
                if (
                  confirm("Replace the account board with this device’s copy?")
                ) {
                  save({ ...board, revision: remote.revision, dirty: true });
                  conflict(undefined);
                }
              }}
            >
              Use this version
            </button>
          </div>
        </>
      )}
      <TaskBoard synced items={board.items} save={edit} />
    </section>
  );
}
