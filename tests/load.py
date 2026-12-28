from concurrent.futures import ThreadPoolExecutor
import time, httpx, json
from pathlib import Path

with httpx.Client(
    base_url="http://127.0.0.1:8000/api/v1/", timeout=30, trust_env=False
) as c:

    def probe(i):
        start = time.perf_counter()
        r = c.get("health")
        return (round((time.perf_counter() - start) * 1000, 2), r.status_code)

    with ThreadPoolExecutor(4) as pool:
        rows = sorted(pool.map(probe, range(100)))
    report = {
        "endpoint": "health",
        "concurrency": 4,
        "requests": len(rows),
        "errors": sum(code != 200 for _, code in rows),
        "ms": {str(n): rows[n - 1][0] for n in (50, 95, 99)},
    }
    Path("docs/load.json").write_text(json.dumps(report, indent=2))
